import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/ui.dart';
import '../../../core/utils/formato.dart';
import '../../../data/models/viaje.dart';
import '../../../blocs/historial/historial_bloc.dart';
import '../../widgets/tarjeta_viaje.dart';

/// RF-06 — Historial de viajes con filtros. Estilo navy, claro/oscuro.
/// Letra grande, filtros como botones claros y días separados con su fecha.
class HistorialScreen extends StatelessWidget {
  final void Function(int viajeId)? onAbrirViaje;
  const HistorialScreen({super.key, this.onAbrirViaje});

  static const _filtros = {
    'todos': 'Todos',
    'hoy': 'Hoy',
    'semana': 'Esta semana',
    'mes': 'Este mes',
  };

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Scaffold(
      backgroundColor: pal.bg,
      body: Column(
        children: [
          const NavyHeader(
            titulo: 'Historial',
            subtitulo: 'Tus viajes, del más nuevo al más antiguo',
          ),
          const SizedBox(height: 14),
          BlocBuilder<HistorialBloc, HistorialState>(
            buildWhen: (a, b) => a.filtro != b.filtro,
            builder: (context, state) {
              return SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Row(
                  children: _filtros.entries.map((e) {
                    final sel = state.filtro == e.key;
                    final fg = sel
                        ? (context.isDark
                              ? const Color(0xFF0D1320)
                              : Colors.white)
                        : pal.text;
                    return Padding(
                      padding: const EdgeInsets.only(right: 10),
                      child: GestureDetector(
                        onTap: () => context.read<HistorialBloc>().add(
                          HistorialCargar(filtro: e.key),
                        ),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 150),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 18,
                            vertical: 12,
                          ),
                          decoration: BoxDecoration(
                            color: sel ? pal.brand : pal.card,
                            borderRadius: BorderRadius.circular(30),
                            border: Border.all(
                              color: sel ? pal.brand : pal.border,
                              width: 1.5,
                            ),
                            boxShadow: sel
                                ? [
                                    BoxShadow(
                                      color: pal.brand.withValues(alpha: 0.25),
                                      blurRadius: 12,
                                      offset: const Offset(0, 4),
                                    ),
                                  ]
                                : null,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (sel) ...[
                                Icon(AppIcons.ok, size: 20, color: fg),
                                const SizedBox(width: 6),
                              ],
                              Text(
                                e.value,
                                style: TextStyle(
                                  color: fg,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 17,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              );
            },
          ),
          const SizedBox(height: 8),
          Expanded(
            child: BlocBuilder<HistorialBloc, HistorialState>(
              builder: (context, state) {
                if (state.status == HistorialStatus.cargando ||
                    state.status == HistorialStatus.inicial) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (state.status == HistorialStatus.error) {
                  return _Mensaje(
                    icon: AppIcons.sinConexion,
                    color: AppColors.error,
                    titulo: 'No se pudo cargar',
                    texto: state.error ?? 'Error',
                  );
                }
                if (state.viajes.isEmpty) {
                  return const _Mensaje(
                    icon: AppIcons.vacio,
                    color: AppColors.primary,
                    titulo: 'Sin viajes',
                    texto: 'No hay viajes en este periodo.\nPrueba con otro filtro.',
                  );
                }
                // Encabezado por día ("Hoy", "Ayer", "3 nov") y sus viajes debajo.
                final filas = <Object>[];
                String? dia;
                for (final v in state.viajes) {
                  if (v.fecha != dia) {
                    dia = v.fecha;
                    filas.add(dia);
                  }
                  filas.add(v);
                }
                return RefreshIndicator(
                  onRefresh: () async => context.read<HistorialBloc>().add(
                    HistorialCargar(filtro: state.filtro),
                  ),
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 150),
                    itemCount: filas.length,
                    itemBuilder: (_, i) {
                      final f = filas[i];
                      if (f is String) {
                        final n = state.viajes
                            .where((v) => v.fecha == f)
                            .length;
                        return Padding(
                          padding: EdgeInsets.fromLTRB(
                            2,
                            i == 0 ? 8 : 18,
                            2,
                            10,
                          ),
                          child: Row(
                            children: [
                              Icon(
                                AppIcons.calendario,
                                size: 22,
                                color: pal.brand,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  fechaAmigable(f),
                                  style: TextStyle(
                                    color: pal.brand,
                                    fontSize: 20,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 5,
                                ),
                                decoration: BoxDecoration(
                                  color: pal.brand.withValues(alpha: 0.10),
                                  borderRadius: BorderRadius.circular(20),
                                ),
                                child: Text(
                                  '$n ${n == 1 ? 'viaje' : 'viajes'}',
                                  style: TextStyle(
                                    color: pal.brand,
                                    fontSize: 15,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      }
                      final v = f as Viaje;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: TarjetaViaje(
                          viaje: v,
                          mostrarFotos: true,
                          onTap: onAbrirViaje == null
                              ? null
                              : () => onAbrirViaje!(v.id),
                        ),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// Mensaje grande y centrado (lista vacía o error).
class _Mensaje extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String titulo;
  final String texto;
  const _Mensaje({
    required this.icon,
    required this.color,
    required this.titulo,
    required this.texto,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Center(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(32, 0, 32, 100),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            IconoTile(icon, color: color, size: 88),
            const SizedBox(height: 16),
            Text(
              titulo,
              style: TextStyle(
                color: pal.text,
                fontSize: 22,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              texto,
              textAlign: TextAlign.center,
              style: TextStyle(color: pal.textSec, fontSize: 17, height: 1.4),
            ),
          ],
        ),
      ),
    );
  }
}
