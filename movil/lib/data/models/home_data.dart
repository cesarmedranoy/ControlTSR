import 'package:equatable/equatable.dart';
import 'perfil.dart';
import 'viaje.dart';

/// Estadísticas del día para la pantalla principal (RF-02).
class StatsDia extends Equatable {
  final int totalHoy;
  final int enCursoHoy;
  final int completadosTotal;
  final int fotosTotal;

  const StatsDia({
    required this.totalHoy,
    required this.enCursoHoy,
    required this.completadosTotal,
    required this.fotosTotal,
  });

  factory StatsDia.fromJson(Map<String, dynamic> j) => StatsDia(
        totalHoy: (j['total_hoy'] ?? 0) as int,
        enCursoHoy: (j['en_curso_hoy'] ?? 0) as int,
        completadosTotal: (j['completados_total'] ?? 0) as int,
        fotosTotal: (j['fotos_total'] ?? 0) as int,
      );

  @override
  List<Object?> get props => [totalHoy, enCursoHoy, completadosTotal, fotosTotal];
}

/// Datos completos de la pantalla principal (RF-02).
class HomeData extends Equatable {
  final String nombre;
  final String rol;
  final String placa;
  final int item;
  final EstadoCisterna estado;
  final int? capacidadLitros;
  final StatsDia stats;
  final List<Viaje> recientes;

  const HomeData({
    required this.nombre,
    required this.rol,
    required this.placa,
    required this.item,
    required this.estado,
    required this.capacidadLitros,
    required this.stats,
    required this.recientes,
  });

  factory HomeData.fromJson(Map<String, dynamic> j) {
    final c = j['cisterna'] as Map<String, dynamic>;
    return HomeData(
      nombre: (j['usuario']?['nombre']) ?? '',
      rol: (j['usuario']?['rol']) ?? '',
      placa: c['placa'] ?? '',
      item: (c['item'] ?? 0) as int,
      estado: EstadoCisterna.fromApi(c['estado']),
      capacidadLitros: c['capacidad_litros'] as int?,
      stats: StatsDia.fromJson(j['stats'] as Map<String, dynamic>),
      recientes: ((j['viajes_recientes'] ?? []) as List)
          .map((v) => Viaje.fromJson(v as Map<String, dynamic>))
          .toList(),
    );
  }

  @override
  List<Object?> get props =>
      [nombre, rol, placa, item, estado, capacidadLitros, stats, recientes];
}
