import 'dart:async';
import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../core/services/connectivity_service.dart';
import '../../core/services/sync_queue.dart';
import '../../data/repositories/viaje_repository.dart';

class ConectividadState extends Equatable {
  final bool online;
  final int pendientes;
  final bool sincronizando;

  const ConectividadState({
    this.online = true,
    this.pendientes = 0,
    this.sincronizando = false,
  });

  ConectividadState copyWith({bool? online, int? pendientes, bool? sincronizando}) =>
      ConectividadState(
        online: online ?? this.online,
        pendientes: pendientes ?? this.pendientes,
        sincronizando: sincronizando ?? this.sincronizando,
      );

  @override
  List<Object?> get props => [online, pendientes, sincronizando];
}

/// Maneja el estado de conexión y sincroniza automáticamente la cola de
/// operaciones pendientes al recuperar internet (RF-05).
class ConectividadCubit extends Cubit<ConectividadState> {
  final ConnectivityService _conectividad;
  final ViajeRepository _repo;
  final SyncQueue _cola = SyncQueue();
  final String _token;
  StreamSubscription<bool>? _sub;

  ConectividadCubit({
    required ConnectivityService conectividad,
    required ViajeRepository repo,
    required String token,
  })  : _conectividad = conectividad,
        _repo = repo,
        _token = token,
        super(const ConectividadState()) {
    _iniciar();
  }

  Future<void> _iniciar() async {
    final online = await _conectividad.estaOnline();
    emit(state.copyWith(online: online, pendientes: _cola.pendientes));
    if (online) sincronizarAhora();

    _sub = _conectividad.onlineStream.listen((online) {
      emit(state.copyWith(online: online));
      if (online) sincronizarAhora();
    });
  }

  void refrescarPendientes() {
    emit(state.copyWith(pendientes: _cola.pendientes));
  }

  /// Vacía manualmente la cola de operaciones pendientes (RF-05).
  Future<void> limpiarPendientes() async {
    await _cola.limpiar();
    emit(state.copyWith(pendientes: 0, sincronizando: false));
  }

  Future<void> sincronizarAhora() async {
    if (state.sincronizando || _cola.pendientes == 0) {
      emit(state.copyWith(pendientes: _cola.pendientes));
      return;
    }
    emit(state.copyWith(sincronizando: true));
    try {
      await _cola.sincronizar(_repo, _token);
    } catch (_) {
      // queda pendiente para el próximo intento
    }
    emit(state.copyWith(sincronizando: false, pendientes: _cola.pendientes));
  }

  @override
  Future<void> close() {
    _sub?.cancel();
    return super.close();
  }
}
