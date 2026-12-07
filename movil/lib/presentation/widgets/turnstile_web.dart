import 'dart:async';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

@JS('turnstile')
external JSObject? get _turnstile;

const _scriptId = 'cf-turnstile-script';
const _scriptSrc =
    'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/// Widget de Turnstile para Flutter web: se dibuja directo en la página.
Widget turnstileWeb({
  required String siteKey,
  required ValueChanged<String> onToken,
  required VoidCallback onError,
}) {
  return HtmlElementView.fromTagName(
    tagName: 'div',
    onElementCreated: (element) =>
        _dibujar(element as web.HTMLElement, siteKey, onToken, onError),
  );
}

void _dibujar(
  web.HTMLElement caja,
  String siteKey,
  ValueChanged<String> onToken,
  VoidCallback onError,
) {
  if (web.document.getElementById(_scriptId) == null) {
    final script = web.HTMLScriptElement()
      ..id = _scriptId
      ..src = _scriptSrc
      ..async = true;
    web.document.head!.appendChild(script);
  }

  // Espera a que cargue el script y a que la caja esté en la página.
  var intentos = 0;
  Timer.periodic(const Duration(milliseconds: 100), (timer) {
    final api = _turnstile;
    if (api == null || !caja.isConnected) {
      if (++intentos >= 100) {
        timer.cancel();
        onError();
      }
      return;
    }
    timer.cancel();
    final opciones = JSObject()
      ..setProperty('sitekey'.toJS, siteKey.toJS)
      ..setProperty('callback'.toJS, ((JSString t) => onToken(t.toDart)).toJS)
      ..setProperty('error-callback'.toJS, ((JSAny? _) => onError()).toJS)
      ..setProperty('expired-callback'.toJS, (() => onError()).toJS);
    api.callMethod('render'.toJS, caja, opciones);
  });
}
