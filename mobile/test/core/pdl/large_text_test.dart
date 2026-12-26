import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

import '../../dev/support/gallery_fonts.dart';

/// La plus grande taille de texte d'iOS : le corps passe de 17 à 53 points.
const double _maxScale = 53 / 17;

/// Au texte maximal, la pastille et la pilule grandissent avec leur texte : 34
/// et 44 px sont des planchers (docs/LEDGER_*.md MOB-303).
void main() {
  setUpAll(loadGalleryFonts);

  Future<void> pump(WidgetTester tester, double scale, Widget child) =>
      tester.pumpWidget(
        MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: MediaQuery.withClampedTextScaling(
            minScaleFactor: scale,
            maxScaleFactor: scale,
            child: Scaffold(
              body: Align(alignment: Alignment.topLeft, child: child),
            ),
          ),
        ),
      );

  /// Le texte a la hauteur qu'il demande, et tient dans [pill].
  void expectWhole(WidgetTester tester, String label, Finder pill) {
    final RenderParagraph text = tester.renderObject(find.text(label));
    final double needed = text.getMaxIntrinsicHeight(text.size.width);
    expect(text.size.height, greaterThanOrEqualTo(needed - 0.01));
    final Rect inner = tester.getRect(find.text(label));
    final Rect outer = tester.getRect(pill);
    expect(outer.top, lessThanOrEqualTo(inner.top));
    expect(outer.bottom, greaterThanOrEqualTo(inner.bottom));
  }

  final Finder chipPill = find.descendant(
    of: find.byType(PdlChip),
    matching: find.byType(Container),
  );
  final Finder mapPill = find.descendant(
    of: find.byType(PdlMapPill),
    matching: find.byType(PdlBlurSurface),
  );

  testWidgets('PdlChip suit son texte', (WidgetTester tester) async {
    await pump(tester, _maxScale, PdlChip(label: 'Agenda', onTap: () {}));
    expectWhole(tester, 'Agenda', chipPill.first);
    // Rien de plus que la pastille : la chip ne s'étend pas dans son parent.
    expect(
      tester.getSize(find.byType(PdlChip)).height,
      tester.getSize(chipPill.first).height,
    );
  });

  testWidgets('PdlMapPill suit son texte', (WidgetTester tester) async {
    await pump(
      tester,
      _maxScale,
      PdlMapPill(label: 'Autour de moi', onPressed: () {}),
    );
    expectWhole(tester, 'Autour de moi', mapPill);
    expect(
      tester.getSize(find.byType(PdlMapPill)).height,
      tester.getSize(mapPill).height,
    );
  });

  testWidgets('texte normal : 34 px dans 44, et une cible de 44', (
    WidgetTester tester,
  ) async {
    await pump(tester, 1, PdlChip(label: 'Agenda', onTap: () {}));
    expect(tester.getSize(chipPill.first).height, PdlMetrics.chipVisual);
    expect(tester.getSize(find.byType(PdlChip)).height, PdlMetrics.tapTarget);
    await pump(tester, 1, PdlMapPill(label: 'Agenda', onPressed: () {}));
    expect(
      tester.getSize(find.byType(PdlMapPill)).height,
      PdlMetrics.tapTarget,
    );
  });
}
