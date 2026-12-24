import 'package:dio/dio.dart';

import 'backend_client.dart';

/// Seeding for teams, comments, posts and notifications beyond what [BackendClient] carries:
/// invitations, team pages, replies, reading a notification.
///
/// Mirrors `frontend/e2e/support/` (invitations, pages, comments): same endpoints, same bodies.
extension TeamsContentSeed on BackendClient {
  // ── Teams ───────────────────────────────────────────────────────────────

  /// The teams [who] belongs to (`TeamDetailDto`, `role` included) — what a team created from the
  /// app is read back from, its slug being the server's.
  Future<List<Json>> myTeams(TestUser who) async =>
      ((await get(who, '/api/teams', query: {'minRole': 'MEMBER'}))['teams']
              as List)
          .cast<Json>();

  // ── Places (ledger `MOB-168`) ───────────────────────────────────────────

  /// `POST /api/teams/{slug}/places` as [by], an organizer of the team: a start and end point
  /// the ride and trip editors offer. No position unless [position] (lon, lat) gives one: the
  /// address search calls the geocoding provider.
  Future<Json> newPlace(
    TestUser by,
    String teamSlug,
    String name, {
    String? address,
    String? notes,
    bool startPlace = true,
    bool endPlace = true,
    List<double>? position,
  }) => post(by, '/api/teams/$teamSlug/places', {
    'name': name,
    'address': ?address,
    'notes': ?notes,
    'startPlace': startPlace,
    'endPlace': endPlace,
    if (position != null)
      'geometry': {'type': 'Point', 'coordinates': position},
  });

  /// A published, members-only ride two days ahead that starts at the place [startPlaceId].
  Future<Json> newRideStartingAt(
    TestUser by,
    String teamSlug,
    String label,
    String startPlaceId,
  ) => post(by, '/api/teams/$teamSlug/rides', {
    'name': unique(label),
    'media': markdownMedia(),
    'dateTime': wallTimeOf(DateTime.now().add(const Duration(days: 2))),
    'status': 'PUBLISHED',
    'visibility': 'TEAM',
    'startPlaceId': startPlaceId,
    'groups': [
      {'name': 'Groupe A'},
    ],
  });

  /// `PUT /api/teams/{slug}` as [admin], an administrator of [team] (`TeamDetailDto`): [changes]
  /// on top of the team's current settings, which the update rewrites whole.
  Future<Json> updateTeam(TestUser admin, Json team, Json changes) =>
      put(admin, '/api/teams/${team['slug']}', {
        for (final key in const [
          'name',
          'visibility',
          'joinable',
          'timezone',
          'enableTrips',
          'enableAds',
          'enablePosts',
          'enableRides',
          'enableRoutes',
          'enableMemberDirectory',
        ])
          key: team[key],
        'media': markdownMedia(),
        ...changes,
      });

  /// The team's places, as [organizer] reads them (`TeamPlaceDto`, internal notes included) — the first page, fifty.
  Future<List<Json>> places(TestUser organizer, String teamSlug) async =>
      ((await get(organizer, '/api/teams/$teamSlug/places'))['places'] as List)
          .cast<Json>();

  /// The team's place named [name], or null — a place created from the app is read back by its
  /// name, its id being the server's.
  Future<Json?> placeNamed(
    TestUser organizer,
    String teamSlug,
    String name,
  ) async => (await places(
    organizer,
    teamSlug,
  )).where((place) => place['name'] == name).firstOrNull;

  Future<Json> place(TestUser organizer, String teamSlug, String placeId) =>
      get(organizer, '/api/teams/$teamSlug/places/$placeId');

  // ── Moderation queue (ledger `MOB-168`) ─────────────────────────────────

  /// The team's resolved queue, as [moderator] reads it: the latest decisions
  /// (`ModerationItemDto`, `status` `REMOVED` or `DISMISSED`).
  Future<List<Json>> resolvedQueue(TestUser moderator, String teamSlug) async =>
      ((await get(
                moderator,
                '/api/teams/$teamSlug/reports',
                query: {'status': 'RESOLVED'},
              ))['items']
              as List)
          .cast<Json>();

  /// The notification of [type] about the team [teamSlug] in [who]'s inbox, or null — a
  /// `CONTENT_REPORTED` notification names the team, not the reported content.
  Future<Json?> notificationInTeam(
    TestUser who,
    String type,
    String teamSlug,
  ) async =>
      (await notifications(who))
          .where((n) => n['type'] == type && n['teamSlug'] == teamSlug)
          .firstOrNull;

  // ── Invitations ─────────────────────────────────────────────────────────

  /// `POST /api/teams/{slug}/invitations` as [inviter], a team administrator. A team's admins may always
  /// invite (docs/LEDGER_*.md API-228).
  Future<Json> invite(
    TestUser inviter,
    String teamSlug,
    String email, {
    String role = 'MEMBER',
  }) => post(inviter, '/api/teams/$teamSlug/invitations', {
    'email': email,
    'role': role,
  });

