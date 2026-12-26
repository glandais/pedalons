import 'package:flutter/widgets.dart';

import '../../api/generated/export.dart' show OAuthScope;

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

  /// La demande est en cours de lecture au serveur.
  final loading = const _OAuthConsentKey('loading');

  /// Le serveur ne connaît pas l'application, ou pas cette adresse de retour.
  final unknownClient = const _OAuthConsentKey('unknownClient');
  final unregisteredRedirect = const _OAuthConsentKey('unregisteredRedirect');

  /// La lecture a échoué (réseau, 5xx) ; « Réessayer » la relance.
  final loadFailed = const _OAuthConsentKey('loadFailed');
  final loadRetryButton = const _OAuthConsentKey('loadRetry');

  /// Le ticket d'une nouvelle connexion n'a pas pu être pris
  /// (docs/LEDGER_*.md API-275).
  final reauthFailed = const _OAuthConsentKey('reauthFailed');
  final reauthRetryButton = const _OAuthConsentKey('reauthRetry');

  /// L'identifiant de l'application, atténué sous le nom.
  final clientId = const _OAuthConsentKey('clientId');

  /// Application déclarée par une personne, non vérifiée.
  final unverified = const _OAuthConsentKey('unverified');

  /// Le code partira vers une application installée sur l'appareil.
  final localApp = const _OAuthConsentKey('localApp');

  /// L'adresse de retour, entière.
  final redirectUri = const _OAuthConsentKey('redirectUri');

  /// La liste des autorisations demandées (docs/LEDGER_*.md API-270,
  /// MOB-248), une ligne par scope, et le badge « Nouveau » d'une ligne.
  final scopeList = const _OAuthConsentKey('scopeList');
  Key scope(OAuthScope scope) => _OAuthConsentKey('scope_${scope.json}');
  Key scopeNew(OAuthScope scope) => _OAuthConsentKey('scopeNew_${scope.json}');

  /// La ligne générique des scopes que cette version de l'app ne sait pas
  /// nommer, une seule quel que soit leur nombre (docs/LEDGER_*.md MOB-248).
  final scopeUnknown = const _OAuthConsentKey('scopeUnknown');

  /// Ce que l'application ne pourra jamais faire, et ce que Pédalons retient.
  final limits = const _OAuthConsentKey('limits');
  final remember = const _OAuthConsentKey('remember');

  /// Retour vers l'application sans écran (`ISSUE`, `RETURN_ERROR`).
  final returning = const _OAuthConsentKey('returning');

  /// `OFFER_RETURN` : la carte et son bouton, jamais de navigation seule.
  final offerReturn = const _OAuthConsentKey('offerReturn');
  final offerReturnButton = const _OAuthConsentKey('offerReturnButton');

  /// Les deux demandes refusées sur place.
  final scopeInvalid = const _OAuthConsentKey('scopeInvalid');
  final requestUnsupported = const _OAuthConsentKey('requestUnsupported');
  final targetInvalid = const _OAuthConsentKey('targetInvalid');
  final metadataInvalid = const _OAuthConsentKey('metadataInvalid');
  final metadataRateLimited = const _OAuthConsentKey('metadataRateLimited');

  /// Le consentement d'un client décrit par un document : l'hôte où part le
  /// code, et l'avertissement quand il n'est pas celui du document.
  final redirectHost = const _OAuthConsentKey('redirectHost');
  final hostsDiffer = const _OAuthConsentKey('hostsDiffer');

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
