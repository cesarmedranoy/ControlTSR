import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../../data/models/sesion.dart';

/// Persiste la sesión (token JWT + datos del usuario) entre aperturas de la app.
class SessionStore {
  static const _clave = 'sesion_controltsr';

  Future<void> guardar(Sesion sesion) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_clave, jsonEncode(sesion.toStorage()));
  }

  Future<Sesion?> cargar() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_clave);
    if (raw == null) return null;
    try {
      return Sesion.fromStorage(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  Future<void> limpiar() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_clave);
  }
}
