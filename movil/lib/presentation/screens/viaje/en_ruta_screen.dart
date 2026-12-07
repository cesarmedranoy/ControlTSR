import 'dart:async';
import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/services/location_tracker.dart';
import '../../../data/models/viaje.dart';
import '../../../data/repositories/viaje_repository.dart';
import '../../../blocs/en_ruta/en_ruta_bloc.dart';

/// RF-04 — Pantalla en ruta: mapa GPS en tiempo real, captura obligatoria de
/// foto de llenado y opcional de conformidad, y finalización del viaje.
class EnRutaScreen extends StatelessWidget {
  final int viajeId;
  final String token;
  const EnRutaScreen({super.key, required this.viajeId, required this.token});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => EnRutaBloc(
        repo: ViajeRepository(),
        token: token,
        viajeId: viajeId,
      )..add(const EnRutaCargar()),
      child: _EnRutaView(viajeId: viajeId, token: token),
    );
  }
}

class _EnRutaView extends StatefulWidget {
  final int viajeId;
  final String token;
  const _EnRutaView({required this.viajeId, required this.token});
  @override
  State<_EnRutaView> createState() => _EnRutaViewState();
}

class _EnRutaViewState extends State<_EnRutaView> {
  final _mapCtrl = MapController();
  StreamSubscription<Position>? _posSub;

  @override
  void initState() {
    super.initState();
    _iniciarRastreo();
  }

  @override
  void dispose() {
    // Solo dejamos de escuchar: el rastreo GPS sigue vivo en segundo plano
    // (LocationTracker), así la ubicación no se pierde al salir del viaje.
    _posSub?.cancel();
    super.dispose();
  }

  Future<void> _iniciarRastreo() async {
    final bloc = context.read<EnRutaBloc>();
    final tracker = LocationTracker.instance;

    // Pinta al instante lo que ya venía rastreándose en segundo plano.
    if (tracker.ruta.isNotEmpty || tracker.ultima != null) {
      final ruta = tracker.ruta.map((c) => (lat: c.lat, lng: c.lng)).toList();
      final ult = tracker.ultima;
      bloc.add(EnRutaSembrar(
        ruta,
        ult != null ? (lat: ult.latitude, lng: ult.longitude) : null,
      ));
    }

    // Inicia (o continúa) el rastreo persistente de este viaje.
    await tracker.iniciar(viajeId: widget.viajeId, token: widget.token);

    // Actualiza el mapa con cada nueva posición mientras la pantalla esté viva.
    _posSub = tracker.posiciones.listen((pos) {
      if (!mounted) return;
      context.read<EnRutaBloc>().add(EnRutaGps(pos.latitude, pos.longitude));
      try {
        _mapCtrl.move(LatLng(pos.latitude, pos.longitude), _mapCtrl.camera.zoom);
      } catch (_) {
        // el mapa aún no está montado; el initialCenter ya usa la posición
      }
    });
  }

  Future<void> _capturar(BuildContext context, String tipo) async {
    final picker = ImagePicker();
    final foto = await picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 55, // compresión nativa (web se comprime en el bloc)
      maxWidth: 1280,
    );
    if (foto == null || !context.mounted) return;
    final bytes = await foto.readAsBytes();

    // RF-08 v2: GPS de la foto = última posición YA rastreada (instantáneo).
    // Antes se pedía un fix nuevo de alta precisión que colgaba la captura
    // ~1 minuto en el navegador; el tracker ya tiene la posición al día.
    Map<String, dynamic>? gps;
    final ult = LocationTracker.instance.ultima;
    if (ult != null) {
      gps = {
        'lat': ult.latitude,
        'lng': ult.longitude,
        'altitud': ult.altitude,
        'velocidad': ult.speed * 3.6, // m/s -> km/h
        'capturada_at': DateTime.now().toUtc().toIso8601String(),
      };
    }

