import 'package:flutter_test/flutter_test.dart';
import 'package:maplibre/maplibre.dart';
import 'package:pedalons/core/pdl/pdl.dart';

/// Les erreurs de MapLibre arrivent au journal (docs/LEDGER_*.md MOB-198).
void main() {
  tearDown(() {
    PdlMap.errorSink = null;
    PdlMap.traceSink = null;
  });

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

  test('le journal du moteur : erreurs et avertissements au puits, '
      'les informations jetées', () {
    final List<String> received = <String>[];
    PdlMap.errorSink = received.add;

    for (final MapLogSeverity severity in MapLogSeverity.values) {
      PdlMap.reportLog(
        MapLogMessage(
          severity: severity,
          category: MapLogCategory.render,
          message: severity.name,
        ),
      );
    }

    expect(received, <String>['render: warning', 'render: error']);
  });

  test('sans puits, un message du moteur ne lève pas', () {
    expect(
      () => PdlMap.reportLog(
        const MapLogMessage(
          severity: MapLogSeverity.error,
          category: MapLogCategory.general,
          message: 'waking the map failed',
        ),
      ),
      returnsNormally,
    );
  });

  test('la pause et la reprise du rendu partent aux jalons', () {
    final List<String> traced = <String>[];
    PdlMap.traceSink = traced.add;

    PdlMap.reportRendering(const MapEventRenderingChanged(paused: true));
    PdlMap.reportRendering(const MapEventRenderingChanged(paused: false));
    PdlMap.trace('style chargé : https://tiles.example/route-fr.json');

    expect(traced, <String>[
      'rendu en pause',
      'rendu repris',
      'style chargé : https://tiles.example/route-fr.json',
    ]);
  });

  test('sans puits de jalons, rien ne lève', () {
    expect(
      () =>
          PdlMap.reportRendering(const MapEventRenderingChanged(paused: true)),
      returnsNormally,
    );
  });
}
