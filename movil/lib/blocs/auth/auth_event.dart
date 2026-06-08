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
  const AuthSolicitarOtp({required this.placa, required this.rol});
  @override
  List<Object?> get props => [placa, rol];
}

/// Paso 2: verificar el código recibido.
class AuthVerificarOtp extends AuthEvent {
  final String codigo;
  const AuthVerificarOtp(this.codigo);
  @override
  List<Object?> get props => [codigo];
}

/// Volver del paso OTP al paso de placa.
class AuthVolverAInicio extends AuthEvent {
  const AuthVolverAInicio();
}

/// Cerrar sesión.
class AuthCerrarSesion extends AuthEvent {
  const AuthCerrarSesion();
}
