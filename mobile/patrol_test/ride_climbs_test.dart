import 'package:pedalons/keys.dart';

import 'api/routes_seed.dart';
import 'common.dart';
import 'fake_responses.dart';

/// Web counterpart: `ride-climbs.e2e.ts`. The climbs on a ride's page and on a trip stage's page
/// (ledger `MOB-266`, after `route_climbs_test.dart` for a route's own page): on the detail of a
/// ride that has one group — its detail *is* the group's view — a folded « Cols et montées » lists
/// the climbs of its route and a row opens one in a sheet; in the fullscreen map the « Cols et
/// montées » box of the « Légende » draws the climbs and a badge opens the same sheet; the link
/// `?montee=2` opens a climb with the page, on the ride as on a stage of a trip.
///
/// The stack's route has no climb to speak of, so, as `route_climbs_test.dart` does, the route
/// the app reads is handed the two climbs the worker would have found: the bulk answer a ride's map
/// draws from, and the route a stage's page reads. Everything else is real.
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
    final served = await backend.get(owner, apiPath);
    final tracks = (served['tracks'] as List).cast<Json>();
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
    final lons = [for (final c in coordinates) (c[0] as num).toDouble()];
    final lats = [for (final c in coordinates) (c[1] as num).toDouble()];
    double lowest(List<double> v) => v.reduce((a, b) => a < b ? a : b);
    double highest(List<double> v) => v.reduce((a, b) => a > b ? a : b);
    final bulk = {
      'routes': [served],
      'extent': {
        'minLon': lowest(lons),
        'minLat': lowest(lats),
        'maxLon': highest(lons),
        'maxLat': highest(lats),
      },
    };

    await openAppSignedIn($, owner);
    final fakes = FakeResponses.install($);
    fakes.answer('GET', '/api/teams/$teamSlug/routes/bulk', bulk);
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

    // The fullscreen map: the box of the legend draws the climbs, a badge opens the sheet.
    await modules.routes.openFullscreenMap();
    await modules.routes.showClimbLayer();
    await modules.routes.tapClimbBadge('Col des Essais');
    expect(modules.routes.climbProfileReads('6 %'), isTrue);
    await modules.routes.closeClimbDetail();

    // A shared link: the ride opens on the climb, a number out of the list is ignored.
    await openLink($, '${Paths.ride(teamSlug, rideSlug)}?montee=2');
    await modules.routes.waitUntilClimbDetailIsShown();
    await modules.routes.closeClimbDetail();
    await openLink($, '${Paths.ride(teamSlug, rideSlug)}?montee=9');
    await modules.ride.waitUntilShown();
    expect(modules.routes.showsClimbDetail, isFalse);

    // The stage of a trip: the same link opens the climb of its route.
    await openLink($, '${Paths.stage(teamSlug, tripSlug, stageSlug)}?montee=2');
    await modules.routes.waitUntilClimbDetailIsShown();
    await modules.routes.closeClimbDetail();
    fakes.stop();
  });
}
