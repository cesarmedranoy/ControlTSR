import '../../core/network/api_client.dart';
import '../models/perfil.dart';

/// Acceso a los datos del perfil (RF-07) a través del backend Next.js.
/// La identidad (placa y rol) la toma el backend del token de la sesión.
class PerfilRepository {
  PerfilRepository({required String token, ApiClient? api})
      : _token = token,
        _api = api ?? ApiClient();

  final String _token;
  final ApiClient _api;

  /// GET /api/perfil
  Future<Perfil> cargarPerfil({required String placa, required String rol}) async {
    final json = await _api.getJson('/api/perfil', token: _token);
    return Perfil.fromJson(json);
  }

  /// PATCH /api/perfil/estado — cambia En Operación / En mantenimiento.
  Future<EstadoCisterna> cambiarEstado({
    required String placa,
    required EstadoCisterna estado,
  }) async {
    final json = await _api.patchJson(
      '/api/perfil/estado',
      {'estado': estado.apiValue},
      token: _token,
    );
    return EstadoCisterna.fromApi(json['estado']);
  }
}
