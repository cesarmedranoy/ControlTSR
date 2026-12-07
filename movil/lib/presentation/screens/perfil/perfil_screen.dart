import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/ui.dart';
import '../../../data/models/perfil.dart';
import '../../../blocs/perfil/perfil_bloc.dart';
import '../../../blocs/perfil/perfil_event.dart';
import '../../../blocs/perfil/perfil_state.dart';
import '../../../blocs/tema/tema_cubit.dart';
import '../../../blocs/auth/auth_bloc.dart';
import '../../../blocs/auth/auth_event.dart';

/// RF-07 — Perfil del usuario. Estilo corporativo navy, claro/oscuro.
class PerfilScreen extends StatelessWidget {
  const PerfilScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Scaffold(
      backgroundColor: pal.bg,
      body: BlocConsumer<PerfilBloc, PerfilState>(
        listenWhen: (a, b) => a.error != b.error && b.error != null,
        listener: (context, state) {
          ScaffoldMessenger.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(SnackBar(
                backgroundColor: AppColors.error, content: Text(state.error!)));
        },
        builder: (context, state) {
          if (state.status != PerfilStatus.listo || state.perfil == null) {
            return const Center(child: CircularProgressIndicator());
          }
          final perfil = state.perfil!;
          return Column(
            children: [
              const NavyHeader(
                titulo: 'Mi perfil',
                subtitulo: 'Transportes y Servicios Rafael S.A.C.',
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 150),
                  children: [
                    _Cabecera(perfil: perfil),
                    const SizedBox(height: 22),
                    const SectionLabel('Estado de la cisterna'),
                    AppCard(
                      child: _ToggleEstado(
                        estado: perfil.estado,
                        cargando: state.actualizandoEstado,
                        onCambiar: (e) => context
                            .read<PerfilBloc>()
                            .add(PerfilCambiarEstado(e)),
                      ),
                    ),
                    const SizedBox(height: 22),
                    const SectionLabel('Apariencia'),
                    const _Apariencia(),
                    const SizedBox(height: 22),
                    const SectionLabel('Permisos de la app'),
                    AppCard(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Column(children: const [
                        _Fila(
                            icon: AppIcons.destino,
                            titulo: 'Ubicación (GPS)',
                            sub: 'Seguimiento en ruta',
                            chevron: true),
                        _Sep(),
                        _Fila(
                            icon: AppIcons.camara,
                            titulo: 'Cámara',
                            sub: 'Fotos de llenado y conformidad',
                            chevron: true),
                        _Sep(),
                        _Fila(
                            icon: AppIcons.avisos,
                            titulo: 'Notificaciones',
                            sub: 'Avisos del personal',
                            chevron: true),
                      ]),
                    ),
                    const SizedBox(height: 22),
                    const SectionLabel('Privacidad'),
                    const _Privacidad(),
                    const SizedBox(height: 22),
                    AppCard(
                      padding: EdgeInsets.zero,
                      child: _Fila(
                        icon: AppIcons.salir,
                        titulo: 'Cerrar sesión',
                        color: AppColors.error,
                        onTap: () => _confirmar(context),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Center(
                      child: Text('ControlTSR v1.0.0',
                          style: TextStyle(color: pal.textMuted, fontSize: 15)),
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  void _confirmar(BuildContext context) {
    final auth = context.read<AuthBloc>();
    showDialog(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Cerrar sesión'),
        content: const Text('¿Seguro que deseas salir de tu sesión?'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogCtx),
              child: const Text('Cancelar')),
          TextButton(
              onPressed: () {
                Navigator.pop(dialogCtx);
                auth.add(const AuthCerrarSesion());
              },
              style: TextButton.styleFrom(foregroundColor: AppColors.error),
              child: const Text('Cerrar sesión')),
        ],
      ),
    );
  }
}

class _Apariencia extends StatelessWidget {
  const _Apariencia();
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return BlocBuilder<TemaCubit, ThemeMode>(
      builder: (context, modo) {
        final oscuro = modo == ThemeMode.dark;
        return AppCard(
          padding: const EdgeInsets.fromLTRB(14, 6, 12, 6),
          child: Row(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                    color: pal.brand.withValues(alpha: 0.10),
                    borderRadius: BorderRadius.circular(9)),
                child: Icon(oscuro ? AppIcons.modoOscuro : AppIcons.modoClaro,
                    color: pal.brand, size: 19),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text('Modo oscuro',
                    style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 18,
                        color: pal.text)),
              ),
              Switch(
                value: oscuro,
                activeThumbColor: Colors.white,
                activeTrackColor: pal.brand,
                onChanged: (v) => context.read<TemaCubit>().alternar(v),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _Cabecera extends StatelessWidget {
  final Perfil perfil;
  const _Cabecera({required this.perfil});
  String get _ini {
    final r = perfil.usuario.nombre
        .split(' ')
        .where((p) => p.isNotEmpty)
        .take(2)
        .map((p) => p[0].toUpperCase())
        .join();
    return r.isEmpty ? '??' : r;
  }

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return AppCard(
      padding: const EdgeInsets.all(18),
      child: Row(
        children: [
          Container(
            width: 62,
            height: 62,
            decoration: BoxDecoration(
                color: pal.brand, borderRadius: BorderRadius.circular(16)),
            alignment: Alignment.center,
            child: Text(_ini,
                style: TextStyle(
                    color: pal.card,
                    fontSize: 25,
                    fontWeight: FontWeight.w700)),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(perfil.usuario.nombre,
                    style: TextStyle(
                        fontSize: 23,
                        fontWeight: FontWeight.w700,
                        color: pal.text)),
                const SizedBox(height: 2),
                Text('${perfil.usuario.rolLabel} · ${perfil.placa}',
                    style: TextStyle(color: pal.textSec, fontSize: 17)),
                const SizedBox(height: 8),
                Row(children: [
                  _Tag('Ítem ${perfil.item}'),
                  if (perfil.capacidadLitros != null) ...[
                    const SizedBox(width: 6),
                    _Tag('${perfil.capacidadLitros} L'),
                  ],
                ]),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Tag extends StatelessWidget {
  final String texto;
  const _Tag(this.texto);
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
          color: pal.brand.withValues(alpha: 0.10),
          borderRadius: BorderRadius.circular(8)),
      child: Text(texto,
          style: TextStyle(
              color: pal.brand, fontWeight: FontWeight.w700, fontSize: 15)),
    );
  }
}

class _ToggleEstado extends StatelessWidget {
  final EstadoCisterna estado;
  final bool cargando;
  final ValueChanged<EstadoCisterna> onCambiar;
  const _ToggleEstado(
      {required this.estado, required this.cargando, required this.onCambiar});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Column(
      children: [
        Row(
          children: EstadoCisterna.values.map((e) {
            final sel = estado == e;
            final c = e == EstadoCisterna.operacion
                ? AppColors.success
                : AppColors.warning;
            return Expanded(
              child: GestureDetector(
                onTap: cargando ? null : () => onCambiar(e),
                child: Container(
                  margin: const EdgeInsets.symmetric(horizontal: 3),
                  padding:
                      const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
                  decoration: BoxDecoration(
                    color: sel ? c : Colors.transparent,
                    borderRadius: BorderRadius.circular(14),
                    border:
                        Border.all(color: sel ? c : pal.border, width: 1.6),
                  ),
                  // Ícono arriba y texto abajo: entra completo con letra grande.
                  child: Column(
                    children: [
                      Icon(
                          e == EstadoCisterna.operacion
                              ? AppIcons.ok
                              : AppIcons.mantenimiento,
                          size: 26,
                          color: sel ? Colors.white : c),
                      const SizedBox(height: 4),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(e.label,
                            maxLines: 1,
                            style: TextStyle(
                                color: sel ? Colors.white : pal.text,
                                fontWeight: FontWeight.w700,
                                fontSize: 16)),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }).toList(),
        ),
        if (cargando)
          const Padding(
            padding: EdgeInsets.only(top: 12),
            child: LinearProgressIndicator(),
          ),
      ],
    );
  }
}

class _Fila extends StatelessWidget {
  final IconData icon;
  final String titulo;
  final String? sub;
  final bool chevron;
  final Color? color;
  final VoidCallback? onTap;
  const _Fila(
      {required this.icon,
      required this.titulo,
      this.sub,
      this.chevron = false,
      this.color,
      this.onTap});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final c = color ?? pal.brand;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                  color: c.withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(9)),
              child: Icon(icon, color: c, size: 19),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(titulo,
                      style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 18,
                          color: color ?? pal.text)),
                  if (sub != null)
                    Text(sub!,
                        style: TextStyle(color: pal.textSec, fontSize: 15.5)),
                ],
              ),
            ),
            if (chevron)
              Icon(AppIcons.siguiente, color: pal.textMuted, size: 20),
          ],
        ),
      ),
    );
  }
}

class _Sep extends StatelessWidget {
  const _Sep();
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(left: 60),
        child: Divider(height: 1, color: context.pal.border),
      );
}

class _Privacidad extends StatefulWidget {
  const _Privacidad();
  @override
  State<_Privacidad> createState() => _PrivacidadState();
}

class _PrivacidadState extends State<_Privacidad> {
  bool _ubicacion = true;
  bool _notif = true;
  @override
  Widget build(BuildContext context) {
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(children: [
        _sw('Compartir ubicación en ruta', _ubicacion,
            (v) => setState(() => _ubicacion = v)),
        const _Sep(),
        _sw('Recibir notificaciones', _notif,
            (v) => setState(() => _notif = v)),
      ]),
    );
  }

  Widget _sw(String t, bool v, ValueChanged<bool> onCh) {
    final pal = context.pal;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 12, 4),
      child: Row(children: [
        Expanded(
            child: Text(t,
                style: TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 18,
                    color: pal.text))),
        Switch(
            value: v,
            activeThumbColor: Colors.white,
            activeTrackColor: pal.brand,
            onChanged: onCh),
      ]),
    );
  }
}
