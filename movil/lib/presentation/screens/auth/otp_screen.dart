import 'dart:async';

import 'package:flutter/material.dart';
import 'package:movil/core/theme/app_icons.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../blocs/auth/auth_bloc.dart';
import '../../../blocs/auth/auth_event.dart';
import '../../../blocs/auth/auth_state.dart';
import '../../widgets/turnstile_gate.dart';

/// RF-01 / HU-02 — Paso 2: ingresar el código de 6 dígitos recibido por WhatsApp.
class OtpScreen extends StatefulWidget {
  const OtpScreen({super.key});
  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  static const _largo = 6;
  static const _esperaReenvio = 60;

  final _codigoCtrl = TextEditingController();
  final _foco = FocusNode();
  Timer? _timer;
  int _segundos = _esperaReenvio;

  @override
  void initState() {
    super.initState();
    _iniciarEspera();
    WidgetsBinding.instance.addPostFrameCallback((_) => _foco.requestFocus());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _codigoCtrl.dispose();
    _foco.dispose();
    super.dispose();
  }

  void _iniciarEspera() {
    _timer?.cancel();
    setState(() => _segundos = _esperaReenvio);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return t.cancel();
      if (_segundos <= 1) t.cancel();
      setState(() => _segundos = _segundos > 0 ? _segundos - 1 : 0);
    });
  }

  void _verificar() {
    final codigo = _codigoCtrl.text.trim();
    if (codigo.length != _largo) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('El código tiene 6 dígitos.')),
      );
      return;
    }
    context.read<AuthBloc>().add(AuthVerificarOtp(codigo));
  }

  Future<void> _reenviar() async {
    final token = await TurnstileGate.obtenerToken(context);
    if (!mounted) return;
    if (TurnstileGate.activo && token == null) return;
    _codigoCtrl.clear();
    context.read<AuthBloc>().add(AuthReenviarOtp(turnstileToken: token));
    _iniciarEspera();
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
          icon: const Icon(AppIcons.atras),
          onPressed: () => context.read<AuthBloc>().add(const AuthVolverAInicio()),
        ),
      ),
      body: SafeArea(
        child: BlocConsumer<AuthBloc, AuthState>(
          listenWhen: (a, b) =>
              (a.error != b.error && b.error != null) || a.reenvios != b.reenvios,
          listener: (c, s) {
            final messenger = ScaffoldMessenger.of(c)..hideCurrentSnackBar();
            if (s.error != null) {
              _codigoCtrl.clear();
              setState(() {});
              messenger.showSnackBar(SnackBar(
                content: Text(s.error!),
                backgroundColor: AppColors.error,
              ));
            } else {
              messenger.showSnackBar(const SnackBar(
                content: Text('Te enviamos un código nuevo.'),
                backgroundColor: AppColors.success,
              ));
            }
          },
          builder: (context, state) {
            return SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const SizedBox(height: 12),
                  Icon(AppIcons.whatsapp, size: 56, color: pal.brand),
                  const SizedBox(height: 20),
                  Text(
                    'Verifica tu código',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                        fontSize: 29,
                        fontWeight: FontWeight.w900,
                        color: pal.text),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Enviamos un código a tu WhatsApp para la placa '
                    '${state.placa ?? ''} (${state.rol ?? ''}). Vence en 5 minutos.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: pal.textSec, fontSize: 18),
                  ),
                  const SizedBox(height: 32),
                  _CasillasCodigo(
                    controller: _codigoCtrl,
                    foco: _foco,
                    largo: _largo,
                    habilitado: !state.cargando,
                    onCambio: (v) {
                      setState(() {});
                      if (v.length == _largo) _verificar();
                    },
                  ),
                  // Pista de desarrollo: muestra el código cuando el backend lo expone.
                  if (state.devCodigo != null) ...[
                    const SizedBox(height: 16),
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
                  TextButton.icon(
                    onPressed: _segundos > 0 || state.cargando ? null : _reenviar,
                    icon: const Icon(AppIcons.recargar, size: 18),
                    label: Text(_segundos > 0
                        ? 'Reenviar código en $_segundos s'
                        : 'Reenviar código'),
                  ),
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

/// Seis casillas visibles sobre un único campo invisible: permite pegar el
/// código completo y borrar con el teclado sin manejar seis focos.
class _CasillasCodigo extends StatelessWidget {
  final TextEditingController controller;
  final FocusNode foco;
  final int largo;
  final bool habilitado;
  final ValueChanged<String> onCambio;

  const _CasillasCodigo({
    required this.controller,
    required this.foco,
    required this.largo,
    required this.habilitado,
    required this.onCambio,
  });

  @override
  Widget build(BuildContext context) {
    final pal = context.pal;
    final texto = controller.text;
    return GestureDetector(
      onTap: () => foco.requestFocus(),
      child: Stack(
        alignment: Alignment.center,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: List.generate(largo, (i) {
              final lleno = i < texto.length;
              final actual = i == texto.length && foco.hasFocus;
              return Container(
                width: 48,
                height: 58,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: pal.card,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: actual || lleno ? pal.brand : pal.border,
                    width: actual ? 2 : 1.2,
                  ),
                ),
                child: Text(
                  lleno ? texto[i] : '',
                  style: TextStyle(
                    fontSize: 29,
                    fontWeight: FontWeight.w800,
                    color: pal.text,
                  ),
                ),
              );
            }),
          ),
          Opacity(
            opacity: 0,
            child: TextField(
              controller: controller,
              focusNode: foco,
              enabled: habilitado,
              autofocus: true,
              keyboardType: TextInputType.number,
              autofillHints: const [AutofillHints.oneTimeCode],
              showCursor: false,
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(largo),
              ],
              onChanged: onCambio,
            ),
          ),
        ],
      ),
    );
  }
}
