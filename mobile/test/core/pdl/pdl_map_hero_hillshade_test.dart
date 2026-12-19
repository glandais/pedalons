import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

/// L'interrupteur « Ombrage » : grisé, avec sa phrase, quand le fond dessine
/// déjà son relief (BRAND-12).
void main() {
  const PdlMapHeroLabels labels = PdlMapHeroLabels(
    enterFullscreen: 'Plein écran',
    exitFullscreen: 'Quitter le plein écran',
    chooseBackground: 'Choisir le fond',
    backgroundSheetTitle: 'Fond de carte',
    hillshade: 'Ombrage du relief',
  );

  Widget host({String? hint, required List<bool> calls}) => MaterialApp(
    theme: PedalonsTheme.build(Brightness.light),
    home: Scaffold(
      body: PdlMapHero(
        tone: MapTone.light,
        labels: labels,
        showFullscreenButton: false,
        hillshadeEnabled: true,
        onHillshadeChanged: calls.add,
        hillshadeHint: hint,
        mapBuilder: (BuildContext context) => const SizedBox.shrink(),
      ),
    ),
  );

  Finder row() => find.byKey(const ValueKey<String>('pdlMapHeroHillshade'));

  testWidgets('avec une phrase : grisé, à sa valeur, sans effet au tap', (
    WidgetTester tester,
  ) async {
    final List<bool> calls = <bool>[];
    await tester.pumpWidget(
      host(hint: 'Relief déjà dessiné sur cette carte', calls: calls),
    );
    await tester.tap(find.bySemanticsLabel('Choisir le fond'));
    await tester.pumpAndSettle();

    expect(find.text('Ombrage du relief'), findsOneWidget);
    expect(find.text('Relief déjà dessiné sur cette carte'), findsOneWidget);
    final PdlSwitch sw = tester.widget<PdlSwitch>(
      find.descendant(of: row(), matching: find.byType(PdlSwitch)),
    );
    expect(sw.value, isTrue);
    expect(sw.onChanged, isNull);

    await tester.tap(find.text('Ombrage du relief'));
    await tester.pumpAndSettle();
    expect(calls, isEmpty);
  });

  testWidgets('sans phrase : le tap bascule', (WidgetTester tester) async {
    final List<bool> calls = <bool>[];
    await tester.pumpWidget(host(calls: calls));
    await tester.tap(find.bySemanticsLabel('Choisir le fond'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Ombrage du relief'));
    await tester.pumpAndSettle();
    expect(calls, <bool>[false]);
  });
}
