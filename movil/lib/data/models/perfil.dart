import 'package:equatable/equatable.dart';

/// Estado de la cisterna (RF-07): En Operación / En mantenimiento.
/// En la BD real la columna 'estado' usa 'operativa' | 'mantenimiento'.
enum EstadoCisterna {
  operacion,
  mantenimiento;

  String get apiValue =>
      this == EstadoCisterna.operacion ? 'operativa' : 'mantenimiento';

  String get label =>
      this == EstadoCisterna.operacion ? 'En Operación' : 'En mantenimiento';

  static EstadoCisterna fromApi(String? v) =>
      v == 'mantenimiento' ? EstadoCisterna.mantenimiento : EstadoCisterna.operacion;
}

class Usuario extends Equatable {
  final String nombre;
  final String rol; // 'chofer' | 'ayudante'
  final String telefono;

  const Usuario({required this.nombre, required this.rol, required this.telefono});

  String get rolLabel => rol == 'chofer' ? 'Chofer' : 'Ayudante';

  factory Usuario.fromJson(Map<String, dynamic> j) => Usuario(
        nombre: j['nombre'] ?? '—',
        rol: j['rol'] ?? '',
        telefono: j['telefono'] ?? '',
      );

  @override
  List<Object?> get props => [nombre, rol, telefono];
}

/// Perfil completo que alimenta la pantalla RF-07, servido por /api/perfil.
class Perfil extends Equatable {
  final Usuario usuario;
  final String placa;
  final int item;
  final int? capacidadLitros;
  final EstadoCisterna estado;

  const Perfil({
    required this.usuario,
    required this.placa,
    required this.item,
    required this.capacidadLitros,
    required this.estado,
  });

  factory Perfil.fromJson(Map<String, dynamic> j) {
    final cisterna = j['cisterna'] as Map<String, dynamic>;
    return Perfil(
      usuario: Usuario.fromJson(j['usuario'] as Map<String, dynamic>),
      placa: cisterna['placa'] ?? '',
      item: (cisterna['item'] ?? 0) as int,
      capacidadLitros: cisterna['capacidad_litros'] as int?,
      estado: EstadoCisterna.fromApi(cisterna['estado']),
    );
  }

  Perfil copyWith({EstadoCisterna? estado}) => Perfil(
        usuario: usuario,
        placa: placa,
        item: item,
        capacidadLitros: capacidadLitros,
        estado: estado ?? this.estado,
      );

  @override
  List<Object?> get props => [usuario, placa, item, capacidadLitros, estado];
}
