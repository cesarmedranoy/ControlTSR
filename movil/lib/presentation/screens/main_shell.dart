import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/ui.dart';
import '../../core/services/connectivity_service.dart';
import '../../data/models/sesion.dart';
import '../../data/models/viaje.dart';
import '../../data/repositories/home_repository.dart';
import '../../data/repositories/viaje_repository.dart';
import '../../data/repositories/perfil_repository.dart';
import '../../blocs/home/home_bloc.dart';
import '../../blocs/nuevo_viaje/nuevo_viaje_bloc.dart';
import '../../blocs/historial/historial_bloc.dart';
import '../../blocs/perfil/perfil_bloc.dart';
import '../../blocs/perfil/perfil_event.dart';
import '../../blocs/conectividad/conectividad_cubit.dart';
import 'home/home_screen.dart';
import 'viaje/nuevo_viaje_screen.dart';
import 'viaje/en_ruta_screen.dart';
import 'historial/historial_screen.dart';
import 'perfil/perfil_screen.dart';

/// Área autenticada con navegación principal (Home, Nuevo viaje, Historial,
/// Perfil). Provee los BLoCs sembrados con la sesión activa (RF-02..RF-07).
class MainShell extends StatelessWidget {
  final Sesion sesion;
  const MainShell({super.key, required this.sesion});

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider(
          create: (_) => HomeBloc(repo: HomeRepository(), token: sesion.token)
            ..add(const HomeCargar()),
        ),
        BlocProvider(
          create: (_) =>
              NuevoViajeBloc(repo: ViajeRepository(), token: sesion.token)
                ..add(const NuevoViajeCargarDestinos()),
        ),
        BlocProvider(
          create: (_) =>
              HistorialBloc(repo: ViajeRepository(), token: sesion.token)
                ..add(const HistorialCargar()),
        ),
        BlocProvider(
          create: (_) => PerfilBloc(repo: PerfilRepository())
            ..add(PerfilCargar(placa: sesion.placa, rol: sesion.rol)),
        ),
        BlocProvider(
          create: (_) => ConectividadCubit(
            conectividad: ConnectivityService(),
            repo: ViajeRepository(),
            token: sesion.token,
          ),
        ),
      ],
      child: _ShellView(sesion: sesion),
    );
  }
}

class _ShellView extends StatefulWidget {
  final Sesion sesion;
  const _ShellView({required this.sesion});
  @override
  State<_ShellView> createState() => _ShellViewState();
}

class _ShellViewState extends State<_ShellView> {
  int _index = 0;

  void _irA(int i) {
    // Si ya hay un viaje en curso, no se deja crear otro: se redirige a
    // continuar el viaje activo en vez de abrir el formulario de "Nuevo".
    if (i == 1) {
      final data = context.read<HomeBloc>().state.data;
      final enCurso =
          data?.recientes.where((v) => v.enCurso).cast<Viaje?>().firstOrNull;
      if (enCurso != null) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(SnackBar(
            backgroundColor: AppColors.warning,
            content: Text(
                'Ya tienes el viaje #${enCurso.numeroViaje} en curso. '
                'Finalízalo antes de iniciar otro.'),
          ));
        _abrirViaje(enCurso.id);
        return;
      }
    }
    setState(() => _index = i);
    if (i == 0) context.read<HomeBloc>().add(const HomeCargar());
    if (i == 2) {
      final f = context.read<HistorialBloc>().state.filtro;
      context.read<HistorialBloc>().add(HistorialCargar(filtro: f));
    }
  }

  Future<void> _onViajeRegistrado(int viajeId) async {
    setState(() => _index = 0);
    await _abrirViaje(viajeId);
  }

  /// Abre la pantalla en ruta de un viaje (nuevo o uno en curso que se reanuda).
  Future<void> _abrirViaje(int viajeId) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) =>
            EnRutaScreen(viajeId: viajeId, token: widget.sesion.token),
      ),
    );
    // Al volver, refrescar stats, historial y la cola de sincronización (RF-05).
    if (!mounted) return;
    context.read<HomeBloc>().add(const HomeCargar());
    context.read<HistorialBloc>().add(const HistorialCargar());
    context.read<ConectividadCubit>().refrescarPendientes();
    context.read<ConectividadCubit>().sincronizarAhora();
  }

  @override
  Widget build(BuildContext context) {
    final pantallas = [
      HomeScreen(onNuevoViaje: () => _irA(1), onAbrirViaje: _abrirViaje),
      NuevoViajeScreen(onRegistrado: _onViajeRegistrado),
      HistorialScreen(onAbrirViaje: _abrirViaje),
      const PerfilScreen(),
    ];

    return Scaffold(
      backgroundColor: AppColors.background,
      extendBody: true,
      body: Column(
        children: [
          const _IndicadorConexion(),
          Expanded(child: IndexedStack(index: _index, children: pantallas)),
        ],
      ),
      bottomNavigationBar: FloatingNavBar(
        index: _index,
        onTap: _irA,
        items: const [
          NavItem(icon: Icons.home_outlined, activeIcon: Icons.home, label: 'Inicio'),
          NavItem(
              icon: Icons.add_road_outlined,
              activeIcon: Icons.add_road,
              label: 'Nuevo'),
          NavItem(
              icon: Icons.history_outlined,
              activeIcon: Icons.history,
              label: 'Historial'),
          NavItem(
              icon: Icons.person_outline,
              activeIcon: Icons.person,
              label: 'Perfil'),
        ],
      ),
    );
  }
}

/// Barra superior que avisa el estado de conexión y la sincronización (RF-05).
class _IndicadorConexion extends StatelessWidget {
  const _IndicadorConexion();

  Future<void> _confirmarVaciar(BuildContext context) async {
    final cubit = context.read<ConectividadCubit>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Vaciar pendientes'),
        content: const Text(
            'Se descartarán las operaciones que quedaron sin sincronizar '
            '(suelen ser datos de prueba antiguos). ¿Continuar?'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancelar')),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.error),
            child: const Text('Vaciar'),
          ),
        ],
      ),
    );
    if (ok == true) await cubit.limpiarPendientes();
  }
  @override
  Widget build(BuildContext context) {
    return BlocBuilder<ConectividadCubit, ConectividadState>(
      builder: (context, s) {
        if (s.online && s.pendientes == 0 && !s.sincronizando) {
          return const SizedBox.shrink();
        }
        final offline = !s.online;
        final color = offline ? AppColors.error : AppColors.warning;
        final texto = offline
            ? 'Sin conexión · ${s.pendientes} pendiente(s) por sincronizar'
            : (s.sincronizando
                ? 'Sincronizando ${s.pendientes} operación(es)...'
                : '${s.pendientes} pendiente(s) · toca para reintentar');
        // Si hay internet y quedaron pendientes que no se sincronizan, se
        // ofrece vaciarlas (RF-05): suelen ser operaciones de prueba inválidas.
        final puedeVaciar = !offline && !s.sincronizando && s.pendientes > 0;
        return Material(
          color: color,
          child: InkWell(
            onTap: s.sincronizando
                ? null
                : () =>
                    context.read<ConectividadCubit>().sincronizarAhora(),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 12),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(offline ? Icons.cloud_off : Icons.sync,
                      color: Colors.white, size: 16),
                  const SizedBox(width: 8),
                  Flexible(
                    child: Text(texto,
                        style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w600,
                            fontSize: 12)),
                  ),
                  if (puedeVaciar) ...[
                    const SizedBox(width: 10),
                    GestureDetector(
                      onTap: () => _confirmarVaciar(context),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.22),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Text('Vaciar',
                            style: TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w700,
                                fontSize: 11)),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
