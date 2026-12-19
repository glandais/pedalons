import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/provider_retry.dart';
import 'package:pedalons/features/feed/providers/publication_feed_provider.dart';
import 'package:pedalons/features/home/presentation/pages/home_page.dart';
import 'package:pedalons/features/home/providers/next_ride_provider.dart';
import 'package:pedalons/features/home/providers/week_events_provider.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';
import '../teams/team_fixtures.dart';

/// Ledger `MOB-256` — l'accueil n'offre que les types que publient mes
/// équipes, et un type choisi dont la puce disparaît ne filtre plus.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late List<TeamDetailDto> teams;
  late List<PublicationFeedKey> requested;
  setUp(() => requested = <PublicationFeedKey>[]);

  final TeamDetailDto full = fixtureTeam(role: 'MEMBER');
  final TeamDetailDto withoutPosts = full.copyWith(enablePosts: false);

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<ProviderContainer> openHome(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1000, 3000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        retry: providerRetry,
        overrides: [
          publicationFeedProvider.overrideWith((ref, key) {
            requested.add(key);
            return _EmptyFeed(key);
          }),
          publicationFeedCountProvider.overrideWith((ref, key) async => 0),
          nextRideProvider.overrideWith((ref) async => null),
          weekEventsProvider.overrideWith(
            (ref) async => const <CalendarEventDto>[],
          ),
          myInvitationsProvider.overrideWith(
            (ref) async => const <MyInvitationDto>[],
          ),
          appConfigProvider.overrideWith((ref) async => throw Exception()),
          myTeamsProvider.overrideWith((ref) async => teams),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const HomePage(),
        ),
      ),
    );
    await settle(tester);
    return ProviderScope.containerOf(tester.element(find.byType(HomePage)));
  }

  Finder chip(PublicationType? type) => find.byKey(keys.feed.typeChip(type));

  testWidgets('publications coupées dans toutes mes équipes : pas de puce', (
    WidgetTester tester,
  ) async {
    teams = <TeamDetailDto>[withoutPosts];
    await openHome(tester);

    expect(chip(null), findsOneWidget);
    expect(chip(PublicationType.ride), findsOneWidget);
    expect(chip(PublicationType.trip), findsOneWidget);
    expect(chip(PublicationType.post), findsNothing);
  });

  testWidgets('aucun module de publication : la portée seule', (
    WidgetTester tester,
  ) async {
    teams = <TeamDetailDto>[withoutPosts.copyWith(enableRoutes: false)];
    await openHome(tester);

    expect(find.byKey(keys.feed.scopeChip), findsOneWidget);
    expect(chip(null), findsNothing);
    expect(chip(PublicationType.ride), findsNothing);
  });

  testWidgets('un type retiré vaut « Tout », et revient avec sa puce', (
    WidgetTester tester,
  ) async {
    teams = <TeamDetailDto>[full];
    final ProviderContainer container = await openHome(tester);
    await tester.tap(chip(PublicationType.post));
    await settle(tester);
    expect(requested.last.type, PublicationType.post);

    // Le module est coupé ailleurs, « Mes équipes » relue.
    teams = <TeamDetailDto>[withoutPosts];
    container.invalidate(myTeamsProvider);
    await settle(tester);
    expect(chip(PublicationType.post), findsNothing);
    expect(requested.last.type, isNull);
    // Plus de filtre : le vide simple, qui ne nomme rien.
    expect(find.byKey(keys.feed.emptyState), findsOneWidget);

    // « Toutes les équipes » offre les quatre : le choix est retrouvé.
    container.read(publicationFeedScopeProvider(null).notifier).state = (
      minRole: null,
    );
    await settle(tester);
    expect(chip(PublicationType.post), findsOneWidget);
    expect(requested.last.type, PublicationType.post);
    expect(requested.last.minRole, isNull);
  });
}

class _EmptyFeed extends PublicationFeedNotifier {
  _EmptyFeed(PublicationFeedKey key) : super(PublicationsClient(Dio()), key);

  @override
  Future<PageResult<PublicationDto>> fetchPage(int page) async =>
      const PageResult<PublicationDto>(
        items: <PublicationDto>[],
        total: 0,
        firstSectionTotal: 0,
      );
}
