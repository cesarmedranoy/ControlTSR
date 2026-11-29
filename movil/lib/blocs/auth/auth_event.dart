import 'package:equatable/equatable.dart';

abstract class AuthEvent extends Equatable {
  const AuthEvent();
  @override
  List<Object?> get props => [];
}

/// Al abrir la app: revisa si hay sesión guardada.
class AuthIniciar extends AuthEvent {
  const AuthIniciar();
}

/// Paso 1 del login: solicitar OTP para placa + rol.
class AuthSolicitarOtp extends AuthEvent {
  final String placa;
  final String rol;
  /// Token de Cloudflare Turnstile (null si está desactivado).
  final String? turnstileToken;
  const AuthSolicitarOtp({
    required this.placa,
    required this.rol,
    this.turnstileToken,
  });
  @override
  List<Object?> get props => [placa, rol, turnstileToken];
}

/// Paso 2: verificar el código recibido.
class AuthVerificarOtp extends AuthEvent {
  final String codigo;
  const AuthVerificarOtp(this.codigo);
  @override
  List<Object?> get props => [codigo];
}

/// Pedir un código nuevo para la misma placa y rol (HU-02).
class AuthReenviarOtp extends AuthEvent {
  /// Token nuevo de Turnstile (es de un solo uso).
  final String? turnstileToken;
  const AuthReenviarOtp({this.turnstileToken});
  @override
  List<Object?> get props => [turnstileToken];
}

/// El backend rechazó la sesión (cerrada desde la oficina o expirada).
class AuthSesionExpirada extends AuthEvent {
  const AuthSesionExpirada();
}

/// Volver del paso OTP al paso de placa.
class AuthVolverAInicio extends AuthEvent {
  const AuthVolverAInicio();
}

/// Cerrar sesión.
class AuthCerrarSesion extends AuthEvent {
  const AuthCerrarSesion();
}
