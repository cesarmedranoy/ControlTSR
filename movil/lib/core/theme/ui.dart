import 'package:flutter/material.dart';
import 'app_colors.dart';
import 'app_theme.dart';

/// Componentes del estilo corporativo sobrio (navy), adaptables a modo oscuro.

/// Encabezado sólido con gradiente de marca y título blanco.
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
      padding: EdgeInsets.fromLTRB(20, topPadding, 20, 22),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [pal.headerA, pal.headerB],
        ),
        borderRadius: const BorderRadius.only(
          bottomLeft: Radius.circular(24),
          bottomRight: Radius.circular(24),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(titulo,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 24,
                        fontWeight: FontWeight.w700,
                        letterSpacing: -0.3)),
                if (subtitulo != null) ...[
                  const SizedBox(height: 3),
                  Text(subtitulo!,
                      style: const TextStyle(
                          color: Color(0xFFB9C2D6), fontSize: 14)),
                ],
              ],
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

/// Tarjeta limpia con borde fino y sombra muy sutil.
class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry margin;
  final VoidCallback? onTap;
  final double radius;

  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.margin = EdgeInsets.zero,
    this.onTap,
    this.radius = 14,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final r = BorderRadius.circular(radius);
    return Padding(
      padding: margin,
      child: Material(
        color: pal.card,
        borderRadius: r,
        child: InkWell(
          onTap: onTap,
          borderRadius: r,
          child: Container(
            padding: padding,
            decoration: BoxDecoration(
              borderRadius: r,
              border: Border.all(color: pal.border),
              boxShadow: const [
                BoxShadow(
                    color: Color(0x0A1B2A4A),
                    blurRadius: 14,
                    offset: Offset(0, 5)),
              ],
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

/// Etiqueta de sección en mayúsculas.
class SectionLabel extends StatelessWidget {
  final String texto;
  const SectionLabel(this.texto, {super.key});
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 0, 0, 10),
      child: Text(texto.toUpperCase(),
          style: TextStyle(
              color: context.pal.textSec,
              fontSize: 12,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.4)),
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

/// Barra de navegación FLOTANTE (estilo Instagram nuevo).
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
        padding: const EdgeInsets.fromLTRB(18, 0, 18, 14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          decoration: BoxDecoration(
            color: pal.card,
            borderRadius: BorderRadius.circular(26),
            border: Border.all(color: pal.border),
            boxShadow: const [
              BoxShadow(
                  color: Color(0x261B2A4A),
                  blurRadius: 26,
                  offset: Offset(0, 12)),
            ],
          ),
          child: Row(
            children: List.generate(items.length, (i) {
              final it = items[i];
              final activo = i == index;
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
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(activo ? it.activeIcon : it.icon,
                            color: activo ? pal.brand : pal.textMuted,
                            size: 23),
                        const SizedBox(height: 3),
                        Text(it.label,
                            style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: activo
                                    ? FontWeight.w700
                                    : FontWeight.w500,
                                color: activo ? pal.brand : pal.textMuted)),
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

/// Botón primario sólido.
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
    return GestureDetector(
      onTap: activo ? onTap : null,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: BoxDecoration(
          color: activo
              ? color
              : context.pal.textMuted.withValues(alpha: 0.35),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (cargando)
              const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                      color: Colors.white, strokeWidth: 2.4))
            else if (icon != null)
              Icon(icon, color: Colors.white, size: 22),
            if (!cargando && icon != null) const SizedBox(width: 8),
            Text(texto,
                style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                    fontSize: 15.5)),
          ],
        ),
      ),
    );
  }
}
