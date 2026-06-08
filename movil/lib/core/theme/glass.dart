import 'dart:ui';
import 'package:flutter/material.dart';
import 'app_colors.dart';

/// Sistema de diseño "glassmorphism" de ControlTSR: un fondo con gradiente y
/// manchas de color difuminadas, sobre el que flotan tarjetas de vidrio.

/// Fondo con gradiente suave + blobs de color borrosos (la base del glass).
class FondoGlass extends StatelessWidget {
  final Widget child;
  const FondoGlass({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        const Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0xFFDDE7FF), Color(0xFFEFF4FF), Color(0xFFFBFCFF)],
              ),
            ),
          ),
        ),
        const Positioned(top: -100, right: -80, child: _Blob(Color(0xFF7E9CFF), 280)),
        const Positioned(top: 220, left: -110, child: _Blob(AppColors.primary, 300)),
        const Positioned(bottom: -60, right: -40, child: _Blob(Color(0xFFA9C0FF), 240)),
        child,
      ],
    );
  }
}

class _Blob extends StatelessWidget {
  final Color color;
  final double size;
  const _Blob(this.color, this.size);
  @override
  Widget build(BuildContext context) {
    return ImageFiltered(
      imageFilter: ImageFilter.blur(sigmaX: 70, sigmaY: 70),
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: color.withValues(alpha: 0.30),
        ),
      ),
    );
  }
}

/// Tarjeta de vidrio esmerilado (blur + translúcido + borde claro + sombra).
class GlassCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry margin;
  final double radius;
  final double blur;
  final double opacity;
  final VoidCallback? onTap;

  const GlassCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.margin = EdgeInsets.zero,
    this.radius = 22,
    this.blur = 18,
    this.opacity = 0.55,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final r = BorderRadius.circular(radius);
    return Padding(
      padding: margin,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: r,
          boxShadow: const [
            BoxShadow(color: Color(0x1A1B2559), blurRadius: 24, offset: Offset(0, 10)),
          ],
        ),
        child: ClipRRect(
          borderRadius: r,
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: blur, sigmaY: blur),
            child: Material(
              color: Colors.white.withValues(alpha: opacity),
              child: InkWell(
                onTap: onTap,
                child: Container(
                  padding: padding,
                  decoration: BoxDecoration(
                    borderRadius: r,
                    border: Border.all(
                        color: Colors.white.withValues(alpha: 0.65), width: 1.2),
                  ),
                  child: child,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Barra inferior de vidrio (para la navegación).
class GlassBar extends StatelessWidget {
  final Widget child;
  const GlassBar({super.key, required this.child});
  @override
  Widget build(BuildContext context) {
    return ClipRect(
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
        child: Container(
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.6),
            border: Border(
                top: BorderSide(color: Colors.white.withValues(alpha: 0.7))),
          ),
          child: child,
        ),
      ),
    );
  }
}
