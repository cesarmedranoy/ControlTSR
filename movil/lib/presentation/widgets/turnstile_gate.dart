import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../core/config/app_config.dart';
import 'turnstile_web_stub.dart'
    if (dart.library.js_interop) 'turnstile_web.dart';

/// Cloudflare Turnstile ("no soy un robot") para la app móvil.
///
/// Muestra el desafío en una hoja inferior y devuelve el token, que el backend
/// valida contra Cloudflare. El token es de un solo uso: hay que pedir uno
/// nuevo en cada solicitud de código (incluido el reenvío).
///
/// En Android/iOS usa un WebView; en Flutter web lo dibuja directo en la página.
/// Está desactivado si no se compila con `--dart-define=TURNSTILE_SITE_KEY=...`.
class TurnstileGate {
  TurnstileGate._();

  static bool get activo => AppConfig.turnstileSiteKey.isNotEmpty;

  /// Devuelve el token, o `null` si está desactivado o el usuario cerró la hoja.
  static Future<String?> obtenerToken(BuildContext context) async {
    if (!activo) return null;
    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _TurnstileSheet(),
    );
  }
}

class _TurnstileSheet extends StatefulWidget {
  const _TurnstileSheet();

  @override
  State<_TurnstileSheet> createState() => _TurnstileSheetState();
}

class _TurnstileSheetState extends State<_TurnstileSheet> {
  WebViewController? _controller;
  String? _error;

  void _listo(String token) {
    if (mounted) Navigator.of(context).pop(token);
  }

  void _fallo() {
    if (mounted) {
      setState(() => _error = 'No se pudo verificar. Inténtalo de nuevo.');
    }
  }

  @override
  void initState() {
    super.initState();
    if (kIsWeb) return;
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.transparent)
      ..addJavaScriptChannel(
        'Turnstile',
        onMessageReceived: (msg) {
          final m = msg.message;
          if (m.startsWith('ok:')) {
            _listo(m.substring(3));
          } else {
            _fallo();
          }
        },
      )
      ..loadHtmlString(_html(), baseUrl: AppConfig.turnstileBaseUrl);
  }

  String _html() {
    // La site key es pública; se filtra por seguridad antes de insertarla.
    final key = AppConfig.turnstileSiteKey.replaceAll(RegExp(r'[^\w-]'), '');
    return '''
<!doctype html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTs" async defer></script>
<style>html,body{margin:0;height:100%;display:flex;align-items:center;justify-content:center;background:transparent}</style>
</head><body><div id="w"></div>
<script>
function onTs(){
  turnstile.render('#w',{
    sitekey:'$key',
    callback:function(t){Turnstile.postMessage('ok:'+t)},
    'error-callback':function(c){Turnstile.postMessage('err:'+c)},
    'expired-callback':function(){Turnstile.postMessage('err:expired')}
  });
}
</script></body></html>
''';
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Verificación de seguridad',
              style: TextStyle(fontSize: 19, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            const Text(
              'Confirma que no eres un robot para continuar.',
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            SizedBox(
              height: 90,
              width: 300,
              child: _controller == null
                  ? turnstileWeb(
                      siteKey: AppConfig.turnstileSiteKey,
                      onToken: _listo,
                      onError: _fallo,
                    )
                  : WebViewWidget(controller: _controller!),
            ),
            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(_error!, style: const TextStyle(color: Colors.red)),
            ],
          ],
        ),
      ),
    );
  }
}
