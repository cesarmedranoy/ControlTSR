import 'package:connectivity_plus/connectivity_plus.dart';

/// Detecta si hay conexión a internet y notifica los cambios (RF-05 / RNF-09).
class ConnectivityService {
  final Connectivity _conn = Connectivity();

  Future<bool> estaOnline() async {
    final r = await _conn.checkConnectivity();
    return !r.contains(ConnectivityResult.none);
  }

  /// Emite true al recuperar conexión y false al perderla.
  Stream<bool> get onlineStream => _conn.onConnectivityChanged
      .map((r) => !r.contains(ConnectivityResult.none))
      .distinct();
}
