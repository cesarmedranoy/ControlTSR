import 'dart:typed_data';

import 'package:image/image.dart' as img;

/// Comprime y redimensiona una foto antes de subirla (RNF-07).
///
/// `image_picker` NO aplica `imageQuality`/`maxWidth` en Flutter web (devuelve
/// la imagen original full-size), así que la compresión se hace aquí para TODAS
/// las plataformas. Reduce una foto de varios MB a ~150-300 KB, que es lo que
/// hace que la subida pase de "1 minuto" a un par de segundos.
///
/// Si algo falla, devuelve la imagen original (nunca bloquea la captura).
Uint8List comprimirImagen(
  Uint8List original, {
  int maxAncho = 1280,
  int calidad = 60,
}) {
  try {
    var im = img.decodeImage(original);
    if (im == null) return original;
    // Respeta la rotación EXIF de la cámara para que no quede volteada.
    im = img.bakeOrientation(im);
    if (im.width > maxAncho) {
      im = img.copyResize(im, width: maxAncho);
    }
    final jpg = img.encodeJpg(im, quality: calidad);
    // Usa el resultado solo si de verdad pesa menos (evita reencodes inútiles).
    return jpg.length < original.length ? jpg : original;
  } catch (_) {
    return original;
  }
}
