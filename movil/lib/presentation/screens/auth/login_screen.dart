import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../blocs/auth/auth_bloc.dart';
import '../../../blocs/auth/auth_event.dart';
import '../../../blocs/auth/auth_state.dart';

/// RF-01 — Paso 1: ingresar placa y rol para recibir el OTP.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _placaCtrl = TextEditingController();
  String _rol = 'chofer';

  @override
  void initState() {
    super.initState();
    // Aviso que llega junto con la pantalla (p. ej. sesión cerrada por la oficina).
    final error = context.read<AuthBloc>().state.error;
    if (error != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(error), backgroundColor: AppColors.error),
        );
      });
    }
  }

  @override
  void dispose() {
    _placaCtrl.dispose();
    super.dispose();
  }

  void _solicitar() {
    final placa = _placaCtrl.text.trim().toUpperCase();
    if (placa.length < 6) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Ingresa una placa válida (ej. B2V826).')),
      );
      return;
    }
    context.read<AuthBloc>().add(AuthSolicitarOtp(placa: placa, rol: _rol));
  }

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Scaffold(
      backgroundColor: pal.bg,
      body: SafeArea(
        child: BlocListener<AuthBloc, AuthState>(
          listenWhen: (a, b) => a.error != b.error && b.error != null,
          listener: (c, s) => ScaffoldMessenger.of(c)
            ..hideCurrentSnackBar()
            ..showSnackBar(SnackBar(
              content: Text(s.error!),
              backgroundColor: AppColors.error,
            )),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SizedBox(height: 40),
                Center(
                  child: ClipOval(
                    child: Image.asset(
                      'assets/sisterna.png',
                      width: 120,
                      height: 120,
                      fit: BoxFit.cover,
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                Text(
                  'ControlTSR',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 30,
                    fontWeight: FontWeight.w900,
                    color: pal.text,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Ingresa con la placa de tu cisterna',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: pal.textSec, fontSize: 15),
                ),
                const SizedBox(height: 36),
                const Text('Placa',
                    style: TextStyle(
                        fontWeight: FontWeight.w700, fontSize: 15)),
                const SizedBox(height: 8),
                TextField(
                  controller: _placaCtrl,
                  textCapitalization: TextCapitalization.characters,
                  inputFormatters: [
                    UpperCaseFormatter(),
                    LengthLimitingTextInputFormatter(7),
                  ],
                  style: const TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 4),
                  textAlign: TextAlign.center,
                  decoration: InputDecoration(
                    hintText: 'B2V826',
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
                const SizedBox(height: 24),
                const Text('Soy',
                    style: TextStyle(
                        fontWeight: FontWeight.w700, fontSize: 15)),
                const SizedBox(height: 8),
                Row(
                  children: [
                    _rolBtn('chofer', 'Chofer', Icons.airline_seat_recline_normal),
                    const SizedBox(width: 12),
                    _rolBtn('ayudante', 'Ayudante', Icons.people),
                  ],
                ),
                const SizedBox(height: 32),
                BlocBuilder<AuthBloc, AuthState>(
                  builder: (context, state) {
                    return ElevatedButton(
                      onPressed: state.cargando ? null : _solicitar,
                      child: state.cargando
                          ? const SizedBox(
                              width: 24,
                              height: 24,
                              child: CircularProgressIndicator(
                                  color: Colors.white, strokeWidth: 2.5),
                            )
                          : const Text('Recibir código por WhatsApp'),
                    );
                  },
                ),
                const SizedBox(height: 16),
                Text(
                  'Te enviaremos un código de un solo uso a tu WhatsApp.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: pal.textMuted, fontSize: 13),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _rolBtn(String value, String label, IconData icon) {
    final selected = _rol == value;
    final pal = context.pal;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _rol = value),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 18),
          decoration: BoxDecoration(
            color: selected ? AppColors.navy : pal.card,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: selected ? AppColors.navy : pal.border,
              width: 2,
            ),
          ),
          child: Column(
            children: [
              Icon(icon,
                  color: selected ? Colors.white : pal.textSec, size: 28),
              const SizedBox(height: 6),
              Text(
                label,
                style: TextStyle(
                  color: selected ? Colors.white : pal.text,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Convierte la entrada a mayúsculas en vivo (las placas son en mayúscula).
class UpperCaseFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    return newValue.copyWith(text: newValue.text.toUpperCase());
  }
}
