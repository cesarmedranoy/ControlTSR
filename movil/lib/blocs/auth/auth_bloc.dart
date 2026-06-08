import 'package:flutter_bloc/flutter_bloc.dart';
import '../../core/network/api_client.dart';
import '../../data/repositories/auth_repository.dart';
import 'auth_event.dart';
import 'auth_state.dart';

/// Maneja el flujo de autenticación por placa + OTP (RF-01).
class AuthBloc extends Bloc<AuthEvent, AuthState> {
  final AuthRepository _repo;

  AuthBloc({required AuthRepository repo})
      : _repo = repo,
        super(const AuthState()) {
    on<AuthIniciar>(_onIniciar);
    on<AuthSolicitarOtp>(_onSolicitarOtp);
    on<AuthVerificarOtp>(_onVerificarOtp);
    on<AuthVolverAInicio>(_onVolver);
    on<AuthCerrarSesion>(_onCerrar);
  }

  Future<void> _onIniciar(AuthIniciar e, Emitter<AuthState> emit) async {
    final sesion = await _repo.sesionGuardada();
    if (sesion != null && sesion.token.isNotEmpty) {
      emit(state.copyWith(fase: AuthFase.autenticado, sesion: sesion));
    } else {
      emit(state.copyWith(fase: AuthFase.ingresoPlaca));
    }
  }

  Future<void> _onSolicitarOtp(
    AuthSolicitarOtp e,
    Emitter<AuthState> emit,
  ) async {
    emit(state.copyWith(cargando: true, error: null));
    try {
      final dev = await _repo.solicitarOtp(placa: e.placa, rol: e.rol);
      emit(state.copyWith(
        cargando: false,
        fase: AuthFase.ingresoOtp,
        placa: e.placa,
        rol: e.rol,
        devCodigo: dev,
      ));
    } on ApiException catch (ex) {
      emit(state.copyWith(cargando: false, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        cargando: false,
        error: 'No se pudo conectar con el servidor. Revisa tu conexión.',
      ));
    }
  }

  Future<void> _onVerificarOtp(
    AuthVerificarOtp e,
    Emitter<AuthState> emit,
  ) async {
    final placa = state.placa, rol = state.rol;
    if (placa == null || rol == null) return;

    emit(state.copyWith(cargando: true, error: null));
    try {
      final sesion = await _repo.verificarOtp(
        placa: placa,
        rol: rol,
        codigo: e.codigo,
      );
      emit(state.copyWith(
        cargando: false,
        fase: AuthFase.autenticado,
        sesion: sesion,
      ));
    } on ApiException catch (ex) {
      emit(state.copyWith(cargando: false, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        cargando: false,
        error: 'No se pudo verificar el código. Intenta de nuevo.',
      ));
    }
  }

  void _onVolver(AuthVolverAInicio e, Emitter<AuthState> emit) {
    emit(state.copyWith(fase: AuthFase.ingresoPlaca, error: null, devCodigo: null));
  }

  Future<void> _onCerrar(AuthCerrarSesion e, Emitter<AuthState> emit) async {
    await _repo.cerrarSesion();
    emit(const AuthState(fase: AuthFase.ingresoPlaca));
  }
}
