import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

import '../../../dev/support/gallery_fonts.dart';

/// L'échelle au texte agrandi : le libellé tient dans son fond, et le trait
/// garde la longueur mesurée au sol (docs/LEDGER_*.md MOB-303).
void main() {
  setUpAll(loadGalleryFonts);

  const double maxScale = 53 / 17;

  Future<void> pump(WidgetTester tester, double scale, double width) =>
      tester.pumpWidget(
        MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: MediaQuery.withClampedTextScaling(
            minScaleFactor: scale,
            maxScaleFactor: scale,
            child: Scaffold(
              body: Align(
                alignment: Alignment.bottomLeft,
                child: PdlMapScaleRuler(label: '2 km', width: width),
              ),
            ),
          ),
        ),
      );

  final Finder ruler = find.byType(PdlMapScaleRuler);
  final Finder line = find.byKey(PdlMapScaleRuler.lineKey);

  double labelWidth(WidgetTester tester) => tester
      .renderObject<RenderParagraph>(find.text('2 km'))
      .getMaxIntrinsicWidth(double.infinity);

  for (final double width in <double>[40, 72.5, 100]) {
    testWidgets('texte maximal, barre de $width px : le libellé dans son fond, '
        'le trait exact', (WidgetTester tester) async {
      await pump(tester, maxScale, width);
      expect(tester.takeException(), isNull);
      expect(tester.getSize(line).width, width);
      final Rect background = tester.getRect(ruler);
      final Rect text = tester.getRect(find.text('2 km'));
      expect(text.width, greaterThanOrEqualTo(labelWidth(tester) - 0.01));
      expect(background.contains(text.topLeft), isTrue);
      expect(background.right, greaterThanOrEqualTo(text.right));
      expect(background.bottom, greaterThanOrEqualTo(text.bottom));
    });
  }

  testWidgets('texte normal : le libellé dans la barre, même trop court', (
    WidgetTester tester,
  ) async {
    for (final double width in <double>[20, 72.5]) {
      await pump(tester, 1, width);
      expect(tester.getSize(ruler).width, width);
      expect(tester.getRect(ruler), tester.getRect(line));
    }
  });
}
