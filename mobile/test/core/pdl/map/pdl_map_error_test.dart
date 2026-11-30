import 'package:flutter_test/flutter_test.dart';
import 'package:maplibre/maplibre.dart';
import 'package:pedalons/core/pdl/pdl.dart';

/// Les erreurs de MapLibre arrivent au journal (docs/LEDGER_*.md MOB-198).
void main() {
  tearDown(() => PdlMap.errorSink = null);

  test('une erreur de MapLibre part au puits, préfixée de sa nature', () {
    final List<String> received = <String>[];
    PdlMap.errorSink = received.add;

    PdlMap.reportError(
      const MapEventError(kind: MapErrorKind.render, message: 'GPU perdu'),
    );

    expect(received, <String>['render: GPU perdu']);
  });

  test('sans puits, rien ne lève', () {
    expect(
      () => PdlMap.reportError(
        const MapEventError(kind: MapErrorKind.style, message: 'HTTP 404'),
      ),
      returnsNormally,
    );
  });
}
