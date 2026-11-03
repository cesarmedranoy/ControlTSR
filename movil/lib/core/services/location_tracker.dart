import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';

import '../../data/repositories/viaje_repository.dart';
import 'connectivity_service.dart';
import 'sync_queue.dart';

/// Rastreo de ubicación del viaje ACTIVO, persistente e independiente de la
/// pantalla (RF-04).
///
/// Es un singleton que vive mientras haya un viaje en curso: sigue enviando
/// GPS aunque el chofer salga de la pantalla "En ruta" y navegue por la app.
/// Por eso la ubicación ya no se "reinicia" al volver al viaje: la última
/// posición y la ruta recorrida quedan cacheadas aquí y se muestran al instante.
///
/// Envío pensado para que el panel admin vea el camión de inmediato:
///  - El PRIMER punto se envía apenas se obtiene el fix (sin esperar lotes).
///  - Un heartbeat cada [_intervalo] reenvía la última posición aunque el
///    camión esté detenido, para que siga "en trayectoria" en el mapa en vivo.
class LocationTracker {
  LocationTracker._();
  static final LocationTracker instance = LocationTracker._();

  final ViajeRepository _repo = ViajeRepository();
  final ConnectivityService _conectividad = ConnectivityService();
  final SyncQueue _cola = SyncQueue();

  // HU-07: la ubicación se envía cada 30 s (mismo ritmo que el refresco del
  // mapa del panel). El stream sigue dibujando la ruta en pantalla al instante.
  static const Duration _intervalo = Duration(seconds: 30);

  int? _viajeId;
  String? _token;
  StreamSubscription<Position>? _sub;
  Timer? _timer;

  final List<Map<String, double>> _buffer = [];

  // Estado expuesto para que la pantalla lo pinte al instante al (re)abrirse.
  Position? _ultima;
  final List<({double lat, double lng})> _ruta = [];

  final StreamController<Position> _controller =
      StreamController<Position>.broadcast();

  /// Emite cada nueva posición (la pantalla se suscribe para actualizar el mapa).
  Stream<Position> get posiciones => _controller.stream;

  /// Última posición conocida del viaje activo (null si aún no hay fix).
  Position? get ultima => _ultima;

  /// Ruta recorrida hasta ahora (para redibujar la polilínea al volver).
  List<({double lat, double lng})> get ruta => List.unmodifiable(_ruta);

  bool get activo => _viajeId != null;
  int? get viajeIdActivo => _viajeId;

  /// Viaje que se está rastreando (null si ninguno), para el aviso en pantalla.
  final ValueNotifier<int?> viajeActivo = ValueNotifier<int?>(null);

  /// HU-07: en Android el GPS corre como servicio en primer plano, con una
  /// notificación fija "Viaje en curso" que sigue visible aunque se cierre la
  /// app; en iOS se habilita la ubicación en segundo plano.
  LocationSettings _ajustes() {
    if (kIsWeb) {
      return const LocationSettings(accuracy: LocationAccuracy.high, distanceFilter: 5);
    }
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return AndroidSettings(
          accuracy: LocationAccuracy.high,
          distanceFilter: 5,
          foregroundNotificationConfig: const ForegroundNotificationConfig(
            notificationTitle: 'Viaje en curso',
            notificationText: 'ControlTSR está registrando la ruta. Toca para volver a la app.',
            enableWakeLock: true,
            setOngoing: true,
          ),
        );
      case TargetPlatform.iOS:
        return AppleSettings(
          accuracy: LocationAccuracy.high,
          distanceFilter: 5,
          activityType: ActivityType.automotiveNavigation,
          pauseLocationUpdatesAutomatically: false,
          allowBackgroundLocationUpdates: true,
          showBackgroundLocationIndicator: true,
        );
      default:
        return const LocationSettings(accuracy: LocationAccuracy.high, distanceFilter: 5);
    }
  }

  /// Inicia (o continúa) el rastreo de un viaje. Es idempotente: si ya se está
  /// rastreando el mismo viaje, no reinicia nada (conserva la ruta cacheada).
  Future<void> iniciar({required int viajeId, required String token}) async {
    _token = token;
    if (_viajeId == viajeId && _sub != null) return; // ya activo, no reiniciar

    // Cambio de viaje: cierra el anterior y empieza limpio.
    await detener();
    _viajeId = viajeId;
    _ruta.clear();
    _ultima = null;
    _buffer.clear();

    // Permisos (en web abre el prompt del navegador).
    try {
      var permiso = await Geolocator.checkPermission();
      if (permiso == LocationPermission.denied) {
        permiso = await Geolocator.requestPermission();
      }
      if (permiso == LocationPermission.denied ||
          permiso == LocationPermission.deniedForever) {
        return;
      }
      // Android 13+: sin este permiso la notificación de viaje en curso no se ve.
      if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
        try {
          await const MethodChannel('controltsr/permisos').invokeMethod('notificaciones');
        } catch (_) {
          // Sin el canal nativo la app sigue; solo no se pide el permiso.
        }
      }
    } catch (_) {
      return; // plataforma sin geolocalización
    }
    viajeActivo.value = viajeId;

    // Fix inicial inmediato → el mapa y el panel admin se pintan al instante.
    try {
      final pos = await Geolocator.getCurrentPosition(
        locationSettings:
            const LocationSettings(accuracy: LocationAccuracy.high),
      );
      _registrar(pos);
      await _flush(); // primer punto sin esperar el timer
    } catch (_) {
      // sin fix aún: llegará por el stream
    }

    // Stream continuo de posiciones (cada 5 m de movimiento).
    _sub = Geolocator.getPositionStream(locationSettings: _ajustes())
        .listen(_registrar, onError: (_) {});

    // Heartbeat + flush periódico (envía movimiento o reenvía última posición).
    _timer = Timer.periodic(_intervalo, (_) => _flush(heartbeat: true));
  }

  void _registrar(Position pos) {
    _ultima = pos;
    _ruta.add((lat: pos.latitude, lng: pos.longitude));
    _buffer.add({'lat': pos.latitude, 'lng': pos.longitude});
    if (!_controller.isClosed) _controller.add(pos);
  }

  Future<void> _flush({bool heartbeat = false}) async {
    if (_viajeId == null || _token == null) return;
    // Sin movimiento nuevo: en el heartbeat reenvía la última posición para que
    // el admin mantenga el camión "en trayectoria".
    if (_buffer.isEmpty) {
      if (heartbeat && _ultima != null) {
        _buffer.add({'lat': _ultima!.latitude, 'lng': _ultima!.longitude});
      } else {
        return;
      }
    }
    final lote = List<Map<String, double>>.from(_buffer);
    _buffer.clear();

    // RF-05: sin conexión, se encola para reenviar al recuperar internet.
    if (!await _conectividad.estaOnline()) {
      await _cola.encolar('gps', _viajeId!, {'puntos': lote});
      return;
    }
    try {
      await _repo.enviarGps(_token!, viajeId: _viajeId!, puntos: lote);
    } catch (_) {
      await _cola.encolar('gps', _viajeId!, {'puntos': lote});
    }
  }

  /// Detiene el rastreo (viaje finalizado/cancelado, cambio de viaje o logout).
  /// Hace un último flush para no perder los puntos pendientes.
  Future<void> detener() async {
    await _sub?.cancel();
    _sub = null;
    _timer?.cancel();
    _timer = null;
    await _flush();
    _viajeId = null;
    viajeActivo.value = null;
    _buffer.clear();
  }
}
