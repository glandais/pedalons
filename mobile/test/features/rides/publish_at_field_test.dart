import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/publish_at_field.dart';

import '../../support/localization.dart';

/// L'aide de la publication programmée ne contredit pas sa ligne (ledger
/// `MOB-212`).
void main() {
  setUpAll(loadTestTranslations);

  const String hint = 'Le brouillon sera publié automatiquement à cette date.';
  const String past = 'La date de publication doit être dans le futur';

  Future<void> pump(WidgetTester tester, DateTime? at, {bool valid = true}) =>
      tester.pumpWidget(
        MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: PublishAtField(
              rowKey: const ValueKey<String>('row'),
              publishAt: at,
              valid: valid,
              onTap: () {},
              onClear: () {},
            ),
          ),
        ),
      );

  testWidgets('« Publier à la main » : aucune aide', (
    WidgetTester tester,
  ) async {
    await pump(tester, null);
    expect(find.text('Publier à la main'), findsOneWidget);
    expect(find.text(hint), findsNothing);
    expect(find.text(past), findsNothing);
  });

  testWidgets('une date : l\'aide, ou son refus si elle est passée', (
    WidgetTester tester,
  ) async {
    await pump(tester, DateTime(2030, 1, 2, 8));
    expect(find.text('Publier à la main'), findsNothing);
    expect(find.text(hint), findsOneWidget);

    await pump(tester, DateTime(2020, 1, 2, 8), valid: false);
    expect(find.text(hint), findsNothing);
    expect(find.text(past), findsOneWidget);
  });
}
