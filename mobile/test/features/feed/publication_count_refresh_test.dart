import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/feed/providers/publication_feed_provider.dart';
import 'package:pedalons/features/posts/providers/post_providers.dart';
import 'package:pedalons/features/rides/providers/ride_changes.dart';
import 'package:pedalons/features/trips/providers/trip_editor_providers.dart';

/// Une publication supprimée, effacée ou créée change la liste **et** son
/// compteur : « 3 publications » restait au-dessus de deux cartes après une
/// suppression définitive (ledger `MOB-220`).
void main() {
  final Map<String, void Function(WidgetRef)> changes =
      <String, void Function(WidgetRef)>{
        'une sortie': notifyRideChanged,
        'un article': (WidgetRef ref) =>
            notifyPostChanged(ref, teamSlug: 'equipe'),
        'un voyage': (WidgetRef ref) =>
            notifyTripChanged(ref, teamSlug: 'equipe'),
      };

  for (final MapEntry<String, void Function(WidgetRef)> change
      in changes.entries) {
    testWidgets('changer ${change.key} relit le compteur du fil', (
      WidgetTester tester,
    ) async {
      int reads = 0;
      late WidgetRef ref;
      const PublicationFeedKey key = (
        teamSlug: 'equipe',
        type: null,
        search: null,
        minRole: null,
        tags: null,
        when: null,
        participating: false,
        datedOnly: false,
      );
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            publicationFeedCountProvider.overrideWith(
              (Ref _, PublicationFeedKey _) async => ++reads,
            ),
          ],
          child: Consumer(
            builder: (BuildContext _, WidgetRef r, Widget? _) {
              ref = r;
              r.watch(publicationFeedCountProvider(key));
              return const SizedBox.shrink();
            },
          ),
        ),
      );
      await tester.pump();
      expect(reads, 1);

      change.value(ref);
      await tester.pump();
      await tester.pump();
      expect(reads, 2);
    });
  }
}
