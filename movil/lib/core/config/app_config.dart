/// Configuración global de la app móvil.
///
/// La app es SOLO frontend: toda la lógica vive en el backend Next.js, al que
/// se accede por HTTP. Aquí se define la URL base de ese backend y la sesión
/// activa (placa + rol) que normalmente vendría del login (RF-01).
class AppConfig {
  AppConfig._();

  /// URL base del backend Next.js (panel_web/app/api).
  ///
  /// Se puede sobreescribir al compilar con:
  ///   flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
  ///
  /// Por defecto apunta a localhost (web/escritorio). En el emulador Android
  /// usar 10.0.2.2, y en un dispositivo físico la IP de la PC en la LAN.
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3000',
  );

  /// Cloudflare Turnstile (anti-bots). Vacío = desactivado.
  ///   --dart-define=TURNSTILE_SITE_KEY=0x4AAAA...
  ///   --dart-define=TURNSTILE_BASE_URL=https://tu-dominio.com  (debe estar en
  ///   los dominios permitidos del widget en Cloudflare)
  static const String turnstileSiteKey =
      String.fromEnvironment("TURNSTILE_SITE_KEY", defaultValue: "");
  static const String turnstileBaseUrl = String.fromEnvironment(
    "TURNSTILE_BASE_URL",
    defaultValue: "https://localhost",
  );

  /// Sesión de desarrollo mientras el login (RF-01) no esté integrado.
  /// Una vez exista el login, estos valores saldrán del JWT de la sesión.
  static const String placaDev = String.fromEnvironment(
    'PLACA_DEV',
    defaultValue: 'B2V826',
  );
  static const String rolDev = String.fromEnvironment(
    'ROL_DEV',
    defaultValue: 'chofer',
  );
}
