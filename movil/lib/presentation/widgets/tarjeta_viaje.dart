import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/ui.dart';
import '../../core/utils/formato.dart';
import '../../data/models/viaje.dart';

/// Tarjeta de un viaje para Inicio e Historial.
///
/// Arriba: ícono del estado, número y destino en grande. Debajo: etiqueta del
/// estado y los datos (hora, origen, fotos), cada uno con su ícono. Una franja
/// de color a la izquierda permite reconocer el estado sin leer.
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
    final (color, icono) = viaje.completado
        ? (AppColors.success, AppIcons.ok)
        : viaje.enCurso
        ? (AppColors.accent, AppIcons.camion)
        : (AppColors.error, AppIcons.cancelar);
    final inicio = aLima(viaje.inicioAt);
    final cuando = [
      fechaAmigable(viaje.fecha),
      if (inicio != null) horaCorta(inicio),
    ].join(' · ');
    final r = BorderRadius.circular(20);

    return Material(
      color: Colors.transparent,
      borderRadius: r,
      child: Ink(
        decoration: BoxDecoration(
          color: pal.card,
          borderRadius: r,
          border: Border.all(color: bordeTarjeta(context)),
          boxShadow: context.isDark ? null : sombraTarjeta,
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: r,
          child: ClipRRect(
            borderRadius: r,
            child: Container(
              decoration: BoxDecoration(
                border: Border(left: BorderSide(color: color, width: 6)),
              ),
              padding: const EdgeInsets.fromLTRB(14, 14, 12, 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      IconoTile(icono, color: color, size: 50),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Viaje N.° ${viaje.numeroViaje}',
                              style: TextStyle(
                                color: pal.textSec,
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              viaje.destino ?? 'Sin destino',
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 19,
                                height: 1.2,
                                color: pal.text,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (onTap != null)
                        Icon(AppIcons.siguiente, size: 24, color: pal.textMuted),
                    ],
                  ),
                  const SizedBox(height: 12),
                  EtiquetaEstado(
                    texto: viaje.estadoLabel,
                    color: color,
                    icon: icono,
                  ),
                  const SizedBox(height: 12),
                  Divider(height: 1, color: pal.border),
                  const SizedBox(height: 12),
                  _Dato(icon: AppIcons.hora, color: AppColors.primary, texto: cuando),
                  if (viaje.origen != null && viaje.origen!.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    _Dato(
                      icon: AppIcons.agua,
                      color: AppColors.agua,
                      texto: viaje.origen!,
                    ),
                  ],
                  if (mostrarFotos) ...[
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        _Foto('llenado', viaje.tieneFotoLlenado),
                        _Foto('conformidad', viaje.tieneFotoConformidad),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Dato extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String texto;
  const _Dato({required this.icon, required this.color, required this.texto});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Row(
      children: [
        Icon(icon, size: 21, color: color),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            texto,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: pal.text,
              fontSize: 16.5,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}

/// Indicador de foto: verde si está, gris si falta.
class _Foto extends StatelessWidget {
  final String label;
  final bool ok;
  const _Foto(this.label, this.ok);
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final c = ok ? AppColors.success : pal.textMuted;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: ok
            ? AppColors.success.withValues(alpha: context.isDark ? 0.18 : 0.08)
            : pal.field,
        border: Border.all(
          color: ok ? AppColors.success.withValues(alpha: 0.4) : pal.border,
        ),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(ok ? AppIcons.camara : AppIcons.sinFoto, size: 18, color: c),
          const SizedBox(width: 6),
          Text(
            ok ? 'Foto de $label' : 'Falta foto de $label',
            style: TextStyle(
              fontSize: 14.5,
              fontWeight: FontWeight.w700,
              color: ok
                  ? (context.isDark
                        ? AppColors.success
                        : Color.lerp(AppColors.success, Colors.black, 0.3))
                  : pal.textSec,
            ),
          ),
        ],
      ),
    );
  }
}
