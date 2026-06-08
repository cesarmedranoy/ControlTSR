import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../core/network/api_client.dart';
import '../../data/models/viaje.dart';
import '../../data/repositories/viaje_repository.dart';

// --------------------------- Eventos ---------------------------
abstract class HistorialEvent extends Equatable {
  const HistorialEvent();
  @override
  List<Object?> get props => [];
}

class HistorialCargar extends HistorialEvent {
  final String filtro; // todos | hoy | semana | mes
  const HistorialCargar({this.filtro = 'todos'});
  @override
  List<Object?> get props => [filtro];
}

// --------------------------- Estado ----------------------------
enum HistorialStatus { inicial, cargando, listo, error }

class HistorialState extends Equatable {
  final HistorialStatus status;
  final List<Viaje> viajes;
  final String filtro;
  final String? error;

  const HistorialState({
    this.status = HistorialStatus.inicial,
    this.viajes = const [],
    this.filtro = 'todos',
    this.error,
  });

  HistorialState copyWith({
    HistorialStatus? status,
    List<Viaje>? viajes,
    String? filtro,
    String? error,
  }) =>
      HistorialState(
        status: status ?? this.status,
        viajes: viajes ?? this.viajes,
        filtro: filtro ?? this.filtro,
        error: error,
      );

  @override
  List<Object?> get props => [status, viajes, filtro, error];
}

// --------------------------- BLoC ------------------------------
class HistorialBloc extends Bloc<HistorialEvent, HistorialState> {
  final ViajeRepository _repo;
  final String _token;

  HistorialBloc({required ViajeRepository repo, required String token})
      : _repo = repo,
        _token = token,
        super(const HistorialState()) {
    on<HistorialCargar>(_onCargar);
  }

  Future<void> _onCargar(
    HistorialCargar e,
    Emitter<HistorialState> emit,
  ) async {
    emit(state.copyWith(
      status: HistorialStatus.cargando,
      filtro: e.filtro,
      error: null,
    ));
    try {
      final viajes = await _repo.historial(_token, filtro: e.filtro);
      emit(state.copyWith(status: HistorialStatus.listo, viajes: viajes));
    } on ApiException catch (ex) {
      emit(state.copyWith(status: HistorialStatus.error, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        status: HistorialStatus.error,
        error: 'No se pudo cargar el historial.',
      ));
    }
  }
}
