import 'package:flutter/widgets.dart';

class _LoginPageKey extends ValueKey<String> {
  const _LoginPageKey(String value) : super('loginPage_$value');
}

/// Les clés du parcours d'authentification : connexion, inscription, et les
/// pages où mènent les liens reçus par e-mail (vérification, mot de passe
/// oublié, nouveau mot de passe) — un seul groupe, celui de `keys.login`.
class LoginPageKeys {
  // Connexion.
  final emailField = const _LoginPageKey('emailField');
  final passwordField = const _LoginPageKey('passwordField');
  final submitButton = const _LoginPageKey('submitButton');

  /// Le bandeau d'erreur du formulaire de connexion.
  final loginError = const _LoginPageKey('loginError');

  /// « Mot de passe oublié ? », sous le mot de passe.
  final forgotPasswordButton = const _LoginPageKey('forgotPasswordButton');

  /// Le lien qui bascule le formulaire en inscription.
  final showRegisterButton = const _LoginPageKey('showRegisterButton');

  /// « Découvrir les fonctionnalités » : la page de présentation du site,
  /// ouverte dans le navigateur.
  final discoverFeaturesButton = const _LoginPageKey('discoverFeaturesButton');

  /// « Signaler un problème », au pied de l'écran, en connexion comme en
  /// inscription : on peut être bloqué avant toute session
  /// (docs/LEDGER_*.md ISSUE-11).
  final reportProblemButton = const _LoginPageKey('reportProblemButton');

  /// « Signaler un problème » au pied des autres pages d'authentification
  /// (docs/LEDGER_*.md ISSUE-11).
  final forgotReportProblemButton = const _LoginPageKey(
    'forgotReportProblemButton',
  );
  final resetReportProblemButton = const _LoginPageKey(
    'resetReportProblemButton',
  );
  final verifyReportProblemButton = const _LoginPageKey(
    'verifyReportProblemButton',
  );

  /// Le lien vers la politique de confidentialité en mode connexion, où le
  /// réglage des rapports automatiques n'était accessible que par « Créer un
  /// compte » (docs/LEDGER_*.md ISSUE-11).
  final loginPrivacyLink = const _LoginPageKey('loginPrivacyLink');

  // Nouvelle connexion demandée par une application (docs/LEDGER_*.md
  // API-275).
  final reauthTitle = const _LoginPageKey('reauthTitle');
  final reauthCancelButton = const _LoginPageKey('reauthCancel');

  // Inscription.
  final registerEmailField = const _LoginPageKey('registerEmailField');
  final registerDisplayNameField = const _LoginPageKey(
    'registerDisplayNameField',
  );
  final termsCheckbox = const _LoginPageKey('termsCheckbox');

  /// Le message sous la case des conditions quand elle n'est pas cochée.
  final termsError = const _LoginPageKey('termsError');
  final registerSubmitButton = const _LoginPageKey('registerSubmitButton');

  // Vérification de l'e-mail. Un lien d'inscription montre son adresse et
  // demande le mot de passe avant d'activer quoi que ce soit.
  final verifyAddress = const _LoginPageKey('verifyAddress');
  final verifySignedInWarning = const _LoginPageKey('verifySignedInWarning');
  final verifyPasswordField = const _LoginPageKey('verifyPasswordField');
  final verifyConfirmField = const _LoginPageKey('verifyConfirmField');
  final verifyActivateButton = const _LoginPageKey('verifyActivateButton');

  /// Un lien de changement d'adresse, appliqué.
  final verifyEmailChanged = const _LoginPageKey('verifyEmailChanged');
  final verifySuccess = const _LoginPageKey('verifySuccess');
  final verifyError = const _LoginPageKey('verifyError');
  final verifyBackToLoginButton = const _LoginPageKey(
    'verifyBackToLoginButton',
  );
  final verifyContinueButton = const _LoginPageKey('verifyContinueButton');

  /// « Plus tard », quand la page propose d'abord une clé d'accès.
  final verifyLaterButton = const _LoginPageKey('verifyLaterButton');

  // Après une activation ou une réinitialisation commencée sur le site d'une
  // équipe : y revenir, ou rester dans l'app (docs/LEDGER_*.md MOB-251).
  final continueToSiteButton = const _LoginPageKey('continueToSiteButton');
  final stayInAppButton = const _LoginPageKey('stayInAppButton');

  /// Sur la page d'un lien mort demandé depuis le site d'une équipe :
  /// recommencer sur ce site (docs/LEDGER_*.md API-291).
  final restartOnSiteButton = const _LoginPageKey('restartOnSiteButton');

  // Mot de passe oublié.
  final forgotEmailField = const _LoginPageKey('forgotEmailField');
  final forgotSubmitButton = const _LoginPageKey('forgotSubmitButton');
  final forgotSentState = const _LoginPageKey('forgotSentState');

  // Nouveau mot de passe.
  final resetPasswordField = const _LoginPageKey('resetPasswordField');
  final resetConfirmField = const _LoginPageKey('resetConfirmField');
  final resetSubmitButton = const _LoginPageKey('resetSubmitButton');

  /// L'écran « lien invalide » : jeton déjà servi, expiré ou inconnu.
  final resetInvalidState = const _LoginPageKey('resetInvalidState');
  final resetRequestNewButton = const _LoginPageKey('resetRequestNewButton');

  // Les pages légales, sous la case des conditions.
  final privacyLink = const _LoginPageKey('privacyLink');
  final termsLink = const _LoginPageKey('termsLink');
}
