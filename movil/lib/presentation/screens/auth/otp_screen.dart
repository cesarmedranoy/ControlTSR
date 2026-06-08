import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../blocs/auth/auth_bloc.dart';
import '../../../blocs/auth/auth_event.dart';
import '../../../blocs/auth/auth_state.dart';

/// RF-01 — Paso 2: ingresar el código OTP recibido por WhatsApp.
class OtpScreen extends StatefulWidget {
  const OtpScreen({super.key});
  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  final _codigoCtrl = TextEditingController();

  @override
  void dispose() {
    _codigoCtrl.dispose();
    super.dispose();
  }

  void _verificar() {
    final codigo = _codigoCtrl.text.trim();
    if (codigo.length != 6) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('El código tiene 6 dígitos.')),
      );
      return;
    }
    context.read<AuthBloc>().add(AuthVerificarOtp(codigo));
  }

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Scaffold(
      backgroundColor: pal.bg,
      appBar: AppBar(
        backgroundColor: pal.bg,
        elevation: 0,
        foregroundColor: pal.text,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => context.read<AuthBloc>().add(const AuthVolverAInicio()),
        ),
      ),
      body: SafeArea(
        child: BlocConsumer<AuthBloc, AuthState>(
          listenWhen: (a, b) => a.error != b.error && b.error != null,
          listener: (c, s) => ScaffoldMessenger.of(c)
            ..hideCurrentSnackBar()
            ..showSnackBar(SnackBar(
              content: Text(s.error!),
              backgroundColor: AppColors.error,
            )),
          builder: (context, state) {
            return SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const SizedBox(height: 12),
                  Icon(Icons.sms, size: 56, color: pal.brand),
                  const SizedBox(height: 20),
                  Text(
                    'Verifica tu código',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                        fontSize: 26,
                        fontWeight: FontWeight.w900,
                        color: pal.text),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Enviamos un código a tu WhatsApp para la placa '
                    '${state.placa ?? ''} (${state.rol ?? ''}).',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: pal.textSec, fontSize: 15),
                  ),
                  const SizedBox(height: 32),
                  TextField(
                    controller: _codigoCtrl,
                    keyboardType: TextInputType.number,
                    inputFormatters: [
                      FilteringTextInputFormatter.digitsOnly,
                      LengthLimitingTextInputFormatter(6),
                    ],
                    style: const TextStyle(
                        fontSize: 32,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 12),
                    textAlign: TextAlign.center,
                    decoration: InputDecoration(
                      hintText: '••••••',
                      filled: true,
                      fillColor: pal.card,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                        borderSide: BorderSide(color: pal.border),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                        borderSide: BorderSide(color: pal.border),
                      ),
                      contentPadding: const EdgeInsets.symmetric(vertical: 18),
                    ),
                  ),
                  // Pista de desarrollo: muestra el código cuando el backend lo expone.
                  if (state.devCodigo != null) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppColors.warning.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        'Modo prueba — código: ${state.devCodigo}',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                            color: AppColors.warning,
                            fontWeight: FontWeight.w700),
                      ),
                    ),
                  ],
                  const SizedBox(height: 28),
                  ElevatedButton(
                    onPressed: state.cargando ? null : _verificar,
                    child: state.cargando
                        ? const SizedBox(
                            width: 24,
                            height: 24,
                            child: CircularProgressIndicator(
                                color: Colors.white, strokeWidth: 2.5),
                          )
                        : const Text('Ingresar'),
                  ),
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: () =>
                        context.read<AuthBloc>().add(const AuthVolverAInicio()),
                    child: const Text('Cambiar placa'),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
