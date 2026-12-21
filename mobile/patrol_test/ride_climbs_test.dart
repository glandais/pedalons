import 'package:pedalons/keys.dart';

import 'api/routes_seed.dart';
import 'common.dart';
import 'fake_responses.dart';

/// Web counterpart: `ride-climbs.e2e.ts`. The climbs on a ride's page and on a trip stage's page
/// (ledger `MOB-266`, after `route_climbs_test.dart` for a route's own page): on the detail of a
/// ride that has one group — its detail *is* the group's view — a folded « Cols et montées » lists
/// the climbs of its route and a row opens one in a sheet; in the fullscreen map the « Cols et
/// montées » box of the « Légende » draws the climbs and a badge opens the same sheet; the link
/// `?montee=2` opens a climb with the page, on the ride as on a stage of a trip — a stage is read on
/// its trip's page (ledger `MOB-261`), and a row of the trip's « Tous » opens the stage's view in
/// place, the sheet over it.
///
/// The stack's route has no climb to speak of, so, as `route_climbs_test.dart` does, the route
/// the app reads is handed the two climbs the worker would have found: the bulk answer a ride's map
/// and a trip's map draw from, and the route a ride's single route reads. Everything else is
/// real.
void main() {
  testApp('A row of a ride\'s list, a badge of its fullscreen map and the link ?montee=N open a climb, '
      'on the ride and on a trip\'s stage', ($, modules, apiClients) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Montees ride owner');
    final team = await backend.newTeam(owner, 'Equipe montees sortie');
    final teamSlug = team['slug'] as String;
    final route = await backend.newRoute(
      owner,
      teamSlug,
      unique('Boucle des cols'),
    );
    final routeSlug = route['slug'] as String;
    final ride = await backend.newRideOnRoute(
      owner,
      teamSlug,
      'Sortie des cols',
      routeSlug: routeSlug,
    );
    final rideSlug = ride['slug'] as String;
    final trip = await backend.newTripOnRoute(
      owner,
      teamSlug,
      'Voyage des cols',
      stageName: 'Etape des cols',
      routeSlug: routeSlug,
    );
    final tripSlug = trip['slug'] as String;
    final stageSlug =
        ((trip['stages'] as List).first as Map<String, dynamic>)['slug']
            as String;
    final apiPath = '/api/teams/$teamSlug/routes/$routeSlug';

    // The route as served, two climbs written on its first track.
    final served = withClimbs(await backend.get(owner, apiPath));

    await openAppSignedIn($, owner);
    final fakes = FakeResponses.install($);
    fakes.answer('GET', '/api/teams/$teamSlug/routes/bulk', bulkOf([served]));
    fakes.answer('GET', apiPath, served);

    // The ride's list, folded: a row opens the sheet, the sections' grade written.
    await openLink($, Paths.ride(teamSlug, rideSlug));
    await modules.ride.waitUntilShown();
    await modules.routes.scrolledIntoView(keys.rideRoute.climbs);
    await $(keys.rideRoute.climbs).tap();
    await modules.routes.tapClimbRow(1);
    expect(modules.routes.climbProfileReads('6 %'), isTrue);
    await modules.routes.closeClimbDetail();
    expect(modules.routes.showsClimbDetail, isFalse);

    // The fullscreen map: the box of the legend draws the climbs, a badge opens the sheet. From the
    // top again: the list is far below the map, under the people registered.
    await openLink($, Paths.ride(teamSlug, rideSlug));
    await modules.ride.waitUntilShown();
    await modules.routes.openFullscreenMap();
    await modules.routes.showClimbLayer();
    await modules.routes.tapClimbBadge('Col des Essais');
    expect(modules.routes.climbProfileReads('6 %'), isTrue);
    await modules.routes.closeClimbDetail();

    // A shared link: the ride opens on the climb, a number out of the list is ignored.
    await openLink($, '${Paths.ride(teamSlug, rideSlug)}?montee=2');
    await modules.routes.waitUntilClimbDetailIsShown();
    await modules.routes.closeClimbDetail();
    // The same link again, the sheet closed: it opens again (ledger `MOB-289`).
    await openLink($, '${Paths.ride(teamSlug, rideSlug)}?montee=2');
    await modules.routes.waitUntilClimbDetailIsShown();
    await modules.routes.closeClimbDetail();
    await openLink($, '${Paths.ride(teamSlug, rideSlug)}?montee=9');
    await modules.ride.waitUntilShown();
    expect(modules.routes.showsClimbDetail, isFalse);

    // The stage of a trip of one stage — its page is the stage's panel: the same link opens the
    // climb of its route.
    await openLink($, '${Paths.stage(teamSlug, tripSlug, stageSlug)}?montee=2');
    await modules.routes.waitUntilClimbDetailIsShown();
    await modules.routes.closeClimbDetail();
    fakes.stop();
  });

  testApp(
    '« Tous » of a ride of two groups and of a trip of two stages list every climb: a row opens '
    'its group or its stage on it in place, and the view has its own list, layer and link',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Montees tous owner');
      final team = await backend.newTeam(owner, 'Equipe montees tous');
      final teamSlug = team['slug'] as String;
      final slugs = <String>[
        for (final label in ['Boucle nord', 'Boucle sud'])
          (await backend.newRoute(owner, teamSlug, unique(label)))['slug']
              as String,
      ];
      final ride = await backend.newRide(
        owner,
        teamSlug,
        'Sortie deux groupes',
        groups: [
          {'name': 'Chill', 'routeSlug': slugs[0]},
          {'name': 'Rapide', 'routeSlug': slugs[1]},
        ],
      );
      final rideSlug = ride['slug'] as String;
      final fast = (ride['groups'] as List).cast<Json>().firstWhere(
        (g) => g['name'] == 'Rapide',
      );
      final trip = await backend.newTripOnRoutes(
        owner,
        teamSlug,
        'Voyage deux etapes',
        {'Etape une': slugs[0], 'Etape deux': slugs[1]},
      );
      final second = (trip['stages'] as List).cast<Json>()[1];

      final served = <Json>[
        for (final slug in slugs)
          withClimbs(
            await backend.get(owner, '/api/teams/$teamSlug/routes/$slug'),
          ),
      ];
      await openAppSignedIn($, owner);
      final fakes = FakeResponses.install($);
      fakes.answer('GET', '/api/teams/$teamSlug/routes/bulk', bulkOf(served));
      for (final (i, slug) in slugs.indexed) {
        fakes.answer('GET', '/api/teams/$teamSlug/routes/$slug', served[i]);
      }

      // « Tous »: one section per route; a row of the second opens its group, the sheet over it.
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      final row = keys.ride.climbsRow(slugs[1], 1);
      await modules.routes.scrolledIntoView(row);
      await $(row).tap();
      await modules.routes.waitUntilClimbDetailIsShown();
      expect(modules.routes.climbProfileReads('6 %'), isTrue);
      await modules.routes.closeClimbDetail();
      expect($(keys.ride.climbsOverview).exists, isFalse);

      // The group's own view: its list, then the layer of its fullscreen map.
      await modules.routes.scrolledIntoView(keys.rideRoute.climbs);
      await $(keys.rideRoute.climbs).tap();
      await modules.routes.tapClimbRow(2);
      await modules.routes.closeClimbDetail();
      await openLink(
        $,
        Paths.rideGroup(teamSlug, rideSlug, fast['id'] as String),
      );
      await modules.ride.waitUntilShown();
      await modules.routes.openFullscreenMap();
      await modules.routes.showClimbLayer();
      await modules.routes.tapClimbBadge('Col des Essais');
      await modules.routes.closeClimbDetail();

      // A shared link opens the climb in its group.
      await openLink(
        $,
        '${Paths.rideGroup(teamSlug, rideSlug, fast['id'] as String)}?montee=2',
      );
      await modules.routes.waitUntilClimbDetailIsShown();
      await modules.routes.closeClimbDetail();

      // « Tous » of the trip: a row of the second stage opens that stage's view on the same page,
      // the climb's sheet over it; closed, the bar has that stage checked, and « Tous » comes back.
      final tripSlug = trip['slug'] as String;
      final secondSlug = second['slug'] as String;
      await openLink($, Paths.trip(teamSlug, tripSlug));
      await modules.trip.waitUntilShown();
      final stageRow = keys.trip.climbsRow(second['id'] as String, 1);
      await modules.routes.scrolledIntoView(stageRow);
      await $(stageRow).tap();
      await modules.routes.waitUntilClimbDetailIsShown();
      await modules.routes.closeClimbDetail();
      await modules.trip.waitUntilStageIs(second['name'] as String);
      expect(modules.trip.barSelects(secondSlug), isTrue);
      await modules.trip.showAll();

      // The link of a stage of the trip of two opens its view on the climb.
      await openLink(
        $,
        '${Paths.stage(teamSlug, tripSlug, secondSlug)}?montee=2',
      );
      await modules.routes.waitUntilClimbDetailIsShown();
      await modules.routes.closeClimbDetail();
      expect(modules.trip.barSelects(secondSlug), isTrue);
      fakes.stop();
    },
  );
}

