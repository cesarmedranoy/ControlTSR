import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/ui.dart';
import '../../core/utils/formato.dart';
import '../../data/models/viaje.dart';

/// Tarjeta de un viaje para Inicio e Historial.
class TarjetaViaje extends StatelessWidget {
  final Viaje viaje;
  final VoidCallback? onTap;
  final bool mostrarFotos;
  const TarjetaViaje({
    super.key,
    required this.viaje,
    this.onTap,
    this.mostrarFotos = false,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final color = viaje.completado
        ? AppColors.success
        : (viaje.enCurso ? AppColors.accent : pal.textMuted);
    final inicio = aLima(viaje.inicioAt);
    final cuando = [
      fechaAmigable(viaje.fecha),
      if (inicio != null) horaCorta(inicio),
    ].join(' · ');

    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(12),
            ),
            alignment: Alignment.center,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'VIAJE',
                  style: TextStyle(
                    color: color,
                    fontSize: 8,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                  ),
                ),
                Text(
                  '#${viaje.numeroViaje}',
                  style: TextStyle(
                    color: color,
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    height: 1.1,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        viaje.destino ?? 'Destino',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 15,
                          color: pal.text,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    _Estado(texto: viaje.estadoLabel, color: color),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Icon(Icons.schedule, size: 13, color: pal.textMuted),
                    const SizedBox(width: 4),
                    Text(
                      cuando,
                      style: TextStyle(color: pal.textSec, fontSize: 12.5),
                    ),
                  ],
                ),
                if (viaje.origen != null && viaje.origen!.isNotEmpty) ...[
                  const SizedBox(height: 3),
                  Row(
                    children: [
                      Icon(
                        Icons.water_drop_outlined,
                        size: 13,
                        color: pal.textMuted,
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          'Desde ${viaje.origen}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(color: pal.textMuted, fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                ],
                if (mostrarFotos) ...[
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      _Foto('Llenado', viaje.tieneFotoLlenado),
                      const SizedBox(width: 6),
                      _Foto('Conformidad', viaje.tieneFotoConformidad),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Estado extends StatelessWidget {
  final String texto;
  final Color color;
  const _Estado({required this.texto, required this.color});
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 5),
          Text(
            texto,
            style: TextStyle(
              color: color,
              fontWeight: FontWeight.w700,
              fontSize: 11,
            ),
          ),
        ],
      ),
    );
  }
}

class _Foto extends StatelessWidget {
  final String label;
  final bool ok;
  const _Foto(this.label, this.ok);
  @override
  Widget build(BuildContext context) {
    final c = ok ? AppColors.success : context.pal.textMuted;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      decoration: BoxDecoration(
        border: Border.all(color: c.withValues(alpha: 0.35)),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            ok ? Icons.photo_camera : Icons.no_photography_outlined,
            size: 12,
            color: c,
          ),
          const SizedBox(width: 4),
          Text(
            label,
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w600,
              color: c,
            ),
          ),
        ],
      ),
    );
  }
}
