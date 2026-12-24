import 'package:flutter/widgets.dart';

class _InvitationPageKey extends ValueKey<String> {
  const _InvitationPageKey(String value) : super('invitationPage_$value');
}

/// La page du lien d'un e-mail d'invitation (docs/LEDGER_*.md MOB-179).
class InvitationPageKeys {
  /// « {inviter} vous invite à rejoindre {team} ».
  final title = const _InvitationPageKey('title');

  /// « Se connecter ou créer un compte », hors session.
  final signInButton = const _InvitationPageKey('signIn');

  /// « Rejoindre l'équipe », connecté.
  final joinButton = const _InvitationPageKey('join');

  /// « Utiliser un autre compte », connecté.
  final switchAccountButton = const _InvitationPageKey('switchAccount');

  /// L'échec de l'acceptation (adresse d'un autre compte, invitation expirée…).
  final acceptError = const _InvitationPageKey('acceptError');

  /// L'invitation n'est plus en attente, et la personne n'est pas membre.
  final notRedeemable = const _InvitationPageKey('notRedeemable');

  /// L'invitation est déjà acceptée par ce membre.
  final alreadyMember = const _InvitationPageKey('alreadyMember');

  /// Lien sans jeton, ou jeton inconnu.
  final unavailable = const _InvitationPageKey('unavailable');
}

class _JoinLinkPageKey extends ValueKey<String> {
  const _JoinLinkPageKey(String value) : super('joinLinkPage_$value');
}

/// La page du lien d'invitation d'une équipe (docs/LEDGER_*.md API-340).
class JoinLinkPageKeys {
  /// « Rejoindre {team} ».
  final title = const _JoinLinkPageKey('title');

  /// « Se connecter ou créer un compte », hors session.
  final signInButton = const _JoinLinkPageKey('signIn');

  /// « Rejoindre l'équipe », connecté.
  final joinButton = const _JoinLinkPageKey('join');

  /// « Utiliser un autre compte », connecté.
  final switchAccountButton = const _JoinLinkPageKey('switchAccount');

  final joinError = const _JoinLinkPageKey('joinError');
  final alreadyMember = const _JoinLinkPageKey('alreadyMember');

  /// L'équipe est complète.
  final teamFull = const _JoinLinkPageKey('teamFull');

  /// Lien sans jeton, inconnu, expiré ou révoqué.
  final unavailable = const _JoinLinkPageKey('unavailable');

  /// Le lien n'a pas pu être lu : « Réessayer ».
  final loadError = const _JoinLinkPageKey('loadError');
  final retryButton = const _JoinLinkPageKey('retry');
}
