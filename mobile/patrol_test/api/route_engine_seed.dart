import 'backend_client.dart';

/// Seeding for the route generator and retouch tests (ledgers `MOB-154`, `MOB-185`).
extension RouteEngineSeed on BackendClient {
  /// A team owned by [owner] whose location is ([lon], [lat]) — the generator's default start, as
  /// the web suite's `newTeam(…, { geometry })` sets it. Otherwise the request of [newTeam].
  Future<Json> newTeamLocatedAt(
    TestUser owner,
    String label, {
    required double lon,
    required double lat,
  }) => post(owner, '/api/teams', {
    'name': unique(label),
    'visibility': 'TEAM',
    'media': markdownMedia(),
    'enableTrips': true,
    'enableAds': true,
    'enablePosts': true,
    'enableRides': true,
    'enableRoutes': true,
    'enableMemberDirectory': true,
    'geometry': {
      'type': 'Point',
      'coordinates': [lon, lat],
    },
  });

  /// The routes of [teamSlug] as [who] lists them (the first page).
  Future<List<Json>> teamRoutes(TestUser who, String teamSlug) async {
    final list = await get(
      who,
      '/api/teams/$teamSlug/routes',
      query: {'size': 20},
    );
    return (list['routes'] as List).cast<Json>();
  }

  /// The saves of a drawn track the team's quota counts this month; null when it reads none.
  Future<int?> plannerSaves(TestUser who, String teamSlug) async =>
      (((await team(who, teamSlug))['plannerQuota'] as Json?)?['used'] as num?)
          ?.toInt();
}
