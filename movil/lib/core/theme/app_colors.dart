import 'package:flutter/material.dart';

/// Paleta de ControlTSR. Alto contraste y colores legibles para usuarios
/// adultos con poca experiencia tecnológica (RNF-13, RNF-17).
class AppColors {
  AppColors._();

  static const Color primary = Color(0xFF2F6FED); // azul de acción (igual al panel web)
  static const Color primaryDark = Color(0xFF2D46B0);
  static const Color primaryLight = Color(0xFF5E78E2);

  static const Color accent = Color(0xFFF26522);

  // Paleta corporativa (navy)
  static const Color navy = Color(0xFF1B2A4A); // azul marino de la marca (como el panel web)
  static const Color navySoft = Color(0xFF27395E);
  static const Color agua = Color(0xFF0891B2); // celeste: agua y origen
  static const Color cardBorder = Color(0xFFE9EBF0);

  static const Color background = Color(0xFFF6F7F9);
  static const Color surface = Colors.white;

  static const Color textPrimary = Color(0xFF1F2937);
  static const Color textSecondary = Color(0xFF6B7280);
  static const Color textMuted = Color(0xFF9CA3AF);

  static const Color success = Color(0xFF10B981); // En Operación
  static const Color warning = Color(0xFFF59E0B); // En mantenimiento
  static const Color error = Color(0xFFEF4444);

  static const Color border = Color(0xFFE5E7EB);

  static const LinearGradient headerGradient = LinearGradient(
    colors: [Color(0xFF3B5BDB), Color(0xFF5E78E2)],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );
}
