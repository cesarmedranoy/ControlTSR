import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hive_flutter/hive_flutter.dart';

import 'core/theme/app_theme.dart';
import 'core/services/sync_queue.dart';
import 'data/repositories/auth_repository.dart';
import 'blocs/auth/auth_bloc.dart';
import 'blocs/auth/auth_event.dart';
import 'blocs/auth/auth_state.dart';
import 'blocs/tema/tema_cubit.dart';
import 'presentation/screens/auth/login_screen.dart';
import 'presentation/screens/auth/otp_screen.dart';
import 'presentation/screens/main_shell.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // RF-05 / RNF-09: caché local para operar sin conexión + config del tema.
  await Hive.initFlutter();
  await SyncQueue.init();
  await Hive.openBox('config');
  runApp(const ControlTsrApp());
}

class ControlTsrApp extends StatelessWidget {
  const ControlTsrApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider(create: (_) => TemaCubit()),
        BlocProvider(
            create: (_) => AuthBloc(repo: AuthRepository())..add(const AuthIniciar())),
      ],
      child: BlocBuilder<TemaCubit, ThemeMode>(
        builder: (context, modo) {
          return MaterialApp(
            title: 'ControlTSR',
            debugShowCheckedModeBanner: false,
            theme: AppTheme.light,
            darkTheme: AppTheme.dark,
            themeMode: modo,
            home: const _AuthGate(),
          );
        },
      ),
    );
  }
}

/// Decide qué pantalla mostrar según la fase de autenticación (RF-01).
class _AuthGate extends StatelessWidget {
  const _AuthGate();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, auth) {
        switch (auth.fase) {
          case AuthFase.desconocido:
            return const Scaffold(
                body: Center(child: CircularProgressIndicator()));
          case AuthFase.ingresoPlaca:
            return const LoginScreen();
          case AuthFase.ingresoOtp:
            return const OtpScreen();
          case AuthFase.autenticado:
            final s = auth.sesion!;
            return MainShell(key: ValueKey('shell_${s.placa}_${s.rol}'), sesion: s);
        }
      },
    );
  }
}
