import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/ui.dart';
import '../../../blocs/auth/auth_bloc.dart';
import '../../../blocs/auth/auth_event.dart';
import '../../../blocs/auth/auth_state.dart';
import '../../widgets/turnstile_gate.dart';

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

  Future<void> _solicitar() async {
    final placa = _placaCtrl.text.trim().toUpperCase();
    if (placa.length < 6) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Ingresa una placa válida (ej. B2V826).')),
      );
      return;
    }
    // Cloudflare Turnstile: si está activo, hay que resolver el desafío.
    final token = await TurnstileGate.obtenerToken(context);
    if (!mounted) return;
    if (TurnstileGate.activo && token == null) return;
    context
        .read<AuthBloc>()
        .add(AuthSolicitarOtp(placa: placa, rol: _rol, turnstileToken: token));
  }

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    return Scaffold(
      backgroundColor: pal.bg,
      body: BlocListener<AuthBloc, AuthState>(
        listenWhen: (a, b) => a.error != b.error && b.error != null,
        listener: (c, s) => ScaffoldMessenger.of(c)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(content: Text(s.error!), backgroundColor: AppColors.error),
          ),
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: EdgeInsets.fromLTRB(
                  24,
                  MediaQuery.paddingOf(context).top + 36,
                  24,
                  64,
                ),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [pal.headerA, pal.headerB],
                  ),
                  borderRadius: const BorderRadius.vertical(
                    bottom: Radius.circular(32),
                  ),
                ),
                child: Column(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: Colors.white,
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.25),
                            blurRadius: 18,
                            offset: const Offset(0, 8),
                          ),
                        ],
                      ),
                      child: ClipOval(
                        child: Image.asset(
                          'assets/sisterna.png',
                          width: 96,
                          height: 96,
                          fit: BoxFit.cover,
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(
                            text: 'Control',
                            style: TextStyle(color: Colors.white),
                          ),
                          TextSpan(
                            text: 'TSR',
                            style: TextStyle(color: AppColors.accent),
                          ),
                        ],
                      ),
                      style: TextStyle(
                        fontSize: 32,
                        fontWeight: FontWeight.w900,
                        letterSpacing: -0.5,
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Transportes y Servicios Rafael',
                      style: TextStyle(
                        color: Color(0xFFB9C2D6),
                        fontSize: 16.5,
                      ),
                    ),
                  ],
                ),
              ),
              Transform.translate(
                offset: const Offset(0, -40),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 18),
                  child: AppCard(
                    padding: const EdgeInsets.fromLTRB(20, 22, 20, 20),
                    radius: 20,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Ingresa a tu cuenta',
                          style: TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: pal.text,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Usa la placa de tu cisterna y elige tu rol.',
                          style: TextStyle(color: pal.textSec, fontSize: 16.5),
                        ),
                        const SizedBox(height: 20),
                        ..._formulario(pal),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _formulario(Pal pal) {
    return [
      const Text(
        'Placa',
        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 18),
      ),
      const SizedBox(height: 8),
      TextField(
        controller: _placaCtrl,
        textCapitalization: TextCapitalization.characters,
        inputFormatters: [
          UpperCaseFormatter(),
          LengthLimitingTextInputFormatter(7),
        ],
        style: const TextStyle(
          fontSize: 27,
          fontWeight: FontWeight.w800,
          letterSpacing: 4,
        ),
        textAlign: TextAlign.center,
        decoration: InputDecoration(
          hintText: 'B2V826',
          hintStyle: TextStyle(color: pal.textMuted.withValues(alpha: 0.6)),
          filled: true,
          fillColor: pal.field,
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(color: pal.border),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(color: pal.border),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: AppColors.accent, width: 2),
          ),
          contentPadding: const EdgeInsets.symmetric(vertical: 18),
        ),
      ),
      const SizedBox(height: 24),
      const Text(
        'Soy',
        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 18),
      ),
      const SizedBox(height: 8),
      Row(
        children: [
          _rolBtn('chofer', 'Chofer', AppIcons.chofer),
          const SizedBox(width: 12),
          _rolBtn('ayudante', 'Ayudante', AppIcons.ayudante),
        ],
      ),
      const SizedBox(height: 24),
      BlocBuilder<AuthBloc, AuthState>(
        builder: (context, state) {
          return ElevatedButton(
            onPressed: state.cargando ? null : _solicitar,
            child: state.cargando
                ? const SizedBox(
                    width: 24,
                    height: 24,
                    child: CircularProgressIndicator(
                      color: Colors.white,
                      strokeWidth: 2.5,
                    ),
                  )
                : const Text('Recibir código por WhatsApp'),
          );
        },
      ),
      const SizedBox(height: 14),
      Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(AppIcons.candado, size: 14, color: pal.textMuted),
          const SizedBox(width: 5),
          Flexible(
            child: Text(
              'Te enviaremos un código de un solo uso a tu WhatsApp.',
              textAlign: TextAlign.center,
              style: TextStyle(color: pal.textMuted, fontSize: 15.5),
            ),
          ),
        ],
      ),
    ];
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
            color: selected ? AppColors.navy : pal.field,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: selected ? AppColors.navy : pal.border,
              width: 2,
            ),
          ),
          child: Column(
            children: [
              Icon(
                icon,
                color: selected ? Colors.white : pal.textSec,
                size: 28,
              ),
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
