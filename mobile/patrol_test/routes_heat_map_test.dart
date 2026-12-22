import 'api/rides_home_trips_seed.dart';
import 'api/routes_seed.dart';
import 'common.dart';

/// Web counterpart: `p2-routes.e2e.ts` › « a member switches to the heat map, which holds the ridden
/// routes alone; a visitor is never offered it ». The heat map of a team's routes (ledger `API-216`).
///
/// The tiles are drawn by the native map, which Patrol cannot read: the test checks the switch, the
/// legend and the tile URL the map is given, then asks the API for that tile with a tile token of
/// its own. That the most ridden routes are drawn on top is for a person to see on a device.
///
/// The app has no anonymous visitor: the outsider here is a signed-in rider of no team.
void main() {
  testApp(
    'A member switches the team map to the heat of the ridden routes; an outsider is never offered it, even by the link',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Chaleur owner');
      final outsider = await backend.newUser('Chaleur outsider');
      final team = await backend.newTeam(
        owner,
        'Equipe chaleur',
        visibility: 'PUBLIC',
      );
      final teamSlug = team['slug'] as String;
      final ridden = await backend.newRoute(
        owner,
        teamSlug,
        unique('Roule'),
        visibility: 'PUBLIC',
      );
      final idle = await backend.newRoute(
        owner,
        teamSlug,
        unique('Jamais'),
        visibility: 'PUBLIC',
      );
      final riddenSlug = ridden['slug'] as String;
      final idleSlug = idle['slug'] as String;
      await backend.newRideAt(
        owner,
        teamSlug,
        'Sortie hier',
        DateTime.now().subtract(const Duration(days: 1)),
        groups: [
          {'name': 'Groupe A', 'routeSlug': riddenSlug},
        ],
      );

      // What the API hands a member: the ridden route alone. An outsider is refused.
      final tile = await backend.heatTile(owner, teamSlug);
      expect(tile, contains(riddenSlug));
      expect(tile, isNot(contains(idleSlug)));
      expect(await backend.heatTile(outsider, teamSlug), isNull);

      // A member: the traces first, no legend; then the heat, and back.
      await openAppSignedIn($, owner);
      await openLink($, Paths.routes(teamSlug));
      await modules.routes.waitUntilListed(riddenSlug);
      await modules.routes.switchToMap();
      await modules.routes.waitUntilMapTilesAre(heat: false);
      await modules.routes.waitUntilHeatIsOffered();
      expect(modules.routes.showsHeatLegend, isFalse);

      await modules.routes.showHeat();
      await modules.routes.waitUntilMapTilesAre(heat: true);
      expect(modules.routes.showsHeatLegend, isTrue);

      await modules.routes.showTraces();
      await modules.routes.waitUntilMapTilesAre(heat: false);
      expect(modules.routes.showsHeatLegend, isFalse);

      // The site's link opens the app on the heat.
      await openAppSignedIn($, owner);
      await openLink($, '/equipes/$teamSlug/parcours/carte?color=heat');
      await modules.routes.waitUntilMapTilesAre(heat: true);
      expect(modules.routes.showsHeatLegend, isTrue);

      // The same link for someone outside the team: the traces, nothing to switch.
      await openAppSignedIn($, outsider);
      await openLink($, '/equipes/$teamSlug/parcours/carte?color=heat');
      await modules.routes.waitUntilMapTilesAre(heat: false);
      expect(modules.routes.offersHeat, isFalse);
      expect(modules.routes.showsHeatLegend, isFalse);
    },
  );
}
