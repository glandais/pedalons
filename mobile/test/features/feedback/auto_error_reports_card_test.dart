import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/error_reports_preference.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/feedback/presentation/auto_error_reports_card.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';

/// Le réglage des rapports d'erreur, que la politique de confidentialité
/// porte en tête depuis docs/LEDGER_*.md ISSUE-11 (sans session, le profil est
/// inaccessible). `LegalPage` entière exige GoRouter et EasyLocalization : sa
/// présence là se vérifie à la recette.
void main() {
  setUpAll(loadTestTranslations);

  testWidgets('l\'interrupteur coupe l\'envoi automatique', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const Scaffold(body: AutoErrorReportsCard()),
        ),
      ),
    );
    expect(
      find.text('Envoyer automatiquement les rapports d\'erreur'),
      findsOneWidget,
    );

    await tester.tap(find.byType(PdlSwitch));
    await tester.pumpAndSettle();
    expect(prefs.getBool(kAutoErrorReportsKey), isFalse);
  });
}
