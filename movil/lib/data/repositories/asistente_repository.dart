import '../../core/network/api_client.dart';

/// Mensaje de la conversación con el asistente.
class MensajeAsistente {
  final bool deUsuario;
  final String texto;
  final bool error;
  const MensajeAsistente({required this.deUsuario, required this.texto, this.error = false});

  Map<String, dynamic> toJson() => {'rol': deUsuario ? 'usuario' : 'asistente', 'texto': texto};
}

/// Asistente "Gotita" de la app: guía al chofer o ayudante. El backend limita
/// las respuestas al uso de la app y solo consulta los datos de su placa.
class AsistenteRepository {
  AsistenteRepository({required String token, ApiClient? api})
      : _token = token,
        _api = api ?? ApiClient();

  final String _token;
  final ApiClient _api;

  Future<String> preguntar(List<MensajeAsistente> historial) async {
    final res = await _api.postJson(
      '/api/asistente',
      {'mensajes': historial.where((m) => !m.error).map((m) => m.toJson()).toList()},
      token: _token,
      timeout: const Duration(seconds: 60),
    );
    return (res['texto'] as String?)?.trim().isNotEmpty == true
        ? res['texto'] as String
        : 'No tengo una respuesta para eso.';
  }
}
