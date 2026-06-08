import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../core/network/api_client.dart';
import '../../data/models/home_data.dart';
import '../../data/repositories/home_repository.dart';

// --------------------------- Eventos ---------------------------
abstract class HomeEvent extends Equatable {
  const HomeEvent();
  @override
  List<Object?> get props => [];
}

class HomeCargar extends HomeEvent {
  const HomeCargar();
}

// --------------------------- Estado ----------------------------
enum HomeStatus { inicial, cargando, listo, error }

class HomeState extends Equatable {
  final HomeStatus status;
  final HomeData? data;
  final String? error;

  const HomeState({this.status = HomeStatus.inicial, this.data, this.error});

  HomeState copyWith({HomeStatus? status, HomeData? data, String? error}) =>
      HomeState(
        status: status ?? this.status,
        data: data ?? this.data,
        error: error,
      );

  @override
  List<Object?> get props => [status, data, error];
}

// --------------------------- BLoC ------------------------------
class HomeBloc extends Bloc<HomeEvent, HomeState> {
  final HomeRepository _repo;
  final String _token;

  HomeBloc({required HomeRepository repo, required String token})
      : _repo = repo,
        _token = token,
        super(const HomeState()) {
    on<HomeCargar>(_onCargar);
  }

  Future<void> _onCargar(HomeCargar e, Emitter<HomeState> emit) async {
    emit(state.copyWith(status: HomeStatus.cargando, error: null));
    try {
      final data = await _repo.cargar(_token);
      emit(state.copyWith(status: HomeStatus.listo, data: data));
    } on ApiException catch (ex) {
      emit(state.copyWith(status: HomeStatus.error, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        status: HomeStatus.error,
        error: 'No se pudo cargar la información. Revisa tu conexión.',
      ));
    }
  }
}
