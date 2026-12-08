import 'api/ride_editor_seed.dart';
import 'api/routes_seed.dart';
import 'common.dart';

/// Web counterpart: `change-stream.e2e.ts`. The app listens to the server's changes (`GET
/// /api/me/changes`, ledger `MOB-210`): a ride or a route saved elsewhere while its page is open is
/// read again without a gesture — no pull to refresh, no way back and forth. Nothing is simulated:
/// the stack emits the event, the app receives it over its real connection.
///
/// The last part leaves the app while the ride changes: the connection is closed in the background,
/// the event is lost, and coming back to the front reads the screen again.
void main() {
  testApp(
    'A ride and a route saved elsewhere are updated on screen without a gesture',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final organizer = await backend.newUser('Changements auteur');
      final reader = await backend.newUser('Changements lecture');
      final team = await backend.newTeam(organizer, 'Equipe changements');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, reader);
      final routeName = unique('Boucle d avant');
      final route = await backend.newRoute(organizer, teamSlug, routeName);
      final routeSlug = route['slug'] as String;
      final ride = await backend.newRide(organizer, teamSlug, 'Sortie d avant');
      final rideSlug = ride['slug'] as String;

      await openAppSignedIn($, reader);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.rideEditor.waitUntilRideTitleIs(ride['name'] as String);
      // The connection opens at sign-in, beside the page: an event sent before it is up is lost.
      await $.pump(const Duration(seconds: 3));

      final renamedRide = unique('Sortie d apres');
      await backend.renameRide(organizer, teamSlug, rideSlug, renamedRide);
      await modules.rideEditor.waitUntilRideTitleIs(renamedRide);

      await openLink($, Paths.route(teamSlug, routeSlug));
      await modules.routes.waitUntilRouteTitleIs(routeName);
      final renamedRoute = unique('Boucle d apres');
      await backend.renameRoute(organizer, teamSlug, routeSlug, renamedRoute);
      await modules.routes.waitUntilRouteTitleIs(renamedRoute);

      // Away while the ride changes, then back.
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.rideEditor.waitUntilRideTitleIs(renamedRide);
      await $.platform.mobile.pressHome();
      final renamedAway = unique('Sortie d ailleurs');
      await backend.renameRide(organizer, teamSlug, rideSlug, renamedAway);
      await $.platform.mobile.openApp();
      await modules.rideEditor.waitUntilRideTitleIs(renamedAway);
    },
  );
}