    if (!context.mounted) return;
    context.read<EnRutaBloc>().add(EnRutaSubirFoto(
          tipo: tipo,
          bytes: bytes,
          gps: gps,
        ));
  }

  Future<void> _finalizar(BuildContext context, ViajeDetalle d) async {
    if (d.tieneFotoConformidad) {
      context.read<EnRutaBloc>().add(const EnRutaFinalizar());
      return;
    }
    // Sin foto de conformidad: pedir justificación OBLIGATORIA del motivo.
    final ctrl = TextEditingController();
    final justif = await showDialog<String>(
      context: context,
      barrierDismissible: false,
      builder: (_) => StatefulBuilder(
        builder: (dialogCtx, setLocal) {
          final texto = ctrl.text.trim();
          final valido = texto.length >= 5;
          return AlertDialog(
            title: const Row(
              children: [
                Icon(AppIcons.incidencia, color: AppColors.warning),
                SizedBox(width: 8),
                Expanded(child: Text('Falta la hoja de conformidad')),
              ],
            ),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'No capturaste la foto de conformidad. Para finalizar el '
                  'viaje, indica el motivo por el que no se obtuvo.',
                  style: TextStyle(fontSize: 16.5),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: ctrl,
                  maxLines: 3,
                  autofocus: true,
                  textCapitalization: TextCapitalization.sentences,
                  onChanged: (_) => setLocal(() {}),
                  decoration: InputDecoration(
                    labelText: 'Motivo *',
                    hintText: 'Ej. el cliente no estuvo presente para firmar...',
                    border: const OutlineInputBorder(),
                    errorText: texto.isNotEmpty && !valido
                        ? 'Describe el motivo (mínimo 5 caracteres).'
                        : null,
                  ),
                ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogCtx),
                child: const Text('Cancelar'),
              ),
              ElevatedButton.icon(
                onPressed:
                    valido ? () => Navigator.pop(dialogCtx, texto) : null,
                icon: const Icon(AppIcons.llegada, size: 18),
                label: const Text('Finalizar sin conformidad'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.success,
                  disabledBackgroundColor: AppColors.textMuted,
                ),
              ),
            ],
          );
        },
      ),
    );
    if (justif != null && justif.isNotEmpty && context.mounted) {
      context.read<EnRutaBloc>().add(EnRutaFinalizar(justificacion: justif));
    }
  }

  Future<void> _cancelar(BuildContext context) async {
    final ctrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Row(
          children: [
            Icon(AppIcons.cancelar, color: AppColors.error),
            SizedBox(width: 8),
            Expanded(child: Text('Cancelar viaje')),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'El viaje se marcará como cancelado y podrás iniciar uno nuevo. '
              'Esta acción no se puede deshacer.',
              style: TextStyle(fontSize: 16.5),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: ctrl,
              maxLines: 2,
              textCapitalization: TextCapitalization.sentences,
              decoration: const InputDecoration(
                labelText: 'Motivo (opcional)',
                hintText: 'Ej. me equivoqué de destino...',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogCtx, false),
            child: const Text('Volver'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(dialogCtx, true),
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.error),
            child: const Text('Sí, cancelar viaje'),
          ),
        ],
      ),
    );
    if (ok == true && context.mounted) {
      context
          .read<EnRutaBloc>()
          .add(EnRutaCancelar(motivo: ctrl.text.trim()));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.pal.bg,
      appBar: AppBar(
        backgroundColor: AppColors.navy,
        foregroundColor: Colors.white,
        title: const Text('Viaje en ruta',
            style: TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: BlocConsumer<EnRutaBloc, EnRutaState>(
        listenWhen: (a, b) =>
            a.status != b.status ||
            (a.error != b.error && b.error != null) ||
            (a.aviso != b.aviso && b.aviso != null),
        listener: (context, state) {
          if (state.aviso != null) {
            ScaffoldMessenger.of(context)
              ..hideCurrentSnackBar()
              ..showSnackBar(SnackBar(
                backgroundColor: AppColors.warning,
                content: Text(state.aviso!),
              ));
          }
          if (state.status == EnRutaStatus.finalizado) {
            // El viaje terminó (finalizado o cancelado): detener el rastreo.
            LocationTracker.instance.detener();
            if (state.aviso == null) {
              ScaffoldMessenger.of(context)
                ..hideCurrentSnackBar()
                ..showSnackBar(const SnackBar(
                  backgroundColor: AppColors.success,
                  content: Text('Viaje finalizado correctamente.'),
                ));
            }
            Navigator.of(context).pop(true);
          } else if (state.error != null) {
            ScaffoldMessenger.of(context)
              ..hideCurrentSnackBar()
              ..showSnackBar(SnackBar(
                backgroundColor: AppColors.error,
                content: Text(state.error!),
              ));
          }
        },
        builder: (context, state) {
          if (state.status == EnRutaStatus.cargando || state.detalle == null) {
            return const Center(child: CircularProgressIndicator());
          }
          final d = state.detalle!;
          final centro = state.posicion != null
              ? LatLng(state.posicion!.lat, state.posicion!.lng)
              : (d.destinoLat != null && d.destinoLng != null
                  ? LatLng(d.destinoLat!, d.destinoLng!)
                  : const LatLng(-12.0464, -77.0428)); // Lima por defecto

          return Column(
            children: [
              // ---- Mapa GPS ----
              SizedBox(
                height: 240,
                child: Stack(
                  children: [
                    FlutterMap(
                      mapController: _mapCtrl,
                      options: MapOptions(initialCenter: centro, initialZoom: 15),
                      children: [
                        TileLayer(
                          urlTemplate:
                              'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                          userAgentPackageName: 'com.tsr.controltsr',
                        ),
                        if (state.ruta.length > 1)
                          PolylineLayer(polylines: [
                            Polyline(
                              points: state.ruta
                                  .map((c) => LatLng(c.lat, c.lng))
                                  .toList(),
                              color: AppColors.primary,
                              strokeWidth: 4,
                            ),
                          ]),
                        if (state.posicion != null)
                          MarkerLayer(markers: [
                            Marker(
                              point: LatLng(
                                  state.posicion!.lat, state.posicion!.lng),
                              width: 40,
                              height: 40,
                              child: const Icon(AppIcons.camion,
                                  color: AppColors.primary, size: 36),
                            ),
                          ]),
                      ],
                    ),
                    if (state.posicion == null)
                      const Positioned(
                        bottom: 8,
                        left: 8,
                        child: _Pill('Esperando señal GPS...'),
                      ),
                  ],
                ),
              ),
              // ---- Contenido ----
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    _InfoViaje(detalle: d),
                    const SizedBox(height: 16),
                    const Text('Evidencias fotográficas',
                        style: TextStyle(
                            fontWeight: FontWeight.w800, fontSize: 20)),
                    const SizedBox(height: 10),
                    _SlotFoto(
                      titulo: 'Foto de llenado',
                      obligatoria: true,
                      capturada: d.tieneFotoLlenado,
                      subiendo: state.subiendoTipo == 'llenado',
                      onCapturar:
                          d.enCurso ? () => _capturar(context, 'llenado') : null,
                    ),
                    const SizedBox(height: 10),
                    _SlotFoto(
                      titulo: 'Foto de conformidad',
                      obligatoria: false,
                      capturada: d.tieneFotoConformidad,
                      subiendo: state.subiendoTipo == 'conformidad',
                      onCapturar: d.enCurso
                          ? () => _capturar(context, 'conformidad')
                          : null,
                    ),
                    const SizedBox(height: 24),
                    if (d.enCurso) ...[
                      ElevatedButton.icon(
                        onPressed: (d.tieneFotoLlenado &&
                                state.status != EnRutaStatus.finalizando)
                            ? () => _finalizar(context, d)
                            : null,
                        icon: state.status == EnRutaStatus.finalizando
                            ? const SizedBox(
                                width: 22,
                                height: 22,
                                child: CircularProgressIndicator(
                                    color: Colors.white, strokeWidth: 2.5))
                            : const Icon(AppIcons.llegada, size: 26),
                        label: Text(d.tieneFotoLlenado
                            ? 'Finalizar viaje'
                            : 'Captura la foto de llenado para finalizar'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: d.tieneFotoLlenado
                              ? AppColors.success
                              : AppColors.textMuted,
                        ),
                      ),
                      const SizedBox(height: 10),
                      TextButton.icon(
                        onPressed: state.status == EnRutaStatus.finalizando
                            ? null
                            : () => _cancelar(context),
                        icon: const Icon(AppIcons.cancelar, size: 20),
                        label: const Text('Cancelar viaje'),
                        style: TextButton.styleFrom(
                          foregroundColor: AppColors.error,
                        ),
                      ),
                    ] else
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: AppColors.success.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: const Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(AppIcons.ok, color: AppColors.success),
                            SizedBox(width: 8),
                            Text('Viaje finalizado',
                                style: TextStyle(
                                    color: AppColors.success,
                                    fontWeight: FontWeight.w800)),
                          ],
                        ),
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
}

class _InfoViaje extends StatelessWidget {
  final ViajeDetalle detalle;
  const _InfoViaje({required this.detalle});
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: pal.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: pal.border),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 24,
            backgroundColor: AppColors.accent.withValues(alpha: 0.15),
            child: Text('#${detalle.numeroViaje}',
                style: const TextStyle(
                    color: AppColors.accent, fontWeight: FontWeight.w800)),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(detalle.destino ?? 'Destino',
                    style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 19,
                        color: pal.text)),
                const SizedBox(height: 2),
                Text('Desde ${detalle.origen ?? '—'}',
                    style: TextStyle(color: pal.textSec, fontSize: 16)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SlotFoto extends StatelessWidget {
  final String titulo;
  final bool obligatoria;
  final bool capturada;
  final bool subiendo;
  final VoidCallback? onCapturar;
  const _SlotFoto({
    required this.titulo,
    required this.obligatoria,
    required this.capturada,
    required this.subiendo,
    required this.onCapturar,
  });
  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final color = capturada ? AppColors.success : pal.textMuted;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: pal.card,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: capturada ? AppColors.success : pal.border,
          width: capturada ? 2 : 1,
        ),
      ),
      child: Row(
        children: [
          Icon(capturada ? AppIcons.ok : AppIcons.camara, color: color, size: 30),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(titulo,
                        style: const TextStyle(
                            fontWeight: FontWeight.w700, fontSize: 18)),
                    if (obligatoria)
                      const Text('  *',
                          style: TextStyle(
                              color: AppColors.error,
                              fontWeight: FontWeight.w800)),
                  ],
                ),
                Text(
                  capturada
                      ? 'Capturada'
                      : (obligatoria ? 'Obligatoria' : 'Opcional'),
                  style: TextStyle(color: color, fontSize: 15),
                ),
              ],
            ),
          ),
          if (subiendo)
            const SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(strokeWidth: 2.5))
          else if (onCapturar != null)
            OutlinedButton.icon(
              onPressed: onCapturar,
              icon: const Icon(AppIcons.camara, size: 18),
              label: Text(capturada ? 'Repetir' : 'Capturar'),
            ),
        ],
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  final String texto;
  const _Pill(this.texto);
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.6),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(texto,
          style: const TextStyle(color: Colors.white, fontSize: 15)),
    );
  }
}
