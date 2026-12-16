import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/feed/providers/feed_type_options.dart';
import 'package:pedalons/features/feed/providers/publication_feed_provider.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';

import '../teams/team_fixtures.dart';

/// Ledger `MOB-256` — les puces de type du fil d'accueil suivent les modules
/// de mes équipes.
void main() {
  TeamDetailDto team({
    bool rides = false,
    bool trips = false,
    bool posts = false,
    bool routes = true,
  }) => fixtureTeam(role: 'MEMBER').copyWith(
    enableRides: rides,
    enableTrips: trips,
    enablePosts: posts,
    enableRoutes: routes,
  );

  group('feedTypeOptions', () {
    for (final (
          String name,
          List<TeamDetailDto> teams,
          List<PublicationType?> expected,
        )
        in <(String, List<TeamDetailDto>, List<PublicationType?>)>[
          (
            'tous les modules : les quatre puces, dans leur ordre',
            <TeamDetailDto>[team(rides: true, trips: true, posts: true)],
            kFeedTypeOptions,
          ),
          (
            'publications coupées partout : pas de puce « Publications »',
            <TeamDetailDto>[team(rides: true, trips: true)],
            <PublicationType?>[
              null,
              PublicationType.ride,
              PublicationType.trip,
            ],
          ),
          (
            'une seule équipe qui a le module suffit',
            <TeamDetailDto>[team(rides: true), team(posts: true)],
            <PublicationType?>[
              null,
              PublicationType.ride,
              PublicationType.post,
            ],
          ),
          (
            'sans parcours, ni sorties ni voyages',
            <TeamDetailDto>[
              team(rides: true, trips: true, posts: true, routes: false),
            ],
            <PublicationType?>[null, PublicationType.post],
          ),
          (
            'les parcours d\'une autre équipe ne comptent pas',
            <TeamDetailDto>[
              team(rides: true, routes: false),
              team(posts: true),
            ],
            <PublicationType?>[null, PublicationType.post],
          ),
          (
            'aucun type : aucune puce, pas même « Tout »',
            <TeamDetailDto>[team()],
            <PublicationType?>[],
          ),
        ]) {
      test(name, () => expect(feedTypeOptions(teams), expected));
    }
  });

  group('homeFeedTypeOptionsProvider', () {
    Future<List<PublicationType?>> options(
      Future<List<TeamDetailDto>> Function() teams, {
      PublicationFeedScopeChoice? scope,
    }) async {
      final ProviderContainer container = ProviderContainer(
        retry: (_, _) => null,
        overrides: [
          myTeamsProvider.overrideWith((Ref ref) => teams()),
          if (scope != null)
            publicationFeedScopeProvider(null).overrideWith((Ref ref) => scope),
        ],
      );
      addTearDown(container.dispose);
      container.listen(homeFeedTypeOptionsProvider, (_, _) {});
      // En chargement, on ne retire rien.
      expect(container.read(homeFeedTypeOptionsProvider), kFeedTypeOptions);
      await container
          .read(myTeamsProvider.future)
          .then<void>((_) {}, onError: (Object _) {});
      return container.read(homeFeedTypeOptionsProvider);
    }

    final List<TeamDetailDto> ridesOnly = <TeamDetailDto>[team(rides: true)];
    const List<PublicationType?> ridesChips = <PublicationType?>[
      null,
      PublicationType.ride,
    ];

    test('portée d\'ouverture : les types de mes équipes', () async {
      expect(await options(() async => ridesOnly), ridesChips);
    });

    test('portée « Organisateur » : de même', () async {
      expect(
        await options(
          () async => ridesOnly,
          scope: (minRole: MinRole.organizer),
        ),
        ridesChips,
      );
    });

    test('« Toutes les équipes » : les quatre', () async {
      expect(
        await options(() async => ridesOnly, scope: (minRole: null)),
        kFeedTypeOptions,
      );
    });

    test('sans équipe : les quatre', () async {
      expect(
        await options(() async => const <TeamDetailDto>[]),
        kFeedTypeOptions,
      );
    });

    test('« Mes équipes » en échec : les quatre', () async {
      expect(
        await options(() async => throw Exception('réseau')),
        kFeedTypeOptions,
      );
    });
  });
}
