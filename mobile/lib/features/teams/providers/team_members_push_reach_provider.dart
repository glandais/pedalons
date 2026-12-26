import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../data/team_repository.dart';

/// Combien de membres reçoivent les notifications push, pour l'écran
/// « Membres » (docs/LEDGER_*.md NOTIF-34).
///
/// **Réservé au rôle Administrateur** : l'écran ne l'écoute qu'une fois le
/// droit établi.
final membersPushReachProvider = FutureProvider.autoDispose
    .family<PushReachDto, String>((ref, teamSlug) {
      return ref.watch(teamRepositoryProvider).membersPushReach(teamSlug);
    });
