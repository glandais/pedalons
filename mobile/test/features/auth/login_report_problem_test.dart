import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/auth/presentation/pages/login_page.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/auth/services/passkey_service.dart';
import 'package:pedalons/features/feedback/presentation/feedback_sheet.dart';
import 'package:pedalons/keys.dart';

import '../../support/auth_stub.dart';
import '../../support/localization.dart';

class _NoPasskey implements PasskeyService {
  @override
  Future<bool> isSupported() async => false;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// « Signaler un problème » sur l'écran de connexion : c'est là qu'on est
/// bloqué avant toute session (docs/LEDGER_*.md ISSUE-11).
void main() {
  setUpAll(loadTestTranslations);

  testWidgets('le bouton ouvre la feuille, en mode sans session', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1200, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          passkeyServiceProvider.overrideWithValue(_NoPasskey()),
          authProvider.overrideWith(
            (Ref ref) => StubAuthNotifier(ref, nobodySignedIn),
          ),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const LoginPage(),
        ),
      ),
    );
    await tester.pump();

    final Finder button = find.byKey(keys.login.reportProblemButton);
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pumpAndSettle();

    expect(find.byType(FeedbackSheet), findsOneWidget);
    expect(find.byKey(keys.feedback.visitorNotice), findsOneWidget);
  });
}
