import 'package:equatable/equatable.dart';
import '../../data/models/sesion.dart';

/// Fase del flujo de autenticación.
enum AuthFase {
  desconocido, // aún no se sabe si hay sesión (splash)
  ingresoPlaca, // pantalla de placa + rol
  ingresoOtp, // pantalla del código
  autenticado, // sesión activa
}

class AuthState extends Equatable {
  final AuthFase fase;
  final bool cargando;
  final String? error;

  // Datos en curso del login
  final String? placa;
  final String? rol;
  final String? devCodigo; // solo en modo desarrollo

  /// Cambia cada vez que se reenvía el código, para avisar al usuario (HU-02).
  final int reenvios;

  // Sesión activa
  final Sesion? sesion;

  const AuthState({
    this.fase = AuthFase.desconocido,
    this.cargando = false,
    this.error,
    this.placa,
    this.rol,
    this.devCodigo,
    this.reenvios = 0,
    this.sesion,
  });

  AuthState copyWith({
    AuthFase? fase,
    bool? cargando,
    String? error,
    String? placa,
    String? rol,
    String? devCodigo,
    bool reenviado = false,
    Sesion? sesion,
  }) {
    return AuthState(
      fase: fase ?? this.fase,
      cargando: cargando ?? this.cargando,
      error: error,
      placa: placa ?? this.placa,
      rol: rol ?? this.rol,
      devCodigo: devCodigo,
      reenvios: reenviado ? reenvios + 1 : reenvios,
      sesion: sesion ?? this.sesion,
    );
  }

  @override
  List<Object?> get props =>
      [fase, cargando, error, placa, rol, devCodigo, reenvios, sesion];
}
