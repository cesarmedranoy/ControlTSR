import 'package:equatable/equatable.dart';
import '../../data/models/perfil.dart';

abstract class PerfilEvent extends Equatable {
  const PerfilEvent();
  @override
  List<Object?> get props => [];
}

/// Cargar el perfil del usuario actual (placa + rol).
class PerfilCargar extends PerfilEvent {
  final String placa;
  final String rol;
  const PerfilCargar({required this.placa, required this.rol});
  @override
  List<Object?> get props => [placa, rol];
}

/// Cambiar el estado de la cisterna (En Operación / En mantenimiento).
class PerfilCambiarEstado extends PerfilEvent {
  final EstadoCisterna estado;
  const PerfilCambiarEstado(this.estado);
  @override
  List<Object?> get props => [estado];
}
