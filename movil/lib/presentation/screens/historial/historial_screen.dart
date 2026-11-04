import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/theme/ui.dart';
import '../../../core/utils/formato.dart';
import '../../../data/models/viaje.dart';
import '../../../blocs/historial/historial_bloc.dart';
import '../../widgets/tarjeta_viaje.dart';

/// RF-06 — Historial de viajes con filtros. Estilo navy, claro/oscuro.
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
            subtitulo: 'Viajes registrados',
          ),
          const SizedBox(height: 12),
          BlocBuilder<HistorialBloc, HistorialState>(
            buildWhen: (a, b) => a.filtro != b.filtro,
            builder: (context, state) {
              return SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Row(
                  children: _filtros.entries.map((e) {
                    final sel = state.filtro == e.key;
                    return Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: GestureDetector(
                        onTap: () => context.read<HistorialBloc>().add(
                          HistorialCargar(filtro: e.key),
                        ),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 150),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 9,
                          ),
                          decoration: BoxDecoration(
                            color: sel ? pal.brand : pal.card,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: sel ? pal.brand : pal.border,
                            ),
                          ),
                          child: Text(
                            e.value,
                            style: TextStyle(
                              color: sel
                                  ? (context.isDark
                                        ? const Color(0xFF0D1320)
                                        : Colors.white)
                                  : pal.text,
                              fontWeight: FontWeight.w600,
                              fontSize: 13,
                            ),
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              );
            },
          ),
          const SizedBox(height: 10),
          Expanded(
            child: BlocBuilder<HistorialBloc, HistorialState>(
              builder: (context, state) {
                if (state.status == HistorialStatus.cargando ||
                    state.status == HistorialStatus.inicial) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (state.status == HistorialStatus.error) {
                  return Center(child: Text(state.error ?? 'Error'));
                }
                if (state.viajes.isEmpty) {
                  return Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.inbox, size: 48, color: pal.textMuted),
                        const SizedBox(height: 8),
                        Text(
                          'No hay viajes en este periodo.',
                          style: TextStyle(color: pal.textSec),
                        ),
                      ],
                    ),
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
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 110),
                    itemCount: filas.length,
                    itemBuilder: (_, i) {
                      final f = filas[i];
                      if (f is String) {
                        final n = state.viajes
                            .where((v) => v.fecha == f)
                            .length;
                        return Padding(
                          padding: EdgeInsets.fromLTRB(
                            4,
                            i == 0 ? 4 : 12,
                            4,
                            8,
                          ),
                          child: Row(
                            children: [
                              Text(
                                fechaAmigable(f).toUpperCase(),
                                style: TextStyle(
                                  color: pal.textSec,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.5,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Divider(color: pal.border, height: 1),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                '$n ${n == 1 ? 'viaje' : 'viajes'}',
                                style: TextStyle(
                                  color: pal.textMuted,
                                  fontSize: 11.5,
                                ),
                              ),
                            ],
                          ),
                        );
                      }
                      final v = f as Viaje;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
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
