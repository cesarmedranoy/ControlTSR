import 'package:flutter_test/flutter_test.dart';

import 'package:movil/blocs/auth/auth_state.dart';
import 'package:movil/blocs/nuevo_viaje/nuevo_viaje_bloc.dart';
import 'package:movil/core/network/api_client.dart';
import 'package:movil/presentation/screens/auth/login_screen.dart';

void main() {
  group('Login (HU-01)', () {
    test('la placa se pasa a mayúsculas mientras se escribe', () {
      final r = UpperCaseFormatter().formatEditUpdate(
        TextEditingValue.empty,
        const TextEditingValue(text: 'b2v826'),
      );
      expect(r.text, 'B2V826');
    });
  });

  group('Código de acceso (HU-02)', () {
    test('cada reenvío incrementa el contador para avisar al usuario', () {
      const inicial = AuthState(fase: AuthFase.ingresoOtp, placa: 'B2V826', rol: 'chofer');
      final uno = inicial.copyWith(reenviado: true);
      final dos = uno.copyWith(reenviado: true);
      expect(uno.reenvios, 1);
      expect(dos.reenvios, 2);
      expect(dos.copyWith().reenvios, 2, reason: 'otros cambios no reinician el contador');
    });

    test('un error nuevo reemplaza al anterior y se limpia al reintentar', () {
      final conError = const AuthState().copyWith(error: 'Código incorrecto');
      expect(conError.error, 'Código incorrecto');
      expect(conError.copyWith(cargando: true).error, isNull);
    });
  });

  group('Nuevo viaje (HU-05)', () {
    test('la hora corregida viaja con el evento de registro', () {
      final hora = DateTime(2026, 11, 3, 5, 30);
      final e = NuevoViajeRegistrar(origen: 'Surtidor', inicio: hora);
      expect(e.inicio, hora);
      expect(e, NuevoViajeRegistrar(origen: 'Surtidor', inicio: hora));
    });
  });

  group('API', () {
    test('ApiException expone el mensaje legible para el usuario', () {
      final e = ApiException('Sesión inválida', statusCode: 401);
      expect(e.toString(), 'Sesión inválida');
      expect(e.statusCode, 401);
    });
  });
}
