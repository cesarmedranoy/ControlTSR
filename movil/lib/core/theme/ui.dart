import 'package:flutter/material.dart';
import 'app_colors.dart';
import 'app_theme.dart';

/// Componentes visuales de ControlTSR, adaptables a modo oscuro.
///
/// Criterio de diseño (usuarios adultos mayores):
/// - Fondo claro y tarjetas blancas con sombra suave: cada bloque se distingue.
/// - Cada tarjeta lleva un ícono de color que dice de qué trata (el color
///   siempre significa lo mismo: azul = datos, celeste = agua, rojo = destino,
///   naranja = acción/hora, verde = listo).
/// - Letra grande, botones altos y una sola acción principal por pantalla.

/// Encabezado con degradado azul y título blanco grande.
class NavyHeader extends StatelessWidget {
  final String titulo;
  final String? subtitulo;
  final Widget? trailing;
  final double topPadding;

  const NavyHeader({
    super.key,
    required this.titulo,
    this.subtitulo,
    this.trailing,
    this.topPadding = 52,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [pal.headerA, pal.headerB],
        ),
        borderRadius: const BorderRadius.only(
          bottomLeft: Radius.circular(28),
          bottomRight: Radius.circular(28),
        ),
        boxShadow: const [
          BoxShadow(
              color: Color(0x331B2A4A), blurRadius: 18, offset: Offset(0, 6)),
        ],
      ),
      child: ClipRRect(
        borderRadius: const BorderRadius.only(
          bottomLeft: Radius.circular(28),
          bottomRight: Radius.circular(28),
        ),
        child: Stack(
          children: [
            // Círculos decorativos suaves: dan profundidad sin distraer.
            Positioned(
              right: -40,
              top: -30,
              child: _Circulo(size: 150, alpha: 0.08),
            ),
            Positioned(
              right: 60,
              bottom: -50,
              child: _Circulo(size: 110, alpha: 0.06),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(22, topPadding, 20, 24),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(titulo,
                            style: const TextStyle(
                                color: Colors.white,
                                fontSize: 28,
                                fontWeight: FontWeight.w800,
                                letterSpacing: -0.3)),
                        if (subtitulo != null) ...[
                          const SizedBox(height: 4),
                          Text(subtitulo!,
                              style: const TextStyle(
                                  color: Color(0xFFC3CCDE), fontSize: 17)),
                        ],
                      ],
                    ),
                  ),
                  ?trailing,
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Circulo extends StatelessWidget {
  final double size;
  final double alpha;
  const _Circulo({required this.size, required this.alpha});
  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withValues(alpha: alpha),
        ),
      );
}

/// Contorno de las tarjetas.
Color bordeTarjeta(BuildContext context) => context.pal.border;

/// Sombra de las tarjetas (se pinta debajo del fondo blanco, no encima).
const sombraTarjeta = [
  BoxShadow(color: Color(0x141B2A4A), blurRadius: 20, offset: Offset(0, 8)),
  BoxShadow(color: Color(0x0A000000), blurRadius: 3, offset: Offset(0, 1)),
];

/// Tarjeta blanca con borde fino y sombra suave.
class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry margin;
  final VoidCallback? onTap;
  final double radius;

  /// Franja de color arriba (para resaltar una tarjeta especial).
  final Color? acento;

  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.margin = EdgeInsets.zero,
    this.onTap,
    this.radius = 20,
    this.acento,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final r = BorderRadius.circular(radius);
    return Padding(
      padding: margin,
      child: Material(
        color: Colors.transparent,
        borderRadius: r,
        child: Ink(
          decoration: BoxDecoration(
            color: pal.card,
            borderRadius: r,
            border: Border.all(color: bordeTarjeta(context)),
            boxShadow: context.isDark ? null : sombraTarjeta,
          ),
          child: InkWell(
            onTap: onTap,
            borderRadius: r,
            child: ClipRRect(
              borderRadius: r,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (acento != null) Container(height: 5, color: acento),
                  Padding(padding: padding, child: child),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Título de tarjeta: ícono de color + título grande (+ ayuda opcional).
class CardTitulo extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String titulo;
  final String? ayuda;
  final Widget? trailing;
  const CardTitulo({
    super.key,
    required this.icon,
    required this.color,
    required this.titulo,
    this.ayuda,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Row(
      children: [
        IconoTile(icon, color: color, size: 44),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(titulo,
                  style: TextStyle(
                      fontSize: 19,
                      fontWeight: FontWeight.w800,
                      color: pal.text)),
              if (ayuda != null)
                Text(ayuda!,
                    style: TextStyle(fontSize: 15, color: pal.textSec)),
            ],
          ),
        ),
        ?trailing,
      ],
    );
  }
}

/// Título de sección (sin mayúsculas: se lee mejor).
class SectionLabel extends StatelessWidget {
  final String texto;
  const SectionLabel(this.texto, {super.key});
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 0, 0, 10),
      child: Text(texto,
          style: TextStyle(
              color: context.pal.text,
              fontSize: 20,
              fontWeight: FontWeight.w800)),
    );
  }
}