/// [route] as served, with the two climbs the worker would have found on its first track.
Json withClimbs(Json route) {
  final tracks = (route['tracks'] as List).cast<Json>();
  final coordinates = ((tracks.first['line'] as Json)['coordinates'] as List)
      .cast<List>();
  final length = (coordinates.last[3] as num).toDouble();
  int at(double share) => (length * share).round();
  Json part(double from, double to, num grade) => {
    'startDistance': at(from),
    'endDistance': at(to),
    'elevationGain': (grade * (at(to) - at(from)) / 100).round(),
    'grade': grade,
  };
  tracks.first['climbs'] = [
    {
      'startDistance': at(0.2),
      'endDistance': at(0.4),
      'elevationGain': 120,
      'averageGradient': 6,
      'maxGradient': 7,
      'category': 'CAT3',
      'name': 'Col des Essais',
      'parts': [part(0.2, 0.4, 6)],
    },
    {
      'startDistance': at(0.6),
      'endDistance': at(0.8),
      'elevationGain': 130,
      'averageGradient': 6.5,
      'maxGradient': 10,
      'parts': [part(0.6, 0.7, 4), part(0.7, 0.8, 9)],
    },
  ];
  return route;
}

/// The bulk answer of [routes], with the extent of their first tracks.
Json bulkOf(List<Json> routes) {
  final points = [
    for (final route in routes)
      ...(((route['tracks'] as List).cast<Json>().first['line']
                  as Json)['coordinates']
              as List)
          .cast<List>(),
  ];
  final lons = [for (final c in points) (c[0] as num).toDouble()];
  final lats = [for (final c in points) (c[1] as num).toDouble()];
  double lowest(List<double> v) => v.reduce((a, b) => a < b ? a : b);
  double highest(List<double> v) => v.reduce((a, b) => a > b ? a : b);
  return {
    'routes': routes,
    'extent': {
      'minLon': lowest(lons),
      'minLat': lowest(lats),
      'maxLon': highest(lons),
      'maxLat': highest(lats),
    },
  };
}
