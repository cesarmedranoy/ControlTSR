import 'dart:math' as math;

import 'package:flutter/material.dart';

enum EstadoGotita { reposo, saludando, pensando, hablando }

/// Gotita: la mascota del asistente. Flota y parpadea siempre; saluda con el
/// brazo, piensa con la mano en el mentón y una nube de pensamiento, o mueve la
/// boca al responder. Mismo diseño que la del panel web.
class Gotita extends StatefulWidget {
  final EstadoGotita estado;
  final double size;
  const Gotita({super.key, this.estado = EstadoGotita.reposo, this.size = 56});

  @override
  State<Gotita> createState() => _GotitaState();
}

class _GotitaState extends State<Gotita> with SingleTickerProviderStateMixin {
  static const _ciclo = 60.0;
  late final AnimationController _reloj =
      AnimationController(vsync: this, duration: const Duration(seconds: 60))..repeat();

  @override
  void dispose() {
    _reloj.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final quieto = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    return RepaintBoundary(
      child: AnimatedBuilder(
        animation: _reloj,
        builder: (_, _) => CustomPaint(
          size: Size(widget.size, widget.size * 150 / 140),
          painter: _PintorGotita(
            t: quieto ? 0 : _reloj.value * _ciclo,
            estado: widget.estado,
          ),
        ),
      ),
    );
  }
}

class _PintorGotita extends CustomPainter {
  final double t;
  final EstadoGotita estado;
  _PintorGotita({required this.t, required this.estado});

  static const _azul = Color(0xFF2F6FED);
  static const _azulClaro = Color(0xFF4F9DFF);
  static const _tinta = Color(0xFF0F1C33);

  double _onda(double periodo, [double fase = 0]) => math.sin(2 * math.pi * (t / periodo + fase));

