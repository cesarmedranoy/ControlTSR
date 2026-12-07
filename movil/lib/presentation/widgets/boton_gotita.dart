import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import 'gotita.dart';

/// Botón flotante del asistente: la gotita saluda cada cierto tiempo y muestra
/// "¿Te ayudo?" para que el usuario sepa que puede preguntarle.
class BotonGotita extends StatefulWidget {
  final VoidCallback onTap;
  const BotonGotita({super.key, required this.onTap});

  @override
  State<BotonGotita> createState() => _BotonGotitaState();
}

class _BotonGotitaState extends State<BotonGotita> {
  bool _saludando = true;
  Timer? _ciclo;
  Timer? _fin;

  @override
  void initState() {
    super.initState();
    _saludar();
    _ciclo = Timer.periodic(const Duration(seconds: 14), (_) => _saludar());
  }

  void _saludar() {
    if (!mounted) return;
    setState(() => _saludando = true);
    _fin?.cancel();
    _fin = Timer(const Duration(milliseconds: 3600), () {
      if (mounted) setState(() => _saludando = false);
    });
  }

  @override
  void dispose() {
    _ciclo?.cancel();
    _fin?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Abrir asistente Gotita',
      child: GestureDetector(
        onTap: widget.onTap,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AnimatedOpacity(
              opacity: _saludando ? 1 : 0,
              duration: const Duration(milliseconds: 250),
              child: Container(
                margin: const EdgeInsets.only(top: 4),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(14),
                    topRight: Radius.circular(14),
                    bottomLeft: Radius.circular(14),
                    bottomRight: Radius.circular(3),
                  ),
                  boxShadow: const [BoxShadow(color: Color(0x331B2A4A), blurRadius: 12, offset: Offset(0, 4))],
                  border: Border.all(color: AppColors.cardBorder),
                ),
                child: const Text('¿Te ayudo?',
                    style: TextStyle(color: AppColors.navy, fontWeight: FontWeight.w700, fontSize: 15)),
              ),
            ),
            Gotita(estado: _saludando ? EstadoGotita.saludando : EstadoGotita.reposo, size: 60),
          ],
        ),
      ),
    );
  }
}
