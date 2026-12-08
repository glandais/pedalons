import 'common.dart';

/// Web counterpart: `ride-group-settings.e2e.ts` › sizes and capitaines switched off (ledger
/// `API-237`). A team administrator switches both off in « Paramètres »: the ride no longer names
/// its capitaine and the ride editor offers neither field; a save made meanwhile erases nothing,
/// and switching them on again brings both back.
void main() {
  testApp(
    'Group sizes and capitaines switched off leave the ride and its editor, and come back untouched',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Reglage owner');
      final leader = await backend.newUser('Reglage capitaine');
      final team = await backend.newTeam(owner, 'Equipe sans taille');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, leader);
      final ride = await backend.newRide(
        owner,
        teamSlug,
        'Sortie reglee',
        groups: [
          {'name': 'Groupe mene', 'leaderId': leader.id, 'maxParticipants': 7},
          {'name': 'Groupe libre'},
        ],
      );
      final rideSlug = ride['slug'] as String;
      final ledId =
          (ride['groups'] as List).cast<Json>().firstWhere(
                (g) => g['name'] == 'Groupe mene',
              )['id']
              as String;

      await openAppSignedIn($, owner);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      expect(await modules.ride.showsLeader(ledId, leader.displayName), isTrue);

      await openLink($, Paths.teamSettings(teamSlug));
      await modules.teamEditor.waitUntilShown();
      await modules.teamEditor.toggleGroupSettings();
      await modules.teamEditor.save();
      // The settings were opened over the team's page, which is therefore « shown » at once: the
      // API says when the save is done.
      await eventually(
        () => backend.team(owner, teamSlug),
        until: (t) =>
            t['enableGroupCapacity'] == false &&
            t['enableGroupLeader'] == false,
        description: 'both settings off',
        timeout: const Duration(seconds: 15),
      );

      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      await modules.ride.waitUntilNoLeader(ledId);

      // L'éditeur n'offre ni taille ni capitaine, et son enregistrement n'efface rien.
      await modules.rideEditor.openEditor();
      expect(await modules.rideEditor.offersGroupSize(0), isFalse);
      expect(modules.rideEditor.offersGroupLeader(0), isFalse);
      final renamed = unique('Sortie renommee');
      await modules.rideEditor.enterNameFromBelow(renamed);
      await modules.rideEditor.save();
      await modules.rideEditor.waitUntilRideTitleIs(renamed);

      await openLink($, Paths.teamSettings(teamSlug));
      await modules.teamEditor.waitUntilShown();
      await modules.teamEditor.toggleGroupSettings();
      await modules.teamEditor.save();
      await eventually(
        () => backend.team(owner, teamSlug),
        until: (t) =>
            t['enableGroupCapacity'] == true && t['enableGroupLeader'] == true,
        description: 'both settings on again',
        timeout: const Duration(seconds: 15),
      );

      final back = await backend.ride(owner, teamSlug, rideSlug);
      final led = (back['groups'] as List).cast<Json>().firstWhere(
        (g) => g['id'] == ledId,
      );
      expect(led['maxParticipants'], 7);
      expect((led['leader'] as Json)['id'], leader.id);
    },
  );
}
