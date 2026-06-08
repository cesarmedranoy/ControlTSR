import 'package:hive/hive.dart';
import '../network/api_client.dart';
import '../../data/repositories/viaje_repository.dart';

/// Cola de operaciones pendientes guardada en Hive (RF-05 / RNF-09).
///
/// Cuando el chofer está sin internet, las operaciones del viaje (GPS, fotos,
/// finalización) se guardan localmente y se reenvían automáticamente al backend
/// cuando vuelve la conexión.
class SyncQueue {
  static const boxName = 'operaciones_pendientes';

  Box get _box => Hive.box(boxName);

  /// Abre la caja local. Se llama una vez al iniciar la app.
  static Future<void> init() async {
    if (!Hive.isBoxOpen(boxName)) {
      await Hive.openBox(boxName);
    }
  }

  int get pendientes => _box.length;

  Future<void> encolar(
    String tipo, // 'gps' | 'foto' | 'finalizacion'
    int viajeId,
    Map<String, dynamic> payload,
  ) async {
    await _box.add({
      'tipo': tipo,
      'viajeId': viajeId,
      'payload': payload,
    });
  }

  /// Reenvía todas las operaciones pendientes. Devuelve cuántas se
  /// sincronizaron correctamente.
  ///
  /// - Éxito → la operación se elimina de la cola.
  /// - Error de cliente (4xx): la operación NUNCA podrá aplicarse (ej. el viaje
  ///   ya se completó o no existe), así que se descarta para no bloquear la cola
  ///   indefinidamente.
  /// - Error de red o del servidor (5xx): se corta y se reintenta más tarde.
  Future<int> sincronizar(ViajeRepository repo, String token) async {
    int ok = 0;
    for (final key in _box.keys.toList()) {
      final raw = _box.get(key);
      if (raw == null) continue;
      final op = Map<String, dynamic>.from(raw as Map);
      try {
        await _aplicar(repo, token, op);
        await _box.delete(key);
        ok++;
      } on ApiException catch (e) {
        final code = e.statusCode ?? 0;
        if (code >= 400 && code < 500) {
          // Operación inválida de forma permanente: se descarta y se sigue.
          await _box.delete(key);
          continue;
        }
        // 5xx u otro fallo del servidor: reintentar en el próximo ciclo.
        break;
      } catch (_) {
        // Sin conexión / timeout: se reintenta luego.
        break;
      }
    }
    return ok;
  }

  /// Vacía toda la cola de operaciones pendientes (uso manual / depuración).
  Future<void> limpiar() async {
    await _box.clear();
  }

  Future<void> _aplicar(
    ViajeRepository repo,
    String token,
    Map<String, dynamic> op,
  ) async {
    final viajeId = op['viajeId'] as int;
    final payload = Map<String, dynamic>.from(op['payload'] as Map);
    switch (op['tipo']) {
      case 'gps':
        final puntos = (payload['puntos'] as List)
            .map((p) => Map<String, double>.from(
                  (p as Map).map((k, v) => MapEntry('$k', (v as num).toDouble())),
                ))
            .toList();
        await repo.enviarGps(token, viajeId: viajeId, puntos: puntos);
        break;
      case 'foto':
        await repo.subirFoto(
          token,
          viajeId: viajeId,
          tipo: payload['tipo'] as String,
          imagenBase64: payload['imagen_base64'] as String,
          gps: payload['gps'] == null
              ? null
              : Map<String, dynamic>.from(payload['gps'] as Map),
        );
        break;
      case 'finalizacion':
        await repo.finalizar(
          token,
          viajeId: viajeId,
          justificacion: payload['justificacion'] as String?,
        );
        break;
    }
  }
}
