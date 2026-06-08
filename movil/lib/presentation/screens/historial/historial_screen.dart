import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/ui.dart';
import '../../../data/models/viaje.dart';
import '../../../blocs/historial/historial_bloc.dart';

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
          const NavyHeader(titulo: 'Historial', subtitulo: 'Viajes registrados'),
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
                        onTap: () => context
                            .read<HistorialBloc>()
                            .add(HistorialCargar(filtro: e.key)),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 150),
                          padding: const EdgeInsets.symmetric(
                              horizontal: 16, vertical: 9),
                          decoration: BoxDecoration(
                            color: sel ? pal.brand : pal.card,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                                color: sel ? pal.brand : pal.border),
                          ),
                          child: Text(e.value,
                              style: TextStyle(
                                  color: sel
                                      ? (context.isDark
                                          ? const Color(0xFF0D1320)
                                          : Colors.white)
                                      : pal.text,
                                  fontWeight: FontWeight.w600,
                                  fontSize: 13)),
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
                        Text('No hay viajes en este periodo.',
                            style: TextStyle(color: pal.textSec)),
                      ],
                    ),
                  );
                }
                return RefreshIndicator(
                  onRefresh: () async => context
                      .read<HistorialBloc>()
                      .add(HistorialCargar(filtro: state.filtro)),
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 110),
                    itemCount: state.viajes.length,
                    itemBuilder: (_, i) {
                      final v = state.viajes[i];
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: _Fila(
                          viaje: v,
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

class _Fila extends StatelessWidget {
  final Viaje viaje;
  final VoidCallback? onTap;
  const _Fila({required this.viaje, this.onTap});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final color = viaje.completado
        ? AppColors.success
        : (viaje.enCurso ? AppColors.accent : pal.textMuted);
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(11)),
            alignment: Alignment.center,
            child: Text('#${viaje.numeroViaje}',
                style: TextStyle(color: color, fontWeight: FontWeight.w800)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(viaje.destino ?? 'Destino',
                    style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                        color: pal.text)),
                const SizedBox(height: 2),
                Text(viaje.fecha,
                    style: TextStyle(color: pal.textSec, fontSize: 12)),
                const SizedBox(height: 6),
                Row(children: [
                  _MiniFoto('Llenado', viaje.tieneFotoLlenado),
                  const SizedBox(width: 10),
                  _MiniFoto('Conformidad', viaje.tieneFotoConformidad),
                ]),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(8)),
            child: Text(viaje.estadoLabel,
                style: TextStyle(
                    color: color, fontWeight: FontWeight.w700, fontSize: 11)),
          ),
        ],
      ),
    );
  }
}

class _MiniFoto extends StatelessWidget {
  final String label;
  final bool ok;
  const _MiniFoto(this.label, this.ok);
  @override
  Widget build(BuildContext context) {
    final c = ok ? AppColors.success : context.pal.textMuted;
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Icon(ok ? Icons.check_circle : Icons.radio_button_unchecked,
          size: 14, color: c),
      const SizedBox(width: 3),
      Text(label, style: TextStyle(fontSize: 11, color: c)),
    ]);
  }
}
