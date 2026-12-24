import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../data/team_invitations_repository.dart';

/// Les invitations en attente d'une équipe, pour l'écran « Gestion des
/// membres » (docs/LEDGER_*.md MOB-167).
///
/// **Réservé à l'administration de l'équipe** : le serveur répond 403 à
/// quiconque d'autre. L'écran ne l'écoute qu'une fois le droit établi.
final teamInvitationsProvider = FutureProvider.autoDispose
    .family<List<TeamInvitationDto>, String>((ref, teamSlug) {
      return ref.watch(teamInvitationsRepositoryProvider).listPending(teamSlug);
    });

/// Le lien d'invitation de l'équipe (docs/LEDGER_*.md API-340). Écouté par sa
/// seule feuille : le jeton n'est pas lu avant qu'on l'ouvre.
final teamInviteLinkProvider = FutureProvider.autoDispose
    .family<TeamInviteLinkDto, String>((ref, teamSlug) {
      return ref.watch(teamInvitationsRepositoryProvider).getLink(teamSlug);
    });
