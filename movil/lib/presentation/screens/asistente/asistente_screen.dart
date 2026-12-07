import 'dart:async';

import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';

import '../../../core/network/api_client.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../data/repositories/asistente_repository.dart';
import '../../widgets/gotita.dart';

/// Chat con Gotita, el asistente que guía al chofer o ayudante en el uso de
/// la app. Solo responde sobre su trabajo con la app (lo limita el backend).
class AsistenteScreen extends StatefulWidget {
  final String token;
  final String nombre;
  const AsistenteScreen({super.key, required this.token, required this.nombre});

  @override
  State<AsistenteScreen> createState() => _AsistenteScreenState();
}

class _AsistenteScreenState extends State<AsistenteScreen> {
  static const _sugerencias = [
    '¿Cómo inicio un viaje?',
    '¿Qué hago si no tengo la foto de conformidad?',
    '¿Qué me falta para finalizar mi viaje?',
    '¿Cuántos viajes me quedan hoy?',
    'Dice que ya hay una sesión abierta',
    '¿Qué pasa si me quedo sin internet?',
  ];

  late final AsistenteRepository _repo = AsistenteRepository(token: widget.token);
  final _mensajes = <MensajeAsistente>[];
  final _texto = TextEditingController();
  final _scroll = ScrollController();
  bool _cargando = false;
  bool _hablando = false;
  Timer? _timerHabla;

  EstadoGotita get _estado => _cargando
      ? EstadoGotita.pensando
      : _hablando
          ? EstadoGotita.hablando
          : EstadoGotita.reposo;

