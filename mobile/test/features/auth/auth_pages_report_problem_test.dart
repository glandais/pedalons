import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:pedalons/features/auth/presentation/pages/login_page.dart';
import 'package:pedalons/features/auth/presentation/pages/reset_password_page.dart';
import 'package:pedalons/features/auth/presentation/pages/verify_email_page.dart';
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

/// « Signaler un problème » sur toutes les pages d'authentification, et le
/// lien vers la politique de confidentialité en mode connexion (ledger
/// `ISSUE-11`).
void main() {
  setUpAll(loadTestTranslations);

  Future<void> open(WidgetTester tester, Widget page) async {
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
          home: page,
        ),
      ),
    );
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  Future<void> expectOpensSheet(WidgetTester tester, Key key) async {
    final Finder button = find.byKey(key);
    expect(button, findsOneWidget);
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(find.byType(FeedbackSheet), findsOneWidget);
    expect(find.byKey(keys.feedback.visitorNotice), findsOneWidget);
  }

  testWidgets('mot de passe oublié', (WidgetTester tester) async {
    await open(tester, const ForgotPasswordPage());
    await expectOpensSheet(tester, keys.login.forgotReportProblemButton);
  });

  testWidgets('réinitialisation, lien invalide', (WidgetTester tester) async {
    await open(tester, const ResetPasswordPage(token: ''));
    await expectOpensSheet(tester, keys.login.resetReportProblemButton);
  });

  testWidgets('vérification d\'e-mail, lien sans jeton', (
    WidgetTester tester,
  ) async {
    await open(tester, const VerifyEmailPage());
    await expectOpensSheet(tester, keys.login.verifyReportProblemButton);
  });

  testWidgets('connexion : le lien vers la politique de confidentialité', (
    WidgetTester tester,
  ) async {
    await open(tester, const LoginPage());
    expect(find.byKey(keys.login.loginPrivacyLink), findsOneWidget);
    expect(find.text('Politique de confidentialité'), findsOneWidget);
  });

  testWidgets('inscription : celui de la case des conditions seulement', (
    WidgetTester tester,
  ) async {
    await open(tester, const LoginPage(initialRegister: true));
    expect(find.byKey(keys.login.loginPrivacyLink), findsNothing);
    expect(find.byKey(keys.login.privacyLink), findsOneWidget);
  });
}
