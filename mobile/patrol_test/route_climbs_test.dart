import 'api/routes_seed.dart';
import 'common.dart';
import 'fake_responses.dart';

/// Web counterpart: `route-climbs.e2e.ts`. The climbs of a route's page (ledger `MOB-264`): a row
/// of « Cols et montées » opens the climb in a sheet — its sections with their grade written —,
/// and, in the fullscreen map, the « Cols et montées » box of the « Légende » draws the climbs and
/// a badge at each summit that opens the same sheet.
///
/// The stack's route has no climb to speak of (its track is a gentle undulation, no climb passes
/// the backend's thresholds): the route the app reads is handed the two climbs the worker would
/// have found, as the web suite does with `page.route` — the real route, its real track, the
/// climbs written over it. Everything else is real: the page, the sheet, the profile built from the
/// track, the map and its layers.
void main() {
  testApp(
    'A row of the list, then a summit badge on the fullscreen map, open the detail of a climb',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Montees owner');
      final team = await backend.newTeam(owner, 'Equipe montees');
      final teamSlug = team['slug'] as String;
      final name = unique('Boucle des cols');
      final route = await backend.newRoute(owner, teamSlug, name);
      final routeSlug = route['slug'] as String;
      final apiPath = '/api/teams/$teamSlug/routes/$routeSlug';

      // The route as served, two climbs written on its first track.
      final served = await backend.get(owner, apiPath);
      final tracks = (served['tracks'] as List).cast<Json>();
      final coordinates =
          ((tracks.first['line'] as Json)['coordinates'] as List).cast<List>();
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

      await openAppSignedIn($, owner);
      final fakes = FakeResponses.install($);
      fakes.answer('GET', apiPath, served);

      await openLink($, Paths.route(teamSlug, routeSlug));
      await modules.routes.waitUntilRouteIsShown();

      // A row of the list: the sheet, the sections' grade written (6 %, then 4 and 9 %).
      await modules.routes.tapClimbRow(1);
      expect(modules.routes.climbProfileReads('6 %'), isTrue);
      await modules.routes.closeClimbDetail();
      expect(modules.routes.showsClimbDetail, isFalse);
      await modules.routes.tapClimbRow(2);
      expect(modules.routes.climbProfileReads('%'), isTrue);
      await modules.routes.closeClimbDetail();

      // The fullscreen map: the layer is off, the box of the legend draws the climbs, a badge opens
      // the sheet.
      await openLink($, Paths.route(teamSlug, routeSlug));
      await modules.routes.waitUntilRouteIsShown();
      await modules.routes.openFullscreenMap();
      await modules.routes.showClimbLayer();
      await modules.routes.tapClimbBadge('Col des Essais');
      expect(modules.routes.climbProfileReads('6 %'), isTrue);
      await modules.routes.closeClimbDetail();

      // A shared link: the detail opens with the page (`?montee=2`), a number out of the list is
      // ignored.
      await openLink($, '${Paths.route(teamSlug, routeSlug)}?montee=2');
      await modules.routes.waitUntilClimbDetailIsShown();
      await modules.routes.closeClimbDetail();
      await openLink($, '${Paths.route(teamSlug, routeSlug)}?montee=9');
      await modules.routes.waitUntilRouteIsShown();
      expect(modules.routes.showsClimbDetail, isFalse);
      fakes.stop();
    },
  );
}