  /// 1 = ojos abiertos, ~0.1 = parpadeo (un instante cada 4.5 s).
  double get _parpadeo {
    final p = (t % 4.5) / 4.5;
    if (p < 0.92 || p > 0.98) return 1;
    return 0.1 + 0.9 * (1 - math.sin(math.pi * (p - 0.92) / 0.06));
  }

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 140, size.height / 150);

    canvas.drawOval(
      Rect.fromCenter(center: const Offset(60, 144), width: 60 - _onda(3.2) * 4, height: 10),
      Paint()..color = _tinta.withValues(alpha: 0.14),
    );

    canvas.save();
    canvas.translate(60, 140);
    canvas.rotate(_onda(3.2) * 2 * math.pi / 180);
    canvas.translate(-60, -140 - (_onda(3.2) + 1) * 3.5);

    _brazo(canvas, const Offset(23, 100), -1, 0);

    final cuerpo = Path()
      ..moveTo(60, 14)
      ..cubicTo(52, 34, 20, 62, 20, 96)
      ..arcToPoint(const Offset(100, 96), radius: const Radius.circular(40), clockwise: false)
      ..cubicTo(100, 62, 68, 34, 60, 14)
      ..close();
    canvas.drawPath(
      cuerpo,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment(-0.3, -1),
          end: Alignment(0.3, 1),
          colors: [Color(0xFF9FDCFF), _azulClaro, _azul],
          stops: [0, 0.55, 1],
        ).createShader(const Rect.fromLTWH(20, 14, 80, 122)),
    );
    canvas.drawPath(
      cuerpo,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..color = const Color(0xFF2A63D6),
    );

    canvas.save();
    canvas.translate(41, 72);
    canvas.rotate(-22 * math.pi / 180);
    canvas.drawOval(
      Rect.fromCenter(center: Offset.zero, width: 13, height: 26),
      Paint()..color = Colors.white.withValues(alpha: 0.6 + _onda(3.2) * 0.15),
    );
    canvas.restore();
    canvas.drawCircle(const Offset(47, 54), 3, Paint()..color = Colors.white.withValues(alpha: 0.7));

    _ojos(canvas);

    final mejilla = Paint()..color = const Color(0xFFFF8FB1).withValues(alpha: 0.55);
    canvas.drawOval(Rect.fromCenter(center: const Offset(37, 107), width: 11, height: 6.4), mejilla);
    canvas.drawOval(Rect.fromCenter(center: const Offset(83, 107), width: 11, height: 6.4), mejilla);

    _boca(canvas);

    final angulo = switch (estado) {
      EstadoGotita.saludando => -80 + _onda(1.2) * 22,
      EstadoGotita.pensando => 100 + _onda(1.6) * 4,
      _ => _onda(3.2, 0.25) * 4,
    };
    _brazo(canvas, const Offset(97, 100), 1, angulo);

    canvas.restore();

    if (estado == EstadoGotita.pensando) _nube(canvas);
  }

  void _brazo(Canvas canvas, Offset hombro, double lado, double grados) {
    canvas.save();
    canvas.translate(hombro.dx, hombro.dy);
    canvas.rotate(grados * math.pi / 180);
    final brazo = Path()
      ..moveTo(0, 0)
      ..quadraticBezierTo(13 * lado, 4, 15 * lado, 16);
    canvas.drawPath(
      brazo,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 6
        ..strokeCap = StrokeCap.round
        ..color = _azul,
    );
    canvas.drawCircle(Offset(15 * lado, 17), 4.5, Paint()..color = _azulClaro);
    canvas.restore();
  }

  void _ojos(Canvas canvas) {
    final abierto = _parpadeo;
    final mirar = estado == EstadoGotita.pensando
        ? Offset((_onda(2.4) + 1) * 0.9, -(_onda(2.4) + 1) * 1.4)
        : Offset.zero;
    for (final x in [47.0, 73.0]) {
      canvas.drawOval(
        Rect.fromCenter(center: Offset(x, 92), width: 17, height: 20 * abierto),
        Paint()..color = Colors.white,
      );
      if (abierto > 0.4) {
        canvas.drawCircle(Offset(x + 1, 94) + mirar, 4.8, Paint()..color = _tinta);
        canvas.drawCircle(Offset(x + 2.8, 92) + mirar, 1.6, Paint()..color = Colors.white);
      }
    }
  }

  void _boca(Canvas canvas) {
    final trazo = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round
      ..color = _tinta;
    switch (estado) {
      case EstadoGotita.hablando:
        final abre = 0.35 + 0.65 * _onda(0.56).abs();
        canvas.drawOval(
          Rect.fromCenter(center: const Offset(60, 112), width: 13, height: 11 * abre),
          Paint()..color = _tinta,
        );
      case EstadoGotita.pensando:
        canvas.drawPath(Path()..moveTo(54, 112)..quadraticBezierTo(60, 109, 66, 112), trazo);
      default:
        canvas.drawPath(Path()..moveTo(51, 108)..quadraticBezierTo(60, 118, 69, 108), trazo);
    }
  }

  void _nube(Canvas canvas) {
    final sube = _onda(2) * 1.5;
    final relleno = Paint()..color = Colors.white;
    final borde = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2
      ..color = const Color(0xFFC9D6EA);
    for (final (c, r) in [(const Offset(98, 44), 3.0), (const Offset(106, 33), 4.5)]) {
      canvas.drawCircle(c.translate(0, sube), r, relleno);
      canvas.drawCircle(c.translate(0, sube), r, borde);
    }
    final globo = RRect.fromRectAndRadius(Rect.fromLTWH(104, 2 + sube, 36, 22), const Radius.circular(11));
    canvas.drawRRect(globo, relleno);
    canvas.drawRRect(globo, borde);
    for (var i = 0; i < 3; i++) {
      final p = ((t / 1.2) - i * 0.125) % 1;
      final salto = p < 0.4 ? math.sin(math.pi * p / 0.4) : 0.0;
      canvas.drawCircle(
        Offset(114.0 + i * 8, 13 + sube - salto * 3),
        2.6,
        Paint()..color = _azul.withValues(alpha: 0.35 + 0.65 * salto),
      );
    }
  }

  @override
  bool shouldRepaint(_PintorGotita old) => old.t != t || old.estado != estado;
}
