import 'capture.dart';

/// The app's captures of « Créer un compte et se connecter » (`sign-in`).
Future<void> signIn(HelpCapture capture) async {
  await openApp(capture.$, locale: capture.language, theme: 'LIGHT');
  final auth = capture.modules.auth;
  await auth.waitUntilLoginPageIsVisible();
  await capture.shot(
    'sign-in-login',
    highlight: [
      find.byKey(keys.login.submitButton),
      find.byKey(keys.login.showRegisterButton),
    ],
  );

  await auth.showRegisterForm();
  await auth.fillRegisterForm(
    email: 'camille.martin@example.com',
    displayName: 'Camille Martin',
  );
  await auth.acceptTerms();
  await auth.scrolledTo(keys.login.registerSubmitButton);
  await capture.shot(
    'sign-in-register',
    highlight: [find.byKey(keys.login.registerSubmitButton)],
  );
}
