import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../data/team_join_requests_repository.dart';

/// Les demandes d'adhésion en attente, pour l'écran « Gestion des membres »
/// (docs/LEDGER_*.md API-341).
///
/// **Réservé au rôle Administrateur** : le serveur répond 403 à quiconque
/// d'autre. L'écran ne l'écoute qu'une fois le droit établi.
final teamJoinRequestsProvider = FutureProvider.autoDispose
    .family<JoinRequestListResponse, String>((ref, teamSlug) {
      return ref
          .watch(teamJoinRequestsRepositoryProvider)
          .listPending(teamSlug);
    });
