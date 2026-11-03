import 'dart:convert';
import 'dart:typed_data';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../core/network/api_client.dart';
import '../../core/services/connectivity_service.dart';
import '../../core/services/sync_queue.dart';
import '../../core/utils/image_utils.dart';
import '../../data/models/viaje.dart';
import '../../data/repositories/viaje_repository.dart';

typedef Coord = ({double lat, double lng});

// --------------------------- Eventos ---------------------------
abstract class EnRutaEvent extends Equatable {
  const EnRutaEvent();
  @override
  List<Object?> get props => [];
}

class EnRutaCargar extends EnRutaEvent {
  const EnRutaCargar();
}

class EnRutaGps extends EnRutaEvent {
  final double lat;
  final double lng;
  const EnRutaGps(this.lat, this.lng);
  @override
  List<Object?> get props => [lat, lng];
}

/// Siembra la posición y ruta ya rastreadas en segundo plano (al reabrir la
/// pantalla), para pintarlas al instante sin esperar un nuevo fix GPS.
class EnRutaSembrar extends EnRutaEvent {
  final List<Coord> ruta;
  final Coord? posicion;
  const EnRutaSembrar(this.ruta, this.posicion);
  @override
  List<Object?> get props => [ruta, posicion];
}

class EnRutaSubirFoto extends EnRutaEvent {
  final String tipo; // 'llenado' | 'conformidad'
  final Uint8List bytes; // imagen sin comprimir; se comprime en el bloc
  final Map<String, dynamic>? gps; // lat/lng/altitud/velocidad/capturada_at
  const EnRutaSubirFoto({
    required this.tipo,
    required this.bytes,
    this.gps,
  });
  @override
  List<Object?> get props => [tipo, gps];
}

class EnRutaFinalizar extends EnRutaEvent {
  final String? justificacion;
  const EnRutaFinalizar({this.justificacion});
  @override
  List<Object?> get props => [justificacion];
}

class EnRutaCancelar extends EnRutaEvent {
  final String? motivo;
  const EnRutaCancelar({this.motivo});
  @override
  List<Object?> get props => [motivo];
}

// --------------------------- Estado ----------------------------
enum EnRutaStatus { cargando, listo, error, finalizando, finalizado }

class EnRutaState extends Equatable {
  final EnRutaStatus status;
  final ViajeDetalle? detalle;
  final List<Coord> ruta;
  final Coord? posicion;
  final String? subiendoTipo; // foto que se está subiendo
  final String? error;
  final String? aviso; // mensajes informativos (ej. guardado offline)

  const EnRutaState({
    this.status = EnRutaStatus.cargando,
    this.detalle,
    this.ruta = const [],
    this.posicion,
    this.subiendoTipo,
    this.error,
    this.aviso,
  });

  EnRutaState copyWith({
    EnRutaStatus? status,
    ViajeDetalle? detalle,
    List<Coord>? ruta,
    Coord? posicion,
    String? subiendoTipo,
    bool limpiarSubiendo = false,
    String? error,
    String? aviso,
  }) =>
      EnRutaState(
        status: status ?? this.status,
        detalle: detalle ?? this.detalle,
        ruta: ruta ?? this.ruta,
        posicion: posicion ?? this.posicion,
        subiendoTipo: limpiarSubiendo ? null : (subiendoTipo ?? this.subiendoTipo),
        error: error,
        aviso: aviso,
      );

  @override
  List<Object?> get props =>
      [status, detalle, ruta, posicion, subiendoTipo, error, aviso];
}

// --------------------------- BLoC ------------------------------
class EnRutaBloc extends Bloc<EnRutaEvent, EnRutaState> {
  final ViajeRepository _repo;
  final ConnectivityService _conectividad;
  final SyncQueue _cola;
  final String _token;
  final int _viajeId;

  EnRutaBloc({
    required ViajeRepository repo,
    required String token,
    required int viajeId,
    ConnectivityService? conectividad,
    SyncQueue? cola,
  })  : _repo = repo,
        _token = token,
        _viajeId = viajeId,
        _conectividad = conectividad ?? ConnectivityService(),
        _cola = cola ?? SyncQueue(),
        super(const EnRutaState()) {
    on<EnRutaCargar>(_onCargar);
    on<EnRutaGps>(_onGps);
    on<EnRutaSembrar>(_onSembrar);
    on<EnRutaSubirFoto>(_onSubirFoto);
    on<EnRutaFinalizar>(_onFinalizar);
    on<EnRutaCancelar>(_onCancelar);
  }

