import '../../core/network/api_client.dart';
import '../models/destino.dart';
import '../models/viaje.dart';

/// Registro y consulta de viajes (RF-03 / RF-06), vía el backend Next.js.
class ViajeRepository {
  ViajeRepository({ApiClient? api}) : _api = api ?? ApiClient();
  final ApiClient _api;

  /// Destinos seleccionables del ítem de la cisterna (RF-03).
  Future<List<Destino>> destinos(String token) async {
    final json = await _api.getJson('/api/destinos', token: token);
    return ((json['destinos'] ?? []) as List)
        .map((d) => Destino.fromJson(d as Map<String, dynamic>))
        .toList();
  }

  /// Datos para precargar el formulario de nuevo viaje (RF-03):
  /// número correlativo, fecha, ítem y origen sugerido.
  Future<Map<String, dynamic>> prefillNuevoViaje(String token) async {
    return _api.getJson('/api/viajes/nuevo', token: token);
  }

  /// Registrar un nuevo viaje (RF-03). El backend asigna el correlativo y
  /// valida el límite de 10/día (RF-09).
  Future<Map<String, dynamic>> crear(
    String token, {
    required int destinoId,
    String? origen,
    DateTime? inicio,
  }) async {
    final body = <String, dynamic>{'destino_id': destinoId};
    if (origen != null && origen.isNotEmpty) body['origen'] = origen;
    if (inicio != null) body['inicio_at'] = inicio.toUtc().toIso8601String();
    return _api.postJson('/api/viajes', body, token: token);
  }

  /// Historial de viajes con filtro por fecha (RF-06): todos|hoy|semana|mes.
  Future<List<Viaje>> historial(String token, {String filtro = 'todos'}) async {
    final json = await _api.getJson(
      '/api/viajes',
      token: token,
      query: {'filtro': filtro},
    );
    return ((json['viajes'] ?? []) as List)
        .map((v) => Viaje.fromJson(v as Map<String, dynamic>))
        .toList();
  }

  // -------------------------- RF-04: en ruta --------------------------

  /// Detalle de un viaje.
  Future<ViajeDetalle> detalle(String token, int viajeId) async {
    final json = await _api.getJson('/api/viajes/$viajeId', token: token);
    return ViajeDetalle.fromJson(json);
  }

  /// Sube una foto (tipo: 'llenado' | 'conformidad'). La imagen ya viene
  /// comprimida desde el móvil (RNF-07).
  Future<String> subirFoto(
    String token, {
    required int viajeId,
    required String tipo,
    required String imagenBase64,
    Map<String, dynamic>? gps,
  }) async {
    final json = await _api.postJson(
      '/api/viajes/$viajeId/foto',
      {
        'tipo': tipo,
        'imagen_base64': imagenBase64,
        'gps': ?gps,
      },
      token: token,
    );
    return json['url'] as String;
  }

  /// Envía puntos GPS del viaje en ruta.
  Future<void> enviarGps(
    String token, {
    required int viajeId,
    required List<Map<String, double>> puntos,
  }) async {
    await _api.postJson(
      '/api/viajes/$viajeId/gps',
      {'puntos': puntos},
      token: token,
    );
  }

  /// Finaliza el viaje. El backend exige foto de llenado y, si falta la de
  /// conformidad, una justificación.
  Future<void> finalizar(
    String token, {
    required int viajeId,
    String? justificacion,
  }) async {
    final body = <String, dynamic>{};
    if (justificacion != null) body['justificacion'] = justificacion;
    await _api.postJson('/api/viajes/$viajeId/finalizar', body, token: token);
  }

  /// Cancela un viaje en curso (se inició por error o no se podrá completar).
  Future<void> cancelar(
    String token, {
    required int viajeId,
    String? motivo,
  }) async {
    final body = <String, dynamic>{};
    if (motivo != null && motivo.isNotEmpty) body['motivo'] = motivo;
    await _api.postJson('/api/viajes/$viajeId/cancelar', body, token: token);
  }
}