/// Ítem para la barra de navegación flotante.
class NavItem {
  final IconData icon;
  final IconData activeIcon;
  final String label;
  const NavItem(
      {required this.icon, required this.activeIcon, required this.label});
}

/// Barra de navegación flotante. La pestaña activa va en azul relleno con
/// letra blanca: se ve claramente dónde está la persona.
class FloatingNavBar extends StatelessWidget {
  final int index;
  final ValueChanged<int> onTap;
  final List<NavItem> items;
  const FloatingNavBar({
    super.key,
    required this.index,
    required this.onTap,
    required this.items,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
        child: Container(
          padding: const EdgeInsets.all(7),
          decoration: BoxDecoration(
            color: pal.card,
            borderRadius: BorderRadius.circular(26),
            border: Border.all(color: pal.border),
            boxShadow: const [
              BoxShadow(
                  color: Color(0x2E1B2A4A),
                  blurRadius: 26,
                  offset: Offset(0, 10)),
            ],
          ),
          child: Row(
            children: List.generate(items.length, (i) {
              final it = items[i];
              final activo = i == index;
              final c = activo ? Colors.white : pal.textSec;
              return Expanded(
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => onTap(i),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    curve: Curves.easeOut,
                    padding: const EdgeInsets.symmetric(vertical: 9),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    decoration: BoxDecoration(
                      color: activo ? pal.navActiveBg : Colors.transparent,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(activo ? it.activeIcon : it.icon,
                            color: c, size: 27),
                        const SizedBox(height: 3),
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(it.label,
                              style: TextStyle(
                                  fontSize: 14.5,
                                  fontWeight: activo
                                      ? FontWeight.w800
                                      : FontWeight.w600,
                                  color: c)),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
      ),
    );
  }
}

/// Botón principal: alto, con ícono y sombra de su color.
class PrimaryButton extends StatelessWidget {
  final String texto;
  final IconData? icon;
  final VoidCallback? onTap;
  final bool cargando;
  final Color color;

  const PrimaryButton({
    super.key,
    required this.texto,
    this.icon,
    this.onTap,
    this.cargando = false,
    this.color = AppColors.navy,
  });

  @override
  Widget build(BuildContext context) {
    final activo = onTap != null && !cargando;
    final fondo =
        activo ? color : context.pal.textMuted.withValues(alpha: 0.45);
    return GestureDetector(
      onTap: activo ? onTap : null,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 19, horizontal: 16),
        decoration: BoxDecoration(
          color: fondo,
          borderRadius: BorderRadius.circular(18),
          boxShadow: activo
              ? [
                  BoxShadow(
                      color: color.withValues(alpha: 0.35),
                      blurRadius: 16,
                      offset: const Offset(0, 6)),
                ]
              : null,
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (cargando)
              const SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(
                      color: Colors.white, strokeWidth: 2.6))
            else if (icon != null)
              Icon(icon, color: Colors.white, size: 26),
            const SizedBox(width: 10),
            Flexible(
              child: Text(texto,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      fontSize: 19)),
            ),
          ],
        ),
      ),
    );
  }
}

/// Ícono dentro de un cuadro de color suave: se reconoce de un vistazo.
class IconoTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final double size;
  const IconoTile(this.icon, {super.key, required this.color, this.size = 52});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: color.withValues(alpha: context.isDark ? 0.22 : 0.12),
        borderRadius: BorderRadius.circular(size * 0.30),
      ),
      alignment: Alignment.center,
      child: Icon(icon, color: color, size: size * 0.52),
    );
  }
}

/// Etiqueta de estado (Completado, Cancelado...) con punto de color.
class EtiquetaEstado extends StatelessWidget {
  final String texto;
  final Color color;
  final IconData? icon;
  const EtiquetaEstado(
      {super.key, required this.texto, required this.color, this.icon});

  @override
  Widget build(BuildContext context) {
    final fg =
        context.isDark ? color : Color.lerp(color, Colors.black, 0.22)!;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: context.isDark ? 0.22 : 0.13),
        borderRadius: BorderRadius.circular(30),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null)
            Icon(icon, size: 17, color: fg)
          else
            Container(
              width: 8,
              height: 8,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
          const SizedBox(width: 6),
          Text(texto,
              style: TextStyle(
                  color: fg, fontWeight: FontWeight.w800, fontSize: 14.5)),
        ],
      ),
    );
  }
}