  Future<void> _onCancelar(EnRutaCancelar e, Emitter<EnRutaState> emit) async {
    emit(state.copyWith(status: EnRutaStatus.finalizando, error: null, aviso: null));
    try {
      await _repo.cancelar(_token, viajeId: _viajeId, motivo: e.motivo);
      emit(state.copyWith(status: EnRutaStatus.finalizado));
    } on ApiException catch (ex) {
      emit(state.copyWith(status: EnRutaStatus.listo, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        status: EnRutaStatus.listo,
        error: 'No se pudo cancelar el viaje. Intenta de nuevo.',
      ));
    }
  }

  Future<void> _onCargar(EnRutaCargar e, Emitter<EnRutaState> emit) async {
    emit(state.copyWith(status: EnRutaStatus.cargando, error: null));
    try {
      final d = await _repo.detalle(_token, _viajeId);
      emit(state.copyWith(status: EnRutaStatus.listo, detalle: d));
    } on ApiException catch (ex) {
      emit(state.copyWith(status: EnRutaStatus.error, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        status: EnRutaStatus.error,
        error: 'No se pudo cargar el viaje.',
      ));
    }
  }

  // El envío/persistencia de GPS lo maneja LocationTracker (servicio global
  // que sigue rastreando aunque se salga de esta pantalla). Aquí solo se
  // actualiza el estado visual del mapa.
  void _onGps(EnRutaGps e, Emitter<EnRutaState> emit) {
    final pos = (lat: e.lat, lng: e.lng);
    emit(state.copyWith(posicion: pos, ruta: [...state.ruta, pos]));
  }

  void _onSembrar(EnRutaSembrar e, Emitter<EnRutaState> emit) {
    emit(state.copyWith(
      ruta: e.ruta,
      posicion: e.posicion ?? state.posicion,
    ));
  }

  Future<void> _onSubirFoto(
    EnRutaSubirFoto e,
    Emitter<EnRutaState> emit,
  ) async {
    emit(state.copyWith(subiendoTipo: e.tipo, error: null, aviso: null));
    final d0 = state.detalle;
    // Comprime y codifica la foto en un microtask aparte: así el spinner
    // alcanza a pintarse antes del trabajo pesado (RNF-07). image_picker no
    // comprime en web, por eso lo hacemos aquí para toda plataforma.
    final imagenBase64 =
        await Future(() => base64Encode(comprimirImagen(e.bytes)));
    // RF-05: sin conexión, se encola la foto y se marca de forma optimista.
    if (!await _conectividad.estaOnline()) {
      await _cola.encolar('foto', _viajeId, {
        'tipo': e.tipo,
        'imagen_base64': imagenBase64,
        if (e.gps != null) 'gps': e.gps,
      });
      emit(state.copyWith(
        limpiarSubiendo: true,
        detalle: e.tipo == 'llenado'
            ? d0?.copyWith(tieneFotoLlenado: true)
            : d0?.copyWith(tieneFotoConformidad: true),
        aviso: 'Sin conexión: la foto se sincronizará al volver el internet.',
      ));
      return;
    }
    try {
      final url = await _repo.subirFoto(
        _token,
        viajeId: _viajeId,
        tipo: e.tipo,
        imagenBase64: imagenBase64,
        gps: e.gps,
      );
      final d = state.detalle;
      emit(state.copyWith(
        limpiarSubiendo: true,
        detalle: e.tipo == 'llenado'
            ? d?.copyWith(tieneFotoLlenado: true, fotoLlenadoUrl: url)
            : d?.copyWith(tieneFotoConformidad: true, fotoConformidadUrl: url),
      ));
    } on ApiException catch (ex) {
      emit(state.copyWith(limpiarSubiendo: true, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        limpiarSubiendo: true,
        error: 'No se pudo subir la foto. Intenta de nuevo.',
      ));
    }
  }

  Future<void> _onFinalizar(
    EnRutaFinalizar e,
    Emitter<EnRutaState> emit,
  ) async {
    emit(state.copyWith(status: EnRutaStatus.finalizando, error: null, aviso: null));
    // RF-05: sin conexión, se encola la finalización (se aplica al sincronizar).
    if (!await _conectividad.estaOnline()) {
      await _cola.encolar('finalizacion', _viajeId, {'justificacion': e.justificacion});
      emit(state.copyWith(
        status: EnRutaStatus.finalizado,
        aviso: 'Sin conexión: el viaje se finalizará automáticamente al sincronizar.',
      ));
      return;
    }
    try {
      await _repo.finalizar(_token, viajeId: _viajeId, justificacion: e.justificacion);
      emit(state.copyWith(status: EnRutaStatus.finalizado));
    } on ApiException catch (ex) {
      emit(state.copyWith(status: EnRutaStatus.listo, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        status: EnRutaStatus.listo,
        error: 'No se pudo finalizar el viaje.',
      ));
    }
  }
}
