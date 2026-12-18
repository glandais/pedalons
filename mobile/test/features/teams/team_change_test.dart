import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/ads/data/ad_repository.dart';
import 'package:pedalons/features/ads/domain/ad_filters.dart';
import 'package:pedalons/features/ads/providers/ad_list_provider.dart';
import 'package:pedalons/features/calendar/providers/calendar_month_provider.dart';
import 'package:pedalons/features/feed/providers/publication_feed_provider.dart';
import 'package:pedalons/features/home/providers/next_ride_provider.dart';
import 'package:pedalons/features/home/providers/week_events_provider.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/routes/domain/route_filters.dart';
import 'package:pedalons/features/routes/providers/route_list_provider.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/teams/domain/team_discovery_filters.dart';
import 'package:pedalons/features/teams/providers/team_change.dart';
import 'package:pedalons/features/teams/providers/team_dashboard_provider.dart';
import 'package:pedalons/features/teams/providers/team_discovery_provider.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';

import '../rides/ride_fixtures.dart';
import 'team_fixtures.dart';

/// `notifyTeamChanged` (ledger `MOB-165`) : ce qu'une écriture sur l'équipe
/// fait relire.
class _Teams implements TeamRepository {
  int teamReads = 0;
  int myTeamsReads = 0;
  int dashboardReads = 0;
  int discoveryReads = 0;

  @override
  Future<PageResult<TeamDetailDto>> fetchTeams({
    required TeamDiscoveryFilters filters,
    int page = 0,
    int size = kDefaultPageSize,
  }) async {
    discoveryReads++;
    return const PageResult<TeamDetailDto>(items: <TeamDetailDto>[], total: 0);
  }

  @override
  Future<TeamDetailDto> getTeam(String slug) async {
    teamReads++;
    return fixtureTeam(slug: slug, role: 'ADMIN');
  }

  @override
  Future<List<TeamDetailDto>> getMyTeams() async {
    myTeamsReads++;
    return const <TeamDetailDto>[];
  }

  @override
  Future<TeamDashboardDto> getDashboard(String slug) async {
    dashboardReads++;
    throw StateError('sans importance');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Rides implements RideRepository {
  int reads = 0;

  @override
  Future<RideDto> getRide(String teamSlug, String rideSlug) async {
    reads++;
    return fixtureRide();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  const RideKey rideKey = RideKey(teamSlug: 'n-peloton', rideSlug: 'sortie');

  late _Teams teams;
  late _Rides rides;
  late ProviderContainer container;

  Future<void> settle() => Future<void>.delayed(Duration.zero);

  setUp(() async {
    teams = _Teams();
    rides = _Rides();
    container = ProviderContainer(
      retry: (int _, Object _) => null,
      overrides: [
        teamRepositoryProvider.overrideWithValue(teams),
        rideRepositoryProvider.overrideWithValue(rides),
      ],
    );
    addTearDown(container.dispose);
    container.listen(teamDetailProvider('n-peloton'), (_, _) {});
    container.listen(teamDetailProvider('autre'), (_, _) {});
    container.listen(myTeamsProvider, (_, _) {});
    container.listen(
      teamDashboardProvider('n-peloton'),
      (_, _) {},
      onError: (_, _) {},
    );
    container.listen(rideDetailProvider(rideKey), (_, _) {});
    container.listen(
      teamDiscoveryProvider(const TeamDiscoveryFilters()),
      (_, _) {},
    );
    await settle();
    expect(teams.teamReads, 2);
    expect(teams.myTeamsReads, 1);
    expect(teams.dashboardReads, 1);
    expect(teams.discoveryReads, 1);
    expect(rides.reads, 1);
  });

  test('la fiche de cette équipe, « Mes équipes », son tableau de bord et '
      'la découverte sont relus ; pas le contenu', () async {
    notifyTeamChanged(container, 'n-peloton');
    await settle();

    // La fiche de l'autre équipe n'est pas relue.
    expect(teams.teamReads, 3);
    expect(teams.myTeamsReads, 2);
    expect(teams.dashboardReads, 2);
    // L'annuaire porte le nom, le logo et la visibilité de l'équipe.
    expect(teams.discoveryReads, 2);
    expect(rides.reads, 1);
  });

  test('visibilité ou fuseau changé : les détails d\'entité aussi', () async {
    notifyTeamChanged(container, 'n-peloton', contentScopeChanged: true);
    await settle();

    expect(teams.teamReads, 3);
    expect(rides.reads, 2);
  });

  // Ledger `MOB-257` : un module coupé retire son contenu de partout.
  group('les listes déjà chargées', () {
    late Map<String, int> builds;
    late ProviderContainer lists;

    setUp(() async {
      builds = <String, int>{};
      void count(String name) => builds[name] = (builds[name] ?? 0) + 1;
      const PublicationFeedKey feed = (
        teamSlug: null,
        type: null,
        search: null,
        minRole: null,
        tags: null,
        when: null,
        participating: false,
        datedOnly: false,
      );
      const RouteFilters routes = RouteFilters();
      const AdFilters ads = AdFilters(teamSlug: 'n-peloton');
      const CalendarMonthKey month = CalendarMonthKey(year: 2026, month: 12);
      lists = ProviderContainer(
        retry: (int _, Object _) => null,
        overrides: [
          teamRepositoryProvider.overrideWithValue(teams),
          publicationFeedProvider.overrideWith((ref, key) {
            count('fil');
            return _Feed(key);
          }),
          calendarMonthProvider.overrideWith((ref, key) async {
            count('calendrier');
            return CalendarMonth.empty;
          }),
          nextRideProvider.overrideWith((ref) async {
            count('prochaine sortie');
            return null;
          }),
          weekEventsProvider.overrideWith((ref) async {
            count('semaine');
            return const <CalendarEventDto>[];
          }),
          routeListProvider.overrideWith((ref, key) {
            count('parcours');
            return RouteListNotifier(_NoRoutes(), key);
          }),
          adListProvider.overrideWith((ref, key) {
            count('annonces');
            return AdListNotifier(_NoAds(), key);
          }),
        ],
      );
      addTearDown(lists.dispose);
      lists.listen(publicationFeedProvider(feed), (_, _) {});
      lists.listen(calendarMonthProvider(month), (_, _) {});
      lists.listen(nextRideProvider, (_, _) {});
      lists.listen(weekEventsProvider, (_, _) {});
      lists.listen(routeListProvider(routes), (_, _) {});
      lists.listen(adListProvider(ads), (_, _) {});
      await settle();
    });

    const List<String> all = <String>[
      'fil',
      'calendrier',
      'prochaine sortie',
      'semaine',
      'parcours',
      'annonces',
    ];

    test('contenu changé : toutes relues', () async {
      notifyTeamChanged(lists, 'n-peloton', contentScopeChanged: true);
      await settle();
      expect(builds, <String, int>{for (final String n in all) n: 2});
    });

    test('un simple nom changé : aucune', () async {
      notifyTeamChanged(lists, 'n-peloton');
      await settle();
      expect(builds, <String, int>{for (final String n in all) n: 1});
    });
  });
}

class _NoRoutes implements RouteRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _NoAds implements AdRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Feed extends PublicationFeedNotifier {
  _Feed(PublicationFeedKey key) : super(PublicationsClient(Dio()), key);

  @override
  Future<PageResult<PublicationDto>> fetchPage(int page) async =>
      const PageResult<PublicationDto>(items: <PublicationDto>[], total: 0);
}
