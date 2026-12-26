import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../data/ride_repository.dart';
import 'ride_detail_provider.dart';

/// Les textes d'après la sortie (ledger `API-347`), lus à part du détail.
/// Ne s'observe que si `readsStories`. `autoDispose` : ils nomment des
/// personnes, rien n'en reste une fois la page quittée.
final rideStoriesProvider = FutureProvider.autoDispose
    .family<RideStoriesResponse, RideKey>((Ref ref, RideKey key) async {
      try {
        return await ref
            .watch(rideRepositoryProvider)
            .getStories(key.teamSlug, key.rideSlug);
      } on DioException catch (error) {
        // Un serveur d'avant cet appel : pas de section, pas d'erreur.
        if (error.response?.statusCode != 404) rethrow;
        return const RideStoriesResponse(groups: <RideGroupStoryDto>[]);
      }
    });
