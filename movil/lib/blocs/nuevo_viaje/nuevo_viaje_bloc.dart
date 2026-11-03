import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../core/network/api_client.dart';
import '../../data/models/destino.dart';
import '../../data/repositories/viaje_repository.dart';

// --------------------------- Eventos ---------------------------
abstract class NuevoViajeEvent extends Equatable {
  const NuevoViajeEvent();
  @override
  List<Object?> get props => [];
}

class NuevoViajeCargarDestinos extends NuevoViajeEvent {
  const NuevoViajeCargarDestinos();
}

class NuevoViajeSeleccionarDestino extends NuevoViajeEvent {
  final int destinoId;
  const NuevoViajeSeleccionarDestino(this.destinoId);
  @override
  List<Object?> get props => [destinoId];
}

class NuevoViajeRegistrar extends NuevoViajeEvent {
  final String? origen;

  /// Hora de inicio corregida por el ayudante (HU-05); null = ahora.
  final DateTime? inicio;
  const NuevoViajeRegistrar({this.origen, this.inicio});
  @override
  List<Object?> get props => [origen, inicio];
}

// --------------------------- Estado ----------------------------
enum NuevoViajeStatus { cargando, listo, registrando, registrado, error }

class NuevoViajeState extends Equatable {
  final NuevoViajeStatus status;
  final List<Destino> destinos;
  final int? destinoSeleccionado;
  final String? error;
  final int? numeroViajeCreado;
  final int? viajeIdCreado;
  // Datos de precarga del formulario (RF-03).
  final int numeroViaje;
  final String fecha;
  final String origen;

  const NuevoViajeState({
    this.status = NuevoViajeStatus.cargando,
    this.destinos = const [],
    this.destinoSeleccionado,
    this.error,
    this.numeroViajeCreado,
    this.viajeIdCreado,
    this.numeroViaje = 1,
    this.fecha = '',
    this.origen = '',
  });

  NuevoViajeState copyWith({
    NuevoViajeStatus? status,
    List<Destino>? destinos,
    int? destinoSeleccionado,
    String? error,
    int? numeroViajeCreado,
    int? viajeIdCreado,
    int? numeroViaje,
    String? fecha,
    String? origen,
  }) =>
      NuevoViajeState(
        status: status ?? this.status,
        destinos: destinos ?? this.destinos,
        destinoSeleccionado: destinoSeleccionado ?? this.destinoSeleccionado,
        error: error,
        numeroViajeCreado: numeroViajeCreado,
        viajeIdCreado: viajeIdCreado,
        numeroViaje: numeroViaje ?? this.numeroViaje,
        fecha: fecha ?? this.fecha,
        origen: origen ?? this.origen,
      );

  @override
  List<Object?> get props => [
        status,
        destinos,
        destinoSeleccionado,
        error,
        numeroViajeCreado,
        viajeIdCreado,
        numeroViaje,
        fecha,
        origen,
      ];
}

// --------------------------- BLoC ------------------------------
class NuevoViajeBloc extends Bloc<NuevoViajeEvent, NuevoViajeState> {
  final ViajeRepository _repo;
  final String _token;

  NuevoViajeBloc({required ViajeRepository repo, required String token})
      : _repo = repo,
        _token = token,
        super(const NuevoViajeState()) {
    on<NuevoViajeCargarDestinos>(_onCargar);
    on<NuevoViajeSeleccionarDestino>(_onSeleccionar);
    on<NuevoViajeRegistrar>(_onRegistrar);
  }

  Future<void> _onCargar(
    NuevoViajeCargarDestinos e,
    Emitter<NuevoViajeState> emit,
  ) async {
    emit(state.copyWith(status: NuevoViajeStatus.cargando, error: null));
    try {
      final destinos = await _repo.destinos(_token);
      final prefill = await _repo.prefillNuevoViaje(_token);
      emit(state.copyWith(
        status: NuevoViajeStatus.listo,
        destinos: destinos,
        numeroViaje: (prefill['numero_viaje'] ?? 1) as int,
        fecha: (prefill['fecha'] ?? '') as String,
        origen: (prefill['origen'] ?? '') as String,
      ));
    } on ApiException catch (ex) {
      emit(state.copyWith(status: NuevoViajeStatus.error, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        status: NuevoViajeStatus.error,
        error: 'No se pudieron cargar los destinos.',
      ));
    }
  }

  void _onSeleccionar(
    NuevoViajeSeleccionarDestino e,
    Emitter<NuevoViajeState> emit,
  ) {
    emit(state.copyWith(destinoSeleccionado: e.destinoId, error: null));
  }

  Future<void> _onRegistrar(
    NuevoViajeRegistrar e,
    Emitter<NuevoViajeState> emit,
  ) async {
    final destinoId = state.destinoSeleccionado;
    if (destinoId == null) {
      emit(state.copyWith(error: 'Selecciona un destino primero.'));
      return;
    }
    emit(state.copyWith(status: NuevoViajeStatus.registrando, error: null));
    try {
      final r = await _repo.crear(
        _token,
        destinoId: destinoId,
        origen: e.origen,
        inicio: e.inicio,
      );
      emit(state.copyWith(
        status: NuevoViajeStatus.registrado,
        numeroViajeCreado: r['numero_viaje'] as int?,
        viajeIdCreado: r['id'] as int?,
      ));
    } on ApiException catch (ex) {
      // RF-09: el backend devuelve 409 cuando se alcanza el límite diario.
      emit(state.copyWith(status: NuevoViajeStatus.listo, error: ex.mensaje));
    } catch (_) {
      emit(state.copyWith(
        status: NuevoViajeStatus.listo,
        error: 'No se pudo registrar el viaje. Intenta de nuevo.',
      ));
    }
  }
}
