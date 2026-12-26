import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../data/ride_repository.dart';
import 'ride_detail_provider.dart';

/// Les textes d'après la sortie (ledger `API-347`), lus à part du détail.
/// Ne s'observe que si `readsStories`. `autoDispose` : ils nomment des
/// personnes, rien n'en reste une fois la page quittée.
final rideStoriesProvider = AsyncNotifierProvider.autoDispose
    .family<RideStoriesNotifier, RideStoriesResponse, RideKey>(
      RideStoriesNotifier.new,
    );

class RideStoriesNotifier extends AsyncNotifier<RideStoriesResponse> {
  RideStoriesNotifier(this.rideKey);

  final RideKey rideKey;

  @override
  Future<RideStoriesResponse> build() async {
    try {
      return await ref
          .watch(rideRepositoryProvider)
          .getStories(rideKey.teamSlug, rideKey.rideSlug);
    } on DioException catch (error) {
      // Un serveur d'avant cet appel : pas de section, pas d'erreur.
      if (error.response?.statusCode != 404) rethrow;
      return const RideStoriesResponse(groups: <RideGroupStoryDto>[]);
    }
  }

  /// Pose la réponse d'un enregistrement : la carte porte le nouveau texte et
  /// sa version même si la relecture qui suit échoue.
  void put(RideGroupStoryDto entry) {
    final RideStoriesResponse? read = state.value;
    if (read == null) return;
    state = AsyncData<RideStoriesResponse>(
      RideStoriesResponse(
        groups: <RideGroupStoryDto>[
          for (final RideGroupStoryDto g in read.groups)
            g.groupId == entry.groupId ? entry : g,
        ],
      ),
    );
  }
}
