import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/logging/client_error.dart';

/// The shape of `webview_flutter_wkwebview`'s `NSError`, which it does not export.
class _NSError {
  const _NSError(this.code, this.domain, this.userInfo);

  final int code;
  final String domain;
  final Map<String, Object?> userInfo;
}

// docs/LEDGER_*.md MOB-221
void main() {
  test('a WebView failure on iOS says the JavaScript error', () {
    final PlatformException error = PlatformException(
      code: 'FWFEvaluateJavaScriptError',
      message: 'Failed evaluating JavaScript.',
      details: const _NSError(4, 'WKErrorDomain', <String, Object?>{
        'NSLocalizedDescription': 'A JavaScript exception occurred',
        'WKJavaScriptExceptionMessage':
            "ReferenceError: Can't find variable: pedalons",
        'WKJavaScriptExceptionLineNumber': 1,
      }),
    );
    expect(
      describeError(error),
      'FWFEvaluateJavaScriptError: Failed evaluating JavaScript. '
      "(WKErrorDomain 4, ReferenceError: Can't find variable: pedalons, line 1)",
    );
  });

  test('any other PlatformException keeps its own text', () {
    for (final Object? details in <Object?>[null, 'detail', 3, Object()]) {
      final PlatformException error = PlatformException(
        code: 'x',
        details: details,
      );
      expect(describeError(error), error.toString());
    }
  });
}
