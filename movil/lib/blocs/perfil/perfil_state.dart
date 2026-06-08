import 'package:equatable/equatable.dart';
import '../../data/models/perfil.dart';

enum PerfilStatus { inicial, cargando, listo, error }

class PerfilState extends Equatable {
  final PerfilStatus status;
  final Perfil? perfil;
  final String? error;
  final bool actualizandoEstado;

  const PerfilState({
    this.status = PerfilStatus.inicial,
    this.perfil,
    this.error,
    this.actualizandoEstado = false,
  });

  PerfilState copyWith({
    PerfilStatus? status,
    Perfil? perfil,
    String? error,
    bool? actualizandoEstado,
  }) {
    return PerfilState(
      status: status ?? this.status,
      perfil: perfil ?? this.perfil,
      error: error,
      actualizandoEstado: actualizandoEstado ?? this.actualizandoEstado,
    );
  }

  @override
  List<Object?> get props => [status, perfil, error, actualizandoEstado];
}
