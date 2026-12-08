import 'api/ride_editor_seed.dart';
import 'common.dart';

/// Web counterpart: `ride-group-settings.e2e.ts` › the ride form refuses to overwrite a ride saved
/// elsewhere (ledger `WEB-262`). The ride changes on the server while the app's form is open: the
/// save is refused, nothing is overwritten, and « Recharger la sortie » brings the other version.
void main() {
  testApp(
    'A ride saved elsewhere while the form is open is not overwritten, and can be reloaded',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Conflit owner');
      final team = await backend.newTeam(owner, 'Equipe conflit');
      final teamSlug = team['slug'] as String;
      final ride = await backend.newRide(owner, teamSlug, 'Sortie contestee');
      final rideSlug = ride['slug'] as String;

      await openAppSignedIn($, owner);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.rideEditor.waitUntilRideTitleIs(ride['name'] as String);
      await modules.rideEditor.openEditor();
      final here = unique('Sortie d ici');
      await modules.rideEditor.enterName(here);

      // Une autre session enregistre la sortie entre-temps.
      final elsewhere = unique('Sortie d ailleurs');
      await backend.renameRide(owner, teamSlug, rideSlug, elsewhere);

      await modules.rideEditor.saveExpectingConflict();
      expect(
        (await backend.ride(owner, teamSlug, rideSlug))['name'],
        elsewhere,
      );

      await modules.rideEditor.reloadAfterConflict();
      await modules.rideEditor.waitUntilRideTitleIs(elsewhere);
    },
  );
}
