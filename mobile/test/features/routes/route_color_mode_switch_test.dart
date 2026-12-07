import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/material.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_color_mode_switch.dart';

/// Les quatre modes d'une carte sur une ligne (ledger `MOB-223`), mesurés dans
/// la vraie police : celle des tests fait chaque lettre carrée.
void main() {
  setUpAll(() async {
    final FontLoader inter = FontLoader('Inter');
    for (final String weight in <String>[
      'Regular',
      'Medium',
      'SemiBold',
      'Bold',
    ]) {
      inter.addFont(rootBundle.load('assets/fonts/inter/Inter-$weight.ttf'));
    }
    await inter.load();
  });

  const List<String> labels = <String>[
    'Pente',
    'Revêtement',
    'Météo',
    'Difficulté',
  ];

  // Les marges du tiroir du plein écran, de part et d'autre de l'interrupteur.
  const double drawerMargins = 46;

  for (final Brightness brightness in Brightness.values) {
    for (final double screen in <double>[360, 375, 397]) {
      for (final double scale in <double>[1, 1.3]) {
        for (final String selected in <String>['Revêtement', 'Météo']) {
          testWidgets('${brightness.name}, $screen pt, texte × $scale, '
              '« $selected » choisi : aucun libellé ne se coupe', (
            WidgetTester tester,
          ) async {
            await tester.pumpWidget(
              MaterialApp(
                theme: PedalonsTheme.build(brightness),
                home: MediaQuery(
                  data: MediaQueryData(textScaler: TextScaler.linear(scale)),
                  child: Scaffold(
                    body: Align(
                      alignment: Alignment.topLeft,
                      child: SizedBox(
                        width: screen - drawerMargins,
                        child: MapColorModeSwitch<String>(
                          overMap: true,
                          semanticLabel: 'Colorer selon',
                          value: selected,
                          onChanged: (_) {},
                          options: <MapColorModeOption<String>>[
                            for (final String label in labels)
                              MapColorModeOption<String>(
                                key: ValueKey<String>(label),
                                value: label,
                                label: label,
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            );
            final double line = tester.getSize(find.text('Pente')).height;
            for (final String label in labels) {
              expect(
                tester.getSize(find.text(label)).height,
                line,
                reason: '« $label » passe sur deux lignes',
              );
              expect(
                tester.getSize(find.byKey(ValueKey<String>(label))).width,
                greaterThanOrEqualTo(PdlMetrics.tapTarget),
                reason: '« $label » est trop étroit pour le doigt',
              );
            }
          });
        }
      }
    }
  }
}
