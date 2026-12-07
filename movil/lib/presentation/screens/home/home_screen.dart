import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/ui.dart';
import '../../../core/utils/formato.dart';
import '../../../data/models/home_data.dart';
import '../../../data/models/perfil.dart';
import '../../../data/models/viaje.dart';
import '../../../blocs/home/home_bloc.dart';
import '../../widgets/tarjeta_viaje.dart';

/// Mismo tope que `LIMITE_DIARIO` en `panel_web/lib/viajes.ts`.
const _limiteViajesDiario = 10;

/// RF-02 — Pantalla principal. Estilo corporativo navy, claro/oscuro.
class HomeScreen extends StatelessWidget {
  final VoidCallback onNuevoViaje;
  final void Function(int viajeId) onAbrirViaje;
  const HomeScreen({
    super.key,
    required this.onNuevoViaje,
    required this.onAbrirViaje,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Scaffold(
      backgroundColor: pal.bg,
      body: BlocBuilder<HomeBloc, HomeState>(
        builder: (context, state) {
          if (state.status == HomeStatus.cargando ||
              state.status == HomeStatus.inicial) {
            return const Center(child: CircularProgressIndicator());
          }
          if (state.status == HomeStatus.error && state.data == null) {
            return _Error(
              mensaje: state.error ?? 'Error',
              onRetry: () => context.read<HomeBloc>().add(const HomeCargar()),
            );
          }
          final d = state.data!;
          final enCurso = d.recientes
              .where((v) => v.enCurso)
              .cast<Viaje?>()
              .firstOrNull;
          final ahora = ahoraLima();
          return Column(
            children: [
              NavyHeader(
                titulo: '${saludo(ahora)}, ${d.nombre.split(' ').first}',
                subtitulo:
                    '${d.rol == 'chofer' ? 'Chofer' : 'Ayudante'} · ${fechaLarga(ahora)}',
                trailing: _Avatar(nombre: d.nombre),
              ),
              Expanded(
                child: RefreshIndicator(
                  onRefresh: () async =>
                      context.read<HomeBloc>().add(const HomeCargar()),
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 150),
                    children: [
                      _UnidadCard(d: d),
                      const SizedBox(height: 14),
                      if (enCurso != null) ...[
                        _BannerEnCurso(
                          viaje: enCurso,
                          onTap: () => onAbrirViaje(enCurso.id),
                        ),
                        const SizedBox(height: 14),
                      ],
                      PrimaryButton(
                        texto: enCurso != null
                            ? 'Termina tu viaje en curso primero'
                            : 'Iniciar Nuevo Viaje',
                        icon: enCurso != null
                            ? AppIcons.candado
                            : AppIcons.iniciar,
                        color: AppColors.accent,
                        onTap: enCurso != null ? null : onNuevoViaje,
                      ),
                      const SizedBox(height: 16),
                      _ResumenDia(stats: d.stats),
                      const SizedBox(height: 22),
                      const SectionLabel('Viajes recientes'),
                      if (d.recientes.isEmpty)
                        const _Vacio()
                      else
                        ...d.recientes.map(
                          (v) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: TarjetaViaje(
                              viaje: v,
                              onTap: () => onAbrirViaje(v.id),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _Avatar extends StatelessWidget {
  final String nombre;
  const _Avatar({required this.nombre});
  @override
  Widget build(BuildContext context) {
    final ini = nombre
        .split(' ')
        .where((p) => p.isNotEmpty)
        .take(2)
        .map((p) => p[0].toUpperCase())
        .join();
    return Container(
      width: 46,
      height: 46,
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.white.withValues(alpha: 0.25)),
      ),
      alignment: Alignment.center,
      child: Text(
        ini.isEmpty ? '??' : ini,
        style: const TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.w700,
          fontSize: 18,
        ),
      ),
    );
  }
}

class _UnidadCard extends StatelessWidget {
  final HomeData d;
  const _UnidadCard({required this.d});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final op = d.estado == EstadoCisterna.operacion;
    return AppCard(
      child: Row(
        children: [
          const IconoTile(AppIcons.camion, color: AppColors.primary, size: 56),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Tu cisterna',
                  style: TextStyle(
                    color: pal.textSec,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                Text(
                  '${d.placa} · Ítem ${d.item}',
                  style: TextStyle(
                    fontSize: 21,
                    fontWeight: FontWeight.w800,
                    color: pal.text,
                  ),
                ),
                const SizedBox(height: 6),
                EtiquetaEstado(
                  texto: op ? 'Operativa' : 'En mantenimiento',
                  color: op ? AppColors.success : AppColors.warning,
                  icon: op ? AppIcons.ok : AppIcons.mantenimiento,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Avance del día frente al límite de viajes y los totales de la unidad.
class _ResumenDia extends StatelessWidget {
  final StatsDia stats;
  const _ResumenDia({required this.stats});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final hoy = stats.totalHoy;
    final lleno = hoy >= _limiteViajesDiario;
    final color = lleno ? AppColors.warning : AppColors.primary;
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CardTitulo(
            icon: AppIcons.hoy,
            color: AppColors.primary,
            titulo: 'Tu día',
            ayuda: '$hoy de $_limiteViajesDiario viajes realizados hoy',
          ),
          const SizedBox(height: 14),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: (hoy / _limiteViajesDiario).clamp(0, 1).toDouble(),
              minHeight: 12,
              color: color,
              backgroundColor: pal.field,
            ),
          ),
          if (lleno) ...[
            const SizedBox(height: 8),
            const Text(
              'Llegaste al límite de viajes de hoy.',
              style: TextStyle(
                color: AppColors.warning,
                fontSize: 16,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
          const SizedBox(height: 16),
          Row(
            children: [
              _MiniStat('${stats.totalHoy}', 'Hoy', AppIcons.camion,
                  AppColors.primary),
              _MiniStat('${stats.completadosTotal}', 'Completados',
                  AppIcons.ok, AppColors.success),
              _MiniStat('${stats.fotosTotal}', 'Fotos', AppIcons.camara,
                  AppColors.accent),
            ],
          ),
        ],
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  final String valor, label;
  final IconData icon;
  final Color color;
  const _MiniStat(this.valor, this.label, this.icon, this.color);
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    // Vertical: ícono de color, número grande y etiqueta completa.
    return Expanded(
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 4),
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 4),
        decoration: BoxDecoration(
          color: pal.field,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: pal.border),
        ),
        child: Column(
          children: [
            IconoTile(icon, color: color, size: 40),
            const SizedBox(height: 8),
            Text(
              valor,
              style: TextStyle(
                fontSize: 27,
                fontWeight: FontWeight.w800,
                color: pal.text,
                height: 1.1,
              ),
            ),
            const SizedBox(height: 2),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                label,
                maxLines: 1,
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: pal.textSec,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _BannerEnCurso extends StatelessWidget {
  final Viaje viaje;
  final VoidCallback onTap;
  const _BannerEnCurso({required this.viaje, required this.onTap});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return AppCard(
      onTap: onTap,
      acento: AppColors.accent,
      child: Row(
        children: [
          const IconoTile(AppIcons.navegar, color: AppColors.accent, size: 52),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Viaje #${viaje.numeroViaje} en curso',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 18,
                    color: pal.text,
                  ),
                ),
                Text(
                  'Toca para continuar y capturar las fotos',
                  style: TextStyle(color: pal.textSec, fontSize: 15.5),
                ),
              ],
            ),
          ),
          Icon(AppIcons.siguiente, color: pal.textMuted),
        ],
      ),
    );
  }
}

class _Vacio extends StatelessWidget {
  const _Vacio();
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return AppCard(
      padding: const EdgeInsets.all(28),
      child: Column(
        children: [
          const IconoTile(AppIcons.vacio, color: AppColors.primary, size: 72),
          const SizedBox(height: 12),
          Text(
            'Aún no hay viajes registrados.',
            textAlign: TextAlign.center,
            style: TextStyle(color: pal.textSec, fontSize: 17),
          ),
        ],
      ),
    );
  }
}

class _Error extends StatelessWidget {
  final String mensaje;
  final VoidCallback onRetry;
  const _Error({required this.mensaje, required this.onRetry});
  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(AppIcons.sinConexion, size: 52, color: context.pal.textMuted),
            const SizedBox(height: 14),
            Text(mensaje, textAlign: TextAlign.center),
            const SizedBox(height: 18),
            ElevatedButton.icon(
              onPressed: onRetry,
              icon: const Icon(AppIcons.recargar),
              label: const Text('Reintentar'),
            ),
          ],
        ),
      ),
    );
  }
}
