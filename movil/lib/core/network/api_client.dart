import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/app_config.dart';

/// Error de API con mensaje legible para mostrar al usuario (RNF-16).
class ApiException implements Exception {
  final String mensaje;
  final int? statusCode;
  ApiException(this.mensaje, {this.statusCode});
  @override
  String toString() => mensaje;
}

/// Cliente HTTP delgado hacia el backend Next.js. La app móvil no habla
/// directamente con Supabase para los datos de negocio: pasa por las API
/// routes de Next.js (arquitectura cliente-servidor de 3 capas).
class ApiClient {
  ApiClient({http.Client? client, String? baseUrl})
      : _client = client ?? http.Client(),
        _baseUrl = baseUrl ?? AppConfig.apiBaseUrl;

  /// Se invoca cuando el backend rechaza una sesión (401 con token), por
  /// ejemplo porque la oficina la cerró desde el panel (HU-03).
  static void Function()? alExpirarSesion;

  final http.Client _client;
  final String _baseUrl;

  Uri _uri(String path, [Map<String, dynamic>? query]) {
    final q = query?.map((k, v) => MapEntry(k, '$v'));
    return Uri.parse('$_baseUrl$path').replace(queryParameters: q);
  }

  Future<Map<String, dynamic>> getJson(
    String path, {
    Map<String, dynamic>? query,
    String? token,
  }) async {
    final res = await _client
        .get(_uri(path, query), headers: _headers(token))
        .timeout(const Duration(seconds: 10));
    return _procesar(res, conSesion: token != null);
  }

  Future<Map<String, dynamic>> postJson(
    String path,
    Map<String, dynamic> body, {
    String? token,
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final res = await _client
        .post(
          _uri(path),
          headers: _headers(token, json: true),
          body: jsonEncode(body),
        )
        .timeout(timeout);
    return _procesar(res, conSesion: token != null);
  }

  Map<String, String> _headers(String? token, {bool json = false}) {
    return {
      if (json) 'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  Future<Map<String, dynamic>> patchJson(
    String path,
    Map<String, dynamic> body, {
    String? token,
  }) async {
    final res = await _client
        .patch(
          _uri(path),
          headers: _headers(token, json: true),
          body: jsonEncode(body),
        )
        .timeout(const Duration(seconds: 10));
    return _procesar(res, conSesion: token != null);
  }

  Map<String, dynamic> _procesar(http.Response res, {bool conSesion = false}) {
    final cuerpo = res.body.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 200 && res.statusCode < 300) {
      return cuerpo;
    }
    if (res.statusCode == 401 && conSesion) {
      alExpirarSesion?.call();
    }
    throw ApiException(
      cuerpo['error']?.toString() ?? 'Error del servidor (${res.statusCode}).',
      statusCode: res.statusCode,
    );
  }
}
