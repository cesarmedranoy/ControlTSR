import '../../core/network/api_client.dart';
import '../../core/session/session_store.dart';
import '../models/sesion.dart';

/// Acceso al login por placa + OTP (RF-01) a través del backend Next.js.
class AuthRepository {
  AuthRepository({ApiClient? api, SessionStore? store})
      : _api = api ?? ApiClient(),
        _store = store ?? SessionStore();

  final ApiClient _api;
  final SessionStore _store;

  /// Paso 1: pide el envío del OTP por WhatsApp.
  /// Devuelve el código solo en modo desarrollo (dev_codigo), si el backend lo expone.
  Future<String?> solicitarOtp({
    required String placa,
    required String rol,
    String? turnstileToken,
  }) async {
    final json = await _api.postJson('/api/auth/solicitar-otp', {
      'placa': placa,
      'rol': rol,
      'turnstile_token': ?turnstileToken,
    });
    return json['dev_codigo'] as String?;
  }

  /// Paso 2: verifica el código y crea la sesión.
  Future<Sesion> verificarOtp({
    required String placa,
    required String rol,
    required String codigo,
  }) async {
    final json = await _api.postJson('/api/auth/verificar-otp', {
      'placa': placa,
      'rol': rol,
      'codigo': codigo,
    });
    final sesion = Sesion.fromJson(json);
    await _store.guardar(sesion);
    return sesion;
  }

  /// Recupera la sesión guardada (al abrir la app).
  Future<Sesion?> sesionGuardada() => _store.cargar();

  /// Cierra la sesión en el servidor (para poder volver a ingresar, HU-01) y
  /// en el celular. Si no hay conexión, igual se cierra localmente.
  Future<void> cerrarSesion() async {
    final sesion = await _store.cargar();
    if (sesion != null && sesion.token.isNotEmpty) {
      try {
        await _api.postJson('/api/auth/logout', {}, token: sesion.token);
      } catch (_) {}
    }
    await _store.limpiar();
  }

  /// Borra solo la sesión del celular (el servidor ya la invalidó).
  Future<void> olvidarSesionLocal() => _store.limpiar();
}
