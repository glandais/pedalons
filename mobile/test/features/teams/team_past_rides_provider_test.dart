import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/features/teams/providers/team_dashboard_provider.dart';
import 'package:pedalons/features/teams/providers/team_past_rides_provider.dart';

import '../../support/content_permissions.dart';
import 'team_fixtures.dart';

/// Les « Dernières sorties » (docs/LEDGER_*.md MOB-242) : lues seulement quand
/// rien n'est à venir, sans les supprimées, trois au plus.
class _FakePublications implements PublicationsClient {
  _FakePublications(this.rides);

  final List<PublicationDto> rides;
  int calls = 0;

  @override
  Future<PublicationListResponse> listPublications({
    String? updatedSince,
    required String teamSlug,
    String? from,
    String? search,
    SortDirection? sortDir,
    Status? status,
    List<String>? tags,
    String? to,
    PublicationType? type,
    ListViewMode? view,
    String? template,
    PublicationWhen? whenField,
    bool? dated = false,
    int? page = 0,
    bool? participating = false,
    int? size = 20,
    bool? withFullGroup = false,
    bool? withoutRoute = false,
  }) async {
    calls++;
    expect(type, PublicationType.ride);
    expect(status, Status.published);
    expect(whenField, PublicationWhen.past);
    expect(view, ListViewMode.compact);
    return _page(rides);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

PublicationListResponse _page(List<PublicationDto> rows) =>
    PublicationListResponse(
      publications: rows,
      total: rows.length,
      page: 0,
      size: 10,
    );

PublicationDto _ride(String slug, {bool deleted = false}) =>
    PublicationDto.ride(
      updatedAt: '2026-01-01T00:00:00Z',
      version: 1,
      permissions: kNoPermissions,
      timezone: 'Europe/Paris',
      full: false,
      id: slug,
      slug: slug,
      name: slug,
      media: kEmptyMedia,
      groupSummaries: const <RideGroupSummaryDto>[],
      dateTime: '2026-10-10T06:30:00Z',
      endDateTime: '2026-10-10T09:30:00Z',
      status: 'PUBLISHED',
      finished: true,
      visibility: 'TEAM',
      team: kMemberTeam,
      participantCount: 0,
      groupCount: 0,
      groups: const <RideGroupDto>[],
      tags: const <TagDto>[],
      topParticipants: const <PublicUserDto>[],
      deleted: deleted,
      registered: false,
    );

Future<(List<String>, int)> _read(
  PublicationListResponse? upcoming,
  List<PublicationDto> past,
) async {
  final _FakePublications publications = _FakePublications(past);
  final ProviderContainer container = ProviderContainer(
    overrides: [
      teamDashboardProvider.overrideWith(
        (Ref ref, String slug) async =>
            TeamDashboardDto(team: fixtureTeam(), upcomingRides: upcoming),
      ),
      publicationsClientProvider.overrideWithValue(publications),
    ],
  );
  addTearDown(container.dispose);
  container.listen(teamPastRidesProvider('n-peloton'), (_, _) {});
  final List<PublicationDtoRide> rides = await container.read(
    teamPastRidesProvider('n-peloton').future,
  );
  return (
    <String>[for (final PublicationDtoRide r in rides) r.slug],
    publications.calls,
  );
}

void main() {
  test('une sortie à venir, ou pas de module : aucun appel', () async {
    expect((await _read(_page(<PublicationDto>[_ride('a')]), const [])).$2, 0);
    expect((await _read(null, const [])).$2, 0);
  });

  test('rien à venir : les trois dernières, sans les supprimées', () async {
    final (List<String> slugs, int calls) = await _read(
      _page(const <PublicationDto>[]),
      <PublicationDto>[
        _ride('a'),
        _ride('b', deleted: true),
        _ride('c'),
        _ride('d'),
        _ride('e'),
      ],
    );
    expect(slugs, <String>['a', 'c', 'd']);
    expect(calls, 1);
  });
}
