import 'package:equatable/equatable.dart';

/// Sesión autenticada del trabajador (RF-01). Se obtiene al verificar el OTP.
class Sesion extends Equatable {
  final String token; // JWT firmado por el backend
  final String nombre;
  final String rol; // 'chofer' | 'ayudante'
  final String placa;
  final int? item;

  const Sesion({
    required this.token,
    required this.nombre,
    required this.rol,
    required this.placa,
    this.item,
  });

  String get rolLabel => rol == 'chofer' ? 'Chofer' : 'Ayudante';

  factory Sesion.fromJson(Map<String, dynamic> j) => Sesion(
        token: j['token'] ?? '',
        nombre: (j['usuario']?['nombre']) ?? '',
        rol: (j['usuario']?['rol']) ?? '',
        placa: j['placa'] ?? '',
        item: j['item'] as int?,
      );

  Map<String, dynamic> toStorage() => {
        'token': token,
        'nombre': nombre,
        'rol': rol,
        'placa': placa,
        'item': item,
      };

  factory Sesion.fromStorage(Map<String, dynamic> j) => Sesion(
        token: j['token'] ?? '',
        nombre: j['nombre'] ?? '',
        rol: j['rol'] ?? '',
        placa: j['placa'] ?? '',
        item: j['item'] as int?,
      );

  @override
  List<Object?> get props => [token, nombre, rol, placa, item];
}
