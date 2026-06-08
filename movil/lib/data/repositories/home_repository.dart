import '../../core/network/api_client.dart';
import '../models/home_data.dart';

/// Datos de la pantalla principal (RF-02), vía el backend Next.js.
class HomeRepository {
  HomeRepository({ApiClient? api}) : _api = api ?? ApiClient();
  final ApiClient _api;

  Future<HomeData> cargar(String token) async {
    final json = await _api.getJson('/api/home', token: token);
    return HomeData.fromJson(json);
  }
}
