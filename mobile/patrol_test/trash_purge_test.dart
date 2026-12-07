import 'api/ride_editor_seed.dart';
import 'api/routes_seed.dart';
import 'common.dart';

/// Web counterpart: `flow-purge.e2e.ts` › a ride and its groups, a route used by a deleted ride
/// (ledger `MOB-220`). « Supprimer définitivement » is offered on an item already in the trash
/// only; a route still used, even by a deleted ride, is refused with the list of what uses it.
/// What leaves the app is checked through the API: erased, it answers 404 to the administrator
/// too.
///
/// Posts, trips, ads and team pages go through the same menu pattern: their widget tests cover
/// them.
void main() {
  testApp(
    'An administrator deletes a ride for good, and a route only once nothing uses it',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final admin = await backend.newUser('Corbeille admin');
      final team = await backend.newTeam(admin, 'Equipe corbeille');
      final teamSlug = team['slug'] as String;
      final routeName = unique('Parcours utilise');
      final route = await backend.newRoute(admin, teamSlug, routeName);
      final routeSlug = route['slug'] as String;
      final ride = await backend.newRideOnRoute(
        admin,
        teamSlug,
        'Sortie a effacer',
        routeSlug: routeSlug,
      );
      final rideSlug = ride['slug'] as String;
      final rideName = ride['name'] as String;

      // A live ride goes to the trash first: nothing erases it at once.
      await openAppSignedIn($, admin);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.rideEditor.waitUntilRideTitleIs(rideName);
      expect(await modules.rideEditor.offersPurgeWhileLive(), isFalse);
      await modules.rideEditor.delete();
      final deleted = await backend.rideOrNull(admin, teamSlug, rideSlug);
      expect(deleted?['deleted'], isTrue);

      // The route follows, then is refused: the deleted ride still uses it.
      await openLink($, Paths.route(teamSlug, routeSlug));
      await modules.routeEditor.waitUntilRouteTitleIs(routeName);
      await modules.routeEditor.deleteFromMenu();
      await openLink($, Paths.route(teamSlug, routeSlug));
      await modules.routeEditor.waitUntilRouteTitleIs(routeName);
      await modules.routeEditor.purgeFromMenu();
      await modules.routeEditor.openBlockingRide(
        counts: 'Sorties : 1, voyages : 0',
        rideSlug: rideSlug,
        rideName: rideName,
      );
      final kept = await backend.teamRouteOrNull(admin, teamSlug, routeSlug);
      expect(kept?['deleted'], isTrue);

      // The refusal led to the ride: erased from there, it is gone for the administrator too.
      await modules.rideEditor.waitUntilRideTitleIs(rideName);
      await modules.rideEditor.purge();
      expect(await backend.rideOrNull(admin, teamSlug, rideSlug), isNull);

      // Back on the route, which nothing uses any more.
      await modules.routeEditor.waitUntilRouteTitleIs(routeName);
      await modules.routeEditor.purgeFromMenu();
      await modules.routeEditor.waitUntilPurged();
      expect(await backend.teamRouteOrNull(admin, teamSlug, routeSlug), isNull);
    },
  );
}
