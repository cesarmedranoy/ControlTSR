import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/ui.dart';
import '../../../data/models/home_data.dart';
import '../../../data/models/perfil.dart';
import '../../../data/models/viaje.dart';
import '../../../blocs/home/home_bloc.dart';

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
          final enCurso =
              d.recientes.where((v) => v.enCurso).cast<Viaje?>().firstOrNull;
          return Column(
            children: [
              NavyHeader(
                titulo: 'Hola, ${d.nombre.split(' ').first}',
                subtitulo:
                    '${d.rol == 'chofer' ? 'Chofer' : 'Ayudante'} · Bienvenido de nuevo',
                trailing: _Avatar(nombre: d.nombre),
              ),
              Expanded(
                child: RefreshIndicator(
                  onRefresh: () async =>
                      context.read<HomeBloc>().add(const HomeCargar()),
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
                    children: [
                      _UnidadCard(d: d),
                      const SizedBox(height: 14),
                      if (enCurso != null) ...[
                        _BannerEnCurso(
                            viaje: enCurso,
                            onTap: () => onAbrirViaje(enCurso.id)),
                        const SizedBox(height: 14),
                      ],
                      PrimaryButton(
                        texto: enCurso != null
                            ? 'Termina tu viaje en curso primero'
                            : 'Iniciar Nuevo Viaje',
                        icon: enCurso != null
                            ? Icons.lock_outline
                            : Icons.play_arrow,
                        color: AppColors.accent,
                        onTap: enCurso != null ? null : onNuevoViaje,
                      ),
                      const SizedBox(height: 18),
                      Row(
                        children: [
                          _Stat('Completados', '${d.stats.completadosTotal}',
                              Icons.check_circle, AppColors.success),
                          const SizedBox(width: 12),
                          _Stat('Hoy', '${d.stats.totalHoy}', Icons.today,
                              pal.brand),
                          const SizedBox(width: 12),
                          _Stat('Fotos', '${d.stats.fotosTotal}',
                              Icons.photo_camera, AppColors.accent),
                        ],
                      ),
                      const SizedBox(height: 24),
                      Padding(
                        padding: const EdgeInsets.only(left: 4, bottom: 4),
                        child: Text('Viajes recientes',
                            style: TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 17,
                                color: pal.text)),
                      ),
                      const SizedBox(height: 8),
                      if (d.recientes.isEmpty)
                        const _Vacio()
                      else
                        ...d.recientes.map((v) => Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: _TripCard(
                                  viaje: v, onTap: () => onAbrirViaje(v.id)),
                            )),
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
      child: Text(ini.isEmpty ? '??' : ini,
          style: const TextStyle(
              color: Colors.white, fontWeight: FontWeight.w700, fontSize: 15)),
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
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
                color: pal.brand.withValues(alpha: 0.10),
                borderRadius: BorderRadius.circular(12)),
            child: Icon(Icons.local_shipping, color: pal.brand),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('UNIDAD ASIGNADA',
                    style: TextStyle(
                        color: pal.textMuted,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.5)),
                const SizedBox(height: 2),
                Text('${d.placa} · Ítem ${d.item}',
                    style: TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w700,
                        color: pal.text)),
              ],
            ),
          ),
          Row(
            children: [
              Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                      color: op ? AppColors.success : AppColors.warning,
                      shape: BoxShape.circle)),
              const SizedBox(width: 5),
              Text(op ? 'En línea' : 'Mant.',
                  style: TextStyle(
                      color: op ? AppColors.success : AppColors.warning,
                      fontWeight: FontWeight.w700,
                      fontSize: 12)),
            ],
          ),
        ],
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  final String label, valor;
  final IconData icon;
  final Color color;
  const _Stat(this.label, this.valor, this.icon, this.color);
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Expanded(
      child: AppCard(
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 6),
        child: Column(
          children: [
            Icon(icon, color: color, size: 24),
            const SizedBox(height: 8),
            Text(valor,
                style: TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    color: pal.text)),
            Text(label,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 11, color: pal.textSec)),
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
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
                color: AppColors.accent.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(11)),
            child: const Icon(Icons.navigation, color: AppColors.accent),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Viaje #${viaje.numeroViaje} en curso',
                    style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                        color: pal.text)),
                Text('Toca para continuar y capturar las fotos',
                    style: TextStyle(color: pal.textSec, fontSize: 12.5)),
              ],
            ),
          ),
          Icon(Icons.chevron_right, color: pal.textMuted),
        ],
      ),
    );
  }
}

class _TripCard extends StatelessWidget {
  final Viaje viaje;
  final VoidCallback onTap;
  const _TripCard({required this.viaje, required this.onTap});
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
                Text('${viaje.origen ?? ''} · ${viaje.fecha}',
                    style: TextStyle(color: pal.textSec, fontSize: 12)),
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

class _Vacio extends StatelessWidget {
  const _Vacio();
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return AppCard(
      padding: const EdgeInsets.all(28),
      child: Column(
        children: [
          Icon(Icons.inbox, size: 44, color: pal.textMuted),
          const SizedBox(height: 8),
          Text('Aún no hay viajes registrados.',
              style: TextStyle(color: pal.textSec)),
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
            Icon(Icons.cloud_off, size: 52, color: context.pal.textMuted),
            const SizedBox(height: 14),
            Text(mensaje, textAlign: TextAlign.center),
            const SizedBox(height: 18),
            ElevatedButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh),
                label: const Text('Reintentar')),
          ],
        ),
      ),
    );
  }
}
