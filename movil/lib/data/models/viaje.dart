import 'package:equatable/equatable.dart';

/// Resumen de un viaje, usado en home (RF-02) e historial (RF-06).
class Viaje extends Equatable {
  final int id;
  final int numeroViaje;
  final String fecha;
  final String estado; // en_curso | completado | cancelado
  final String? origen;
  final String? destino;
  final String? distrito;
  final String? inicioAt;
  final String? finAt;
  final bool tieneFotoLlenado;
  final bool tieneFotoConformidad;

  const Viaje({
    required this.id,
    required this.numeroViaje,
    required this.fecha,
    required this.estado,
    this.origen,
    this.destino,
    this.distrito,
    this.inicioAt,
    this.finAt,
    this.tieneFotoLlenado = false,
    this.tieneFotoConformidad = false,
  });

  bool get enCurso => estado == 'en_curso';
  bool get completado => estado == 'completado';

  String get estadoLabel {
    switch (estado) {
      case 'completado':
        return 'Completado';
      case 'cancelado':
        return 'Cancelado';
      default:
        return 'En curso';
    }
  }

  factory Viaje.fromJson(Map<String, dynamic> j) => Viaje(
        id: j['id'] as int,
        numeroViaje: (j['numero_viaje'] ?? 0) as int,
        fecha: j['fecha'] ?? '',
        estado: j['estado'] ?? 'en_curso',
        origen: j['origen'],
        destino: j['destino'],
        distrito: j['distrito'],
        inicioAt: j['inicio_at'],
        finAt: j['fin_at'],
        tieneFotoLlenado: j['tiene_foto_llenado'] == true,
        tieneFotoConformidad: j['tiene_foto_conformidad'] == true,
      );

  @override
  List<Object?> get props => [id, numeroViaje, fecha, estado, destino];
}

/// Detalle de un viaje para la pantalla en ruta (RF-04) y detalle (RF-06).
class ViajeDetalle extends Equatable {
  final int id;
  final int numeroViaje;
  final String fecha;
  final String? origen;
  final String? destino;
  final String? distrito;
  final double? destinoLat;
  final double? destinoLng;
  final String estado;
  final bool tieneFotoLlenado;
  final bool tieneFotoConformidad;
  final String? fotoLlenadoUrl;
  final String? fotoConformidadUrl;
  final String? justificacion;

  const ViajeDetalle({
    required this.id,
    required this.numeroViaje,
    required this.fecha,
    required this.estado,
    this.origen,
    this.destino,
    this.distrito,
    this.destinoLat,
    this.destinoLng,
    this.tieneFotoLlenado = false,
    this.tieneFotoConformidad = false,
    this.fotoLlenadoUrl,
    this.fotoConformidadUrl,
    this.justificacion,
  });

  bool get enCurso => estado == 'en_curso';

  factory ViajeDetalle.fromJson(Map<String, dynamic> j) => ViajeDetalle(
        id: j['id'] as int,
        numeroViaje: (j['numero_viaje'] ?? 0) as int,
        fecha: j['fecha'] ?? '',
        estado: j['estado'] ?? 'en_curso',
        origen: j['origen'],
        destino: j['destino'],
        distrito: j['distrito'],
        destinoLat: (j['destino_lat'] as num?)?.toDouble(),
        destinoLng: (j['destino_lng'] as num?)?.toDouble(),
        tieneFotoLlenado: j['tiene_foto_llenado'] == true,
        tieneFotoConformidad: j['tiene_foto_conformidad'] == true,
        fotoLlenadoUrl: j['foto_llenado_url'],
        fotoConformidadUrl: j['foto_conformidad_url'],
        justificacion: j['justificacion'],
      );

  ViajeDetalle copyWith({
    String? estado,
    bool? tieneFotoLlenado,
    bool? tieneFotoConformidad,
    String? fotoLlenadoUrl,
    String? fotoConformidadUrl,
  }) =>
      ViajeDetalle(
        id: id,
        numeroViaje: numeroViaje,
        fecha: fecha,
        estado: estado ?? this.estado,
        origen: origen,
        destino: destino,
        distrito: distrito,
        destinoLat: destinoLat,
        destinoLng: destinoLng,
        tieneFotoLlenado: tieneFotoLlenado ?? this.tieneFotoLlenado,
        tieneFotoConformidad: tieneFotoConformidad ?? this.tieneFotoConformidad,
        fotoLlenadoUrl: fotoLlenadoUrl ?? this.fotoLlenadoUrl,
        fotoConformidadUrl: fotoConformidadUrl ?? this.fotoConformidadUrl,
        justificacion: justificacion,
      );

  @override
  List<Object?> get props =>
      [id, estado, tieneFotoLlenado, tieneFotoConformidad];
}