  /// `POST /api/teams/{slug}/invite-link` as [admin]: the token of the team's new link.
  Future<String> createInviteLink(
    TestUser admin,
    String teamSlug, {
    int validityDays = 7,
  }) async {
    final link = await post(admin, '/api/teams/$teamSlug/invite-link', {
      'validityDays': validityDays,
    });
    return Uri.parse(link['url'] as String).queryParameters['token']!;
  }

  /// The team's pending invitations, as [admin] — a team administrator — reads them
  /// (`TeamInvitationDto`).
  Future<List<Json>> pendingInvitations(
    TestUser admin,
    String teamSlug,
  ) async =>
      ((await get(
                admin,
                '/api/teams/$teamSlug/invitations',
                query: {'status': 'PENDING'},
              ))['invitations']
              as List)
          .cast<Json>();

  /// The team's members as [admin] reads them (`MemberDto`: `user.id`, `role`), first page.
  Future<List<Json>> teamMembers(TestUser admin, String teamSlug) async =>
      ((await get(
                admin,
                '/api/teams/$teamSlug/members',
                query: {'size': 100},
              ))['members']
              as List)
          .cast<Json>();

  /// The role of [member] in the team as [admin] reads it, or null when they are not a member.
  Future<String?> roleOf(
    TestUser admin,
    String teamSlug,
    TestUser member,
  ) async {
    for (final Json m in await teamMembers(admin, teamSlug)) {
      if ((m['user'] as Json)['id'] == member.id) return m['role'] as String?;
    }
    return null;
  }

  /// The invitations waiting for [who], newest first (`MyInvitationDto`).
  Future<List<Json>> myInvitations(TestUser who) async =>
      ((await get(who, '/api/users/me/invitations'))['invitations'] as List)
          .cast<Json>();

  // ── Notifications ───────────────────────────────────────────────────────

  Future<void> markRead(TestUser who, String notificationId) =>
      post(who, '/api/notifications/$notificationId/read');

  // ── Team pages ──────────────────────────────────────────────────────────

  /// A free page of the team, [visibility] `TEAM` (members only) or `PUBLIC`, whose body reads
  /// [markdown]. Returns the `TeamPageDto`, `slug` included.
  Future<Json> newTeamPage(
    TestUser by,
    String teamSlug,
    String title, {
    String visibility = 'TEAM',
    String markdown = 'Contenu de la page',
  }) => post(by, '/api/teams/$teamSlug/pages', {
    'title': title,
    'media': markdownMedia(markdown),
    'visibility': visibility,
  });

  Future<int> deleteTeamPage(TestUser by, String teamSlug, String pageSlug) =>
      status(by, 'DELETE', '/api/teams/$teamSlug/pages/$pageSlug');

  /// The team's custom pages as [who] reads them (`TeamPageSummaryDto`), in the team's order —
  /// deleted ones included for an administrator (ledger `MOB-169`). The endpoint answers a bare
  /// array.
  Future<List<Json>> teamPages(TestUser who, String teamSlug) async {
    final response = await http.get<List<dynamic>>(
      '/api/teams/$teamSlug/pages',
      options: Options(headers: {'Authorization': 'Bearer ${who.accessToken}'}),
    );
    return response.data!.cast<Json>();
  }

  /// The team's page titled [title], or null — a page created from the app is read back by its
  /// title, its id and slug being the server's.
  Future<Json?> teamPageTitled(
    TestUser who,
    String teamSlug,
    String title,
  ) async => (await teamPages(
    who,
    teamSlug,
  )).where((page) => page['title'] == title).firstOrNull;

  /// One page as [who] reads it (`TeamPageDto`, `media` included).
  Future<Json> teamPage(TestUser who, String teamSlug, String pageSlug) =>
      get(who, '/api/teams/$teamSlug/pages/$pageSlug');

  /// `GET` one team page as [who]: the HTTP status, 404 when it's none of their business.
  Future<int> teamPageStatus(TestUser who, String teamSlug, String pageSlug) =>
      status(who, 'GET', '/api/teams/$teamSlug/pages/$pageSlug');

  // ── Comments ────────────────────────────────────────────────────────────

  /// The top-level comments of the post as [who] reads them (`CommentDto`, replies embedded).
  Future<List<Json>> postComments(
    TestUser who,
    String teamSlug,
    String postSlug,
  ) async =>
      ((await get(
                who,
                '/api/teams/$teamSlug/posts/$postSlug/comments',
              ))['items']
              as List)
          .cast<Json>();

  /// The replies to [parentId], through `?parentId=` — what « Voir les réponses » asks for.
  Future<List<Json>> postCommentsOf(
    TestUser who,
    String teamSlug,
    String postSlug,
    String parentId,
  ) async =>
      ((await get(
                who,
                '/api/teams/$teamSlug/posts/$postSlug/comments',
                query: {'parentId': parentId, 'size': 100},
              ))['items']
              as List)
          .cast<Json>();
}
