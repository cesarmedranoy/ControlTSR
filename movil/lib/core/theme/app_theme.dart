import 'package:flutter/material.dart';
import 'app_colors.dart';

/// Paleta semántica que cambia entre modo claro y oscuro.
/// Los colores de acento (naranja, success, warning, error) se mantienen.
@immutable
class Pal extends ThemeExtension<Pal> {
  final Color bg; // fondo de pantalla
  final Color card; // tarjetas
  final Color border; // bordes
  final Color text; // texto principal
  final Color textSec; // texto secundario
  final Color textMuted; // texto tenue
  final Color brand; // títulos / íconos de marca (navy en claro)
  final Color headerA; // gradiente header inicio
  final Color headerB; // gradiente header fin
  final Color navActiveBg; // resaltado del nav activo
  final Color field; // fondo de campos

  const Pal({
    required this.bg,
    required this.card,
    required this.border,
    required this.text,
    required this.textSec,
    required this.textMuted,
    required this.brand,
    required this.headerA,
    required this.headerB,
    required this.navActiveBg,
    required this.field,
  });

  static const light = Pal(
    bg: Color(0xFFF6F7F9),
    card: Colors.white,
    border: Color(0xFFE9EBF0),
    text: Color(0xFF1F2937),
    textSec: Color(0xFF6B7280),
    textMuted: Color(0xFF9CA3AF),
    brand: AppColors.navy,
    headerA: AppColors.navy,
    headerB: AppColors.navySoft,
    navActiveBg: Color(0x1A1B2A4A),
    field: Color(0xFFF6F7F9),
  );

  static const dark = Pal(
    bg: Color(0xFF0D1320),
    card: Color(0xFF161F33),
    border: Color(0xFF273350),
    text: Color(0xFFE8ECF4),
    textSec: Color(0xFF9AA7BE),
    textMuted: Color(0xFF6B7794),
    brand: Color(0xFFAFC2E8),
    headerA: Color(0xFF15233F),
    headerB: Color(0xFF1E3056),
    navActiveBg: Color(0x33AFC2E8),
    field: Color(0xFF0F1726),
  );

  @override
  Pal copyWith({
    Color? bg,
    Color? card,
    Color? border,
    Color? text,
    Color? textSec,
    Color? textMuted,
    Color? brand,
    Color? headerA,
    Color? headerB,
    Color? navActiveBg,
    Color? field,
  }) =>
      Pal(
        bg: bg ?? this.bg,
        card: card ?? this.card,
        border: border ?? this.border,
        text: text ?? this.text,
        textSec: textSec ?? this.textSec,
        textMuted: textMuted ?? this.textMuted,
        brand: brand ?? this.brand,
        headerA: headerA ?? this.headerA,
        headerB: headerB ?? this.headerB,
        navActiveBg: navActiveBg ?? this.navActiveBg,
        field: field ?? this.field,
      );

  @override
  Pal lerp(ThemeExtension<Pal>? other, double t) {
    if (other is! Pal) return this;
    return Pal(
      bg: Color.lerp(bg, other.bg, t)!,
      card: Color.lerp(card, other.card, t)!,
      border: Color.lerp(border, other.border, t)!,
      text: Color.lerp(text, other.text, t)!,
      textSec: Color.lerp(textSec, other.textSec, t)!,
      textMuted: Color.lerp(textMuted, other.textMuted, t)!,
      brand: Color.lerp(brand, other.brand, t)!,
      headerA: Color.lerp(headerA, other.headerA, t)!,
      headerB: Color.lerp(headerB, other.headerB, t)!,
      navActiveBg: Color.lerp(navActiveBg, other.navActiveBg, t)!,
      field: Color.lerp(field, other.field, t)!,
    );
  }
}

/// Acceso rápido a la paleta desde el contexto.
extension PalContext on BuildContext {
  Pal get pal => Theme.of(this).extension<Pal>()!;
  bool get isDark => Theme.of(this).brightness == Brightness.dark;
}

class AppTheme {
  AppTheme._();

  static ThemeData _base(Pal pal, Brightness brillo) {
    return ThemeData(
      useMaterial3: true,
      brightness: brillo,
      scaffoldBackgroundColor: pal.bg,
      extensions: [pal],
      colorScheme: ColorScheme.fromSeed(
        seedColor: AppColors.navy,
        brightness: brillo,
        surface: pal.card,
      ),
      textTheme: ThemeData(brightness: brillo)
          .textTheme
          .apply(bodyColor: pal.text, displayColor: pal.text),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.navy,
          foregroundColor: Colors.white,
          minimumSize: const Size.fromHeight(54),
          textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
    );
  }

  static ThemeData get light => _base(Pal.light, Brightness.light);
  static ThemeData get dark => _base(Pal.dark, Brightness.dark);
}
