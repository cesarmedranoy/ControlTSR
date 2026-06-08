import 'package:equatable/equatable.dart';

/// Destino seleccionable en el registro de viaje (RF-03).
class Destino extends Equatable {
  final int id;
  final String nombre;
  final String? distrito;

  const Destino({required this.id, required this.nombre, this.distrito});

  factory Destino.fromJson(Map<String, dynamic> j) => Destino(
        id: j['id'] as int,
        nombre: j['nombre'] ?? '',
        distrito: j['distrito'],
      );

  @override
  List<Object?> get props => [id, nombre, distrito];
}