  @override
  void dispose() {
    _timerHabla?.cancel();
    _texto.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _bajar() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(_scroll.position.maxScrollExtent + 120,
            duration: const Duration(milliseconds: 300), curve: Curves.easeOut);
      }
    });
  }

  Future<void> _enviar(String pregunta) async {
    final q = pregunta.trim();
    if (q.isEmpty || _cargando) return;
    setState(() {
      _mensajes.add(MensajeAsistente(deUsuario: true, texto: q));
      _cargando = true;
      _texto.clear();
    });
    _bajar();
    try {
      final respuesta = await _repo.preguntar(_mensajes.length > 12
          ? _mensajes.sublist(_mensajes.length - 12)
          : _mensajes);
      if (!mounted) return;
      setState(() {
        _mensajes.add(MensajeAsistente(deUsuario: false, texto: respuesta));
        _hablando = true;
      });
      _timerHabla?.cancel();
      _timerHabla = Timer(const Duration(milliseconds: 2200), () {
        if (mounted) setState(() => _hablando = false);
      });
    } catch (e) {
      if (!mounted) return;
      final msg = e is ApiException ? e.mensaje : 'No pude conectarme. Revisa tu internet e inténtalo otra vez.';
      setState(() => _mensajes.add(MensajeAsistente(deUsuario: false, texto: msg, error: true)));
    } finally {
      if (mounted) setState(() => _cargando = false);
      _bajar();
    }
  }

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final nombre = widget.nombre.split(' ').first;
    return Scaffold(
      backgroundColor: pal.bg,
      appBar: AppBar(
        backgroundColor: AppColors.navy,
        foregroundColor: Colors.white,
        titleSpacing: 0,
        title: Row(
          children: [
            Gotita(estado: _estado, size: 42),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Gotita', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w700)),
                Text(_cargando ? 'Pensando…' : 'Te ayudo a usar la app',
                    style: const TextStyle(fontSize: 14.5, color: Colors.white70)),
              ],
            ),
          ],
        ),
        actions: [
          if (_mensajes.isNotEmpty)
            TextButton(
              onPressed: _cargando ? null : () => setState(_mensajes.clear),
              child: const Text('Nueva', style: TextStyle(color: Colors.white70)),
            ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Expanded(
              child: ListView(
                controller: _scroll,
                padding: const EdgeInsets.fromLTRB(14, 16, 14, 8),
                children: [
                  if (_mensajes.isEmpty) ...[
                    const Center(child: Gotita(estado: EstadoGotita.saludando, size: 110)),
                    const SizedBox(height: 10),
                    Text('¡Hola${nombre.isEmpty ? '' : ', $nombre'}! Soy Gotita',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: pal.text)),
                    const SizedBox(height: 6),
                    Text('Pregúntame cómo usar la app: tus viajes, las fotos, el GPS o qué hacer si algo falla.',
                        textAlign: TextAlign.center, style: TextStyle(color: pal.textSec, height: 1.35)),
                    const SizedBox(height: 18),
                    for (final s in _sugerencias)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Material(
                          color: pal.card,
                          borderRadius: BorderRadius.circular(14),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(14),
                            onTap: () => _enviar(s),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: pal.border),
                              ),
                              child: Row(
                                children: [
                                  Icon(AppIcons.chat, size: 18, color: AppColors.primary),
                                  const SizedBox(width: 10),
                                  Expanded(child: Text(s, style: TextStyle(color: pal.text, fontSize: 17))),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                  for (final m in _mensajes) _Burbuja(mensaje: m),
                  if (_cargando)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          const Gotita(estado: EstadoGotita.pensando, size: 56),
                          const SizedBox(width: 6),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 22),
                            child: Text('Pensando…', style: TextStyle(color: pal.textMuted, fontSize: 16)),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.fromLTRB(12, 8, 8, 10),
              decoration: BoxDecoration(color: pal.card, border: Border(top: BorderSide(color: pal.border))),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _texto,
                      minLines: 1,
                      maxLines: 4,
                      maxLength: 500,
                      textInputAction: TextInputAction.send,
                      onSubmitted: _enviar,
                      decoration: InputDecoration(
                        hintText: 'Pregúntale a Gotita…',
                        counterText: '',
                        filled: true,
                        fillColor: pal.field,
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  IconButton.filled(
                    onPressed: _cargando ? null : () => _enviar(_texto.text),
                    style: IconButton.styleFrom(backgroundColor: AppColors.navy, minimumSize: const Size(48, 48)),
                    icon: const Icon(AppIcons.enviar, color: Colors.white),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Burbuja extends StatelessWidget {
  final MensajeAsistente mensaje;
  const _Burbuja({required this.mensaje});

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    if (mensaje.deUsuario) {
      return Align(
        alignment: Alignment.centerRight,
        child: Container(
          margin: const EdgeInsets.only(bottom: 10, left: 48),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: const BoxDecoration(
            color: AppColors.navy,
            borderRadius: BorderRadius.only(
              topLeft: Radius.circular(18),
              topRight: Radius.circular(18),
              bottomLeft: Radius.circular(18),
              bottomRight: Radius.circular(4),
            ),
          ),
          child: Text(mensaje.texto, style: const TextStyle(color: Colors.white, fontSize: 17.5, height: 1.3)),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.only(bottom: 10, right: 24),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          const Gotita(size: 30),
          const SizedBox(width: 6),
          Flexible(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: mensaje.error ? AppColors.error.withValues(alpha: 0.08) : pal.card,
                border: Border.all(color: mensaje.error ? AppColors.error.withValues(alpha: 0.3) : pal.border),
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(18),
                  topRight: Radius.circular(18),
                  bottomLeft: Radius.circular(4),
                  bottomRight: Radius.circular(18),
                ),
              ),
              child: _TextoFormateado(
                mensaje.texto,
                color: mensaje.error ? AppColors.error : pal.text,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Markdown mínimo de las respuestas: negritas (**texto**) y listas.
class _TextoFormateado extends StatelessWidget {
  final String texto;
  final Color color;
  const _TextoFormateado(this.texto, {required this.color});

  List<TextSpan> _enLinea(String linea) {
    final partes = linea.split(RegExp(r'(\*\*[^*]+\*\*)'));
    final spans = <TextSpan>[];
    final negritas = RegExp(r'\*\*([^*]+)\*\*').allMatches(linea).map((m) => m.group(1)!).toList();
    for (var i = 0; i < partes.length; i++) {
      if (partes[i].isNotEmpty) spans.add(TextSpan(text: partes[i]));
      if (i < negritas.length) {
        spans.add(TextSpan(text: negritas[i], style: const TextStyle(fontWeight: FontWeight.w700)));
      }
    }
    return spans;
  }

  @override
  Widget build(BuildContext context) {
    final lineas = texto.split('\n').map((l) => l.trim()).where((l) => l.isNotEmpty).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final l in lineas)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 2),
            child: Text.rich(
              TextSpan(
                children: _enLinea(l.replaceFirst(RegExp(r'^[-*•]\s+'), '•  ').replaceFirst(RegExp(r'^#{1,4}\s+'), '')),
              ),
              style: TextStyle(color: color, fontSize: 17.5, height: 1.35),
            ),
          ),
      ],
    );
  }
}
