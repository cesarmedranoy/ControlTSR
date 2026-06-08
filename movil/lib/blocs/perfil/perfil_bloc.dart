import 'package:flutter_bloc/flutter_bloc.dart';
import '../../core/network/api_client.dart';
import '../../data/repositories/perfil_repository.dart';
import 'perfil_event.dart';
import 'perfil_state.dart';

/// Lógica de presentación del perfil (RF-07). Toda la lógica de negocio real
/// vive en el backend; aquí solo se orquesta la carga y el cambio de estado.
class PerfilBloc extends Bloc<PerfilEvent, PerfilState> {
  final PerfilRepository _repo;

  PerfilBloc({required PerfilRepository repo})
      : _repo = repo,
        super(const PerfilState()) {
    on<PerfilCargar>(_onCargar);
    on<PerfilCambiarEstado>(_onCambiarEstado);
  }

  Future<void> _onCargar(PerfilCargar e, Emitter<PerfilState> emit) async {
    emit(state.copyWith(status: PerfilStatus.cargando, error: null));
    try {
      final perfil = await _repo.cargarPerfil(placa: e.placa, rol: e.rol);
      emit(state.copyWith(status: PerfilStatus.listo, perfil: perfil));
    } on ApiException catch (ex) {
      emit(state.copyWith(status: PerfilStatus.error, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        status: PerfilStatus.error,
        error: 'No se pudo conectar con el servidor. Revisa tu conexión.',
      ));
    }
  }

  Future<void> _onCambiarEstado(
    PerfilCambiarEstado e,
    Emitter<PerfilState> emit,
  ) async {
    final perfil = state.perfil;
    if (perfil == null || perfil.estado == e.estado) return;

    emit(state.copyWith(actualizandoEstado: true, error: null));
    try {
      final nuevo = await _repo.cambiarEstado(placa: perfil.placa, estado: e.estado);
      emit(state.copyWith(
        perfil: perfil.copyWith(estado: nuevo),
        actualizandoEstado: false,
      ));
    } on ApiException catch (ex) {
      emit(state.copyWith(actualizandoEstado: false, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        actualizandoEstado: false,
        error: 'No se pudo actualizar el estado. Intenta de nuevo.',
      ));
    }
  }
}
