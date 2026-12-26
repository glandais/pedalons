import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../data/ride_repository.dart';
import 'ride_detail_provider.dart';

/// Combien de personnes l'annulation d'une sortie préviendrait en push
/// (docs/LEDGER_*.md NOTIF-34). Lu à l'ouverture de la confirmation, et de
/// nouveau à la suivante (`autoDispose`) : jamais avant.
final rideCancellationReachProvider = FutureProvider.autoDispose
    .family<PushReachDto, RideKey>((ref, RideKey key) {
      return ref
          .watch(rideRepositoryProvider)
          .cancellationReach(key.teamSlug, key.rideSlug);
    });
