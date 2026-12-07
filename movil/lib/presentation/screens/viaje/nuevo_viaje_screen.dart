import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/ui.dart';
import '../../../blocs/nuevo_viaje/nuevo_viaje_bloc.dart';

/// RF-03 — Registro de nuevo viaje. Estilo navy, claro/oscuro.
class NuevoViajeScreen extends StatefulWidget {
  final void Function(int viajeId) onRegistrado;
  const NuevoViajeScreen({super.key, required this.onRegistrado});

  @override
  State<NuevoViajeScreen> createState() => _NuevoViajeScreenState();
}

class _NuevoViajeScreenState extends State<NuevoViajeScreen> {
  bool _destinoAbierto = false;
  String _busqueda = '';

  /// HU-05: la hora se llena sola; el ayudante puede corregirla (no a futuro).
  TimeOfDay? _horaEditada;

  Future<void> _elegirHora() async {
    final ahora = TimeOfDay.now();
    final elegida = await showTimePicker(
      context: context,
      initialTime: _horaEditada ?? ahora,
      helpText: 'Hora de inicio del viaje',
    );
    if (elegida == null || !mounted) return;
    final minutos = elegida.hour * 60 + elegida.minute;
    if (minutos > ahora.hour * 60 + ahora.minute) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(const SnackBar(
            backgroundColor: AppColors.error,
            content: Text('La hora de inicio no puede ser posterior a la actual.')));
      return;
    }
    setState(() => _horaEditada = elegida);
  }

  DateTime? _inicioSeleccionado() {
    final h = _horaEditada;
    if (h == null) return null;
    final hoy = DateTime.now();
    return DateTime(hoy.year, hoy.month, hoy.day, h.hour, h.minute);
  }

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final hora =
        (_horaEditada ?? TimeOfDay.fromDateTime(DateTime.now())).format(context);

    return Scaffold(
      backgroundColor: pal.bg,
      body: BlocConsumer<NuevoViajeBloc, NuevoViajeState>(
        listenWhen: (a, b) =>
            a.status != b.status || (a.error != b.error && b.error != null),
        listener: (context, state) {
          if (state.status == NuevoViajeStatus.registrado &&
              state.viajeIdCreado != null) {
            ScaffoldMessenger.of(context)
              ..hideCurrentSnackBar()
              ..showSnackBar(SnackBar(
                  backgroundColor: AppColors.success,
                  content: Text('Viaje #${state.numeroViajeCreado} iniciado.')));
            widget.onRegistrado(state.viajeIdCreado!);
          } else if (state.error != null) {
            ScaffoldMessenger.of(context)
              ..hideCurrentSnackBar()
              ..showSnackBar(SnackBar(
                  backgroundColor: AppColors.error, content: Text(state.error!)));
          }
        },
        builder: (context, state) {
          if (state.status == NuevoViajeStatus.cargando) {
            return const Center(child: CircularProgressIndicator());
          }
          final registrando = state.status == NuevoViajeStatus.registrando;
          final sel = state.destinos
              .where((d) => d.id == state.destinoSeleccionado)
              .toList();
          final nombreSel = sel.isNotEmpty ? sel.first.nombre : null;
          final filtrados = state.destinos
              .where((d) =>
                  d.nombre.toLowerCase().contains(_busqueda.toLowerCase()))
              .toList();

          return Column(
            children: [
              const NavyHeader(
                titulo: 'Nuevo Viaje',
                subtitulo: 'Completa los datos para iniciar el registro',
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 170),
                  children: [
                    _Campo(
                        titulo: 'Número de viaje',
                        valor: '${state.numeroViaje}',
                        icon: AppIcons.numero,
                        color: AppColors.primary,
                        ayuda: 'Se pone solo · empieza en 1 cada día'),
                    const SizedBox(height: 12),
                    _Campo(
                        titulo: 'Fecha',
                        valor: _fmtFecha(state.fecha),
                        icon: AppIcons.calendario,
                        color: AppColors.primary,
                        ayuda: 'Hoy'),
                    const SizedBox(height: 12),
                    _Campo(
                        titulo: 'Hora de inicio',
                        valor: hora,
                        icon: AppIcons.hora,
                        color: AppColors.accent,
                        ayuda: _horaEditada == null
                            ? 'Si no es correcta, tócala para cambiarla'
                            : 'Hora corregida a mano',
                        onTap: registrando ? null : _elegirHora),
                    const SizedBox(height: 12),
                    _Campo(
                        titulo: 'Origen del agua',
                        valor: state.origen,
                        icon: AppIcons.agua,
                        color: AppColors.agua,
                        ayuda: 'Asignado según tu ítem'),
                    const SizedBox(height: 12),
                    AppCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const CardTitulo(
                            icon: AppIcons.destino,
                            color: AppColors.error,
                            titulo: 'Destino',
                            ayuda: '¿A dónde llevas el agua?',
                          ),
                          const SizedBox(height: 12),
                          _SelectorDestino(
                            abierto: _destinoAbierto,
                            seleccionado: nombreSel,
                            destinos: filtrados,
                            onToggle: () => setState(() {
                              _destinoAbierto = !_destinoAbierto;
                              _busqueda = '';
                            }),
                            onBuscar: (q) => setState(() => _busqueda = q),
                            onElegir: (id) {
                              context
                                  .read<NuevoViajeBloc>()
                                  .add(NuevoViajeSeleccionarDestino(id));
                              setState(() => _destinoAbierto = false);
                            },
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                            color: AppColors.primary.withValues(alpha: 0.25)),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Icon(AppIcons.info,
                              size: 24, color: AppColors.primary),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Podrás agregar fotos una vez iniciado el viaje. '
                              'Se requieren 2 fotos obligatorias para finalizar.',
                              style:
                                  TextStyle(color: pal.textSec, fontSize: 16),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    PrimaryButton(
                      texto: registrando
                          ? 'Iniciando...'
                          : state.destinoSeleccionado == null
                              ? 'Primero elige el destino'
                              : 'Iniciar viaje',
                      icon: AppIcons.iniciar,
                      color: AppColors.accent,
                      cargando: registrando,
                      onTap: state.destinoSeleccionado == null
                          ? null
                          : () => context
                              .read<NuevoViajeBloc>()
                              .add(NuevoViajeRegistrar(
                                  origen: state.origen,
                                  inicio: _inicioSeleccionado())),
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

  String _fmtFecha(String iso) {
    if (iso.length < 10) return iso;
    final p = iso.split('-');
    return '${p[2]}/${p[1]}/${p[0]}';
  }
}

/// Un dato del viaje: título con ícono de color y el valor en grande.
/// Si tiene [onTap] se muestra el lápiz para indicar que se puede cambiar.
class _Campo extends StatelessWidget {
  final String titulo;
  final String valor;
  final String? ayuda;
  final IconData icon;
  final Color color;
  final VoidCallback? onTap;
  const _Campo(
      {required this.titulo,
      required this.valor,
      required this.icon,
      required this.color,
      this.ayuda,
      this.onTap});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return AppCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CardTitulo(icon: icon, color: color, titulo: titulo, ayuda: ayuda),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
            decoration: BoxDecoration(
                color: pal.field,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                    color: onTap != null
                        ? color.withValues(alpha: 0.5)
                        : pal.border,
                    width: onTap != null ? 1.5 : 1)),
            child: Row(
              children: [
                Expanded(
                  child: Text(valor.isEmpty ? '—' : valor,
                      style: TextStyle(
                          fontSize: 21,
                          fontWeight: FontWeight.w700,
                          color: pal.text)),
                ),
                if (onTap != null) ...[
                  Icon(AppIcons.editar, color: color, size: 22),
                  const SizedBox(width: 4),
                  Text('Cambiar',
                      style: TextStyle(
                          color: color,
                          fontWeight: FontWeight.w800,
                          fontSize: 16)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SelectorDestino extends StatelessWidget {
  final bool abierto;
  final String? seleccionado;
  final List<dynamic> destinos;
  final VoidCallback onToggle;
  final ValueChanged<String> onBuscar;
  final ValueChanged<int> onElegir;
  const _SelectorDestino({
    required this.abierto,
    required this.seleccionado,
    required this.destinos,
    required this.onToggle,
    required this.onBuscar,
    required this.onElegir,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Column(children: [
      GestureDetector(
        onTap: onToggle,
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
          decoration: BoxDecoration(
              color: pal.field,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                  color: abierto || seleccionado == null
                      ? AppColors.error.withValues(alpha: 0.55)
                      : pal.border,
                  width: 1.5)),
          child: Row(children: [
            Expanded(
                child: Text(seleccionado ?? 'Toca aquí para elegir',
                    style: TextStyle(
                        fontSize: 20,
                        color: seleccionado == null ? pal.textMuted : pal.text,
                        fontWeight: FontWeight.w600))),
            Icon(abierto ? AppIcons.arriba : AppIcons.abajo,
                color: pal.textSec),
          ]),
        ),
      ),
      if (abierto) ...[
        const SizedBox(height: 8),
        TextField(
          autofocus: true,
          onChanged: onBuscar,
          style: TextStyle(color: pal.text),
          decoration: InputDecoration(
            prefixIcon: Icon(AppIcons.buscar, size: 20, color: pal.textSec),
            hintText: 'Buscar destino...',
            isDense: true,
            filled: true,
            fillColor: pal.field,
            border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: pal.border)),
            enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: pal.border)),
          ),
        ),
        const SizedBox(height: 6),
        ConstrainedBox(
          constraints: const BoxConstraints(maxHeight: 220),
          child: ListView(
            shrinkWrap: true,
            children: destinos
                .map((d) => ListTile(
                      dense: true,
                      title: Text(d.nombre,
                          style: TextStyle(
                              fontWeight: FontWeight.w600, color: pal.text)),
                      subtitle: d.distrito != null
                          ? Text(d.distrito,
                              style: TextStyle(color: pal.textSec))
                          : null,
                      onTap: () => onElegir(d.id as int),
                    ))
                .toList(),
          ),
        ),
      ],
    ]);
  }
}
