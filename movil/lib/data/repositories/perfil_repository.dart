import '../../core/network/api_client.dart';
import '../models/perfil.dart';

/// Acceso a los datos del perfil (RF-07) a través del backend Next.js.
class PerfilRepository {
  PerfilRepository({ApiClient? api}) : _api = api ?? ApiClient();

  final ApiClient _api;

  /// GET /api/perfil?placa=&rol=
  Future<Perfil> cargarPerfil({required String placa, required String rol}) async {
    final json = await _api.getJson('/api/perfil', query: {
      'placa': placa,
      'rol': rol,
    });
    return Perfil.fromJson(json);
  }

  /// PATCH /api/perfil/estado — cambia En Operación / En mantenimiento.
  Future<EstadoCisterna> cambiarEstado({
    required String placa,
    required EstadoCisterna estado,
  }) async {
    final json = await _api.patchJson('/api/perfil/estado', {
      'placa': placa,
      'estado': estado.apiValue,
    });
    return EstadoCisterna.fromApi(json['estado']);
  }
}
