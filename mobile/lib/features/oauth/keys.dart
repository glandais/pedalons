import 'package:flutter/widgets.dart';

class _OAuthConsentKey extends ValueKey<String> {
  const _OAuthConsentKey(String value) : super('oauthConsent_$value');
}

/// L'écran de consentement OAuth d'une application externe
/// (docs/LEDGER_*.md API-200).
class OAuthConsentKeys {
  /// Le lien est incomplet ou incorrect : aucune demande n'est montrée.
  final invalid = const _OAuthConsentKey('invalid');

  /// Le formulaire : qui demande, où partira le code.
  final consent = const _OAuthConsentKey('consent');

  /// « L'application « … » demande à accéder au compte … ».
  final question = const _OAuthConsentKey('question');

  /// L'adresse de retour, entière.
  final redirectUri = const _OAuthConsentKey('redirectUri');

  final authorizeButton = const _OAuthConsentKey('authorize');
  final denyButton = const _OAuthConsentKey('deny');

  /// L'appel d'autorisation a échoué.
  final authorizeError = const _OAuthConsentKey('authorizeError');

  /// États finaux.
  final granted = const _OAuthConsentKey('granted');
  final denied = const _OAuthConsentKey('denied');

  /// Le système a refusé d'ouvrir l'adresse de retour.
  final cannotOpen = const _OAuthConsentKey('cannotOpen');
  final retryButton = const _OAuthConsentKey('retry');
  final homeButton = const _OAuthConsentKey('home');
}
