import 'package:flutter/widgets.dart';

/// En Android/iOS no se usa: allí el desafío va en un WebView.
Widget turnstileWeb({
  required String siteKey,
  required ValueChanged<String> onToken,
  required VoidCallback onError,
}) =>
    const SizedBox.shrink();
