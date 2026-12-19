import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

/// Un mot n'est jamais coupé en son milieu dans un [PdlSegmented] : à la plus
/// grande taille de texte d'iOS, le choix des unités se lisait « Metri / c »,
/// « Impe / rial » (docs/LEDGER_*.md MOB-246). Quand les mots ne
/// tiennent plus côte à côte, les segments passent l'un sous l'autre.
void main() {
  const List<PdlSegment<String>> units = <PdlSegment<String>>[
    PdlSegment<String>(value: 'metric', label: 'Metric'),
    PdlSegment<String>(value: 'imperial', label: 'Imperial'),
    PdlSegment<String>(value: 'uk', label: 'UK'),
  ];

  Future<void> pump(WidgetTester tester, double scale) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: MediaQuery(
          data: MediaQueryData(textScaler: TextScaler.linear(scale)),
          child: Scaffold(
            body: Align(
              alignment: Alignment.topLeft,
              child: SizedBox(
                width: 440,
                child: PdlSegmented<String>(
                  segments: units,
                  value: 'uk',
                  onChanged: (_) {},
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Rect segment(WidgetTester tester, String label) => tester.getRect(
    find.ancestor(of: find.text(label), matching: find.byType(GestureDetector)),
  );

  testWidgets('côte à côte, en parts égales, à la taille de texte normale', (
    WidgetTester tester,
  ) async {
    await pump(tester, 1);

    final Rect metric = segment(tester, 'Metric');
    final Rect imperial = segment(tester, 'Imperial');
    final Rect uk = segment(tester, 'UK');
    expect(metric.top, imperial.top);
    expect(imperial.top, uk.top);
    expect(metric.width, closeTo(uk.width, 0.5));
  });

  testWidgets('l\'un sous l\'autre quand les mots ne tiennent plus côte à '
      'côte, chacun sur une ligne', (WidgetTester tester) async {
    await pump(tester, 3.1);

    final Rect metric = segment(tester, 'Metric');
    final Rect imperial = segment(tester, 'Imperial');
    final Rect uk = segment(tester, 'UK');
    expect(imperial.top, greaterThan(metric.bottom - 1));
    expect(uk.top, greaterThan(imperial.bottom - 1));
    // Toute la largeur, et un libellé sur une seule ligne : pas de mot coupé.
    expect(metric.width, greaterThan(300));
    final double line = tester.getSize(find.text('UK')).height;
    expect(tester.getSize(find.text('Imperial')).height, line);
    expect(tester.takeException(), isNull);
  });

  testWidgets('les parts suivent les libellés avant d\'empiler', (
    WidgetTester tester,
  ) async {
    // Assez grand pour qu'« Imperial » déborde un tiers de la largeur, pas
    // assez pour que les trois mots ne tiennent plus côte à côte.
    await pump(tester, 1.5);

    final Rect metric = segment(tester, 'Metric');
    final Rect imperial = segment(tester, 'Imperial');
    final Rect uk = segment(tester, 'UK');
    expect(metric.top, uk.top);
    expect(imperial.width, greaterThan(uk.width));
    final double line = tester.getSize(find.text('UK')).height;
    expect(tester.getSize(find.text('Imperial')).height, line);
  });
}
