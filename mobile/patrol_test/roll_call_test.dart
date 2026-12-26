import 'api/rides_home_trips_seed.dart';
import 'common.dart';

/// Web counterpart: `roll-call.e2e.ts` (ledger `API-348`).
void main() {
  testApp(
    'The roll call is turned on, the captain ticks who is there, and reads it back',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Pointage owner');
      final captain = await backend.newUser('Pointage capitaine');
      final member = await backend.newUser('Pointage membre');
      final team = await backend.newTeam(owner, 'Equipe pointage');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, captain);
      await backend.addMember(teamSlug, member);
      final ride = await backend.newRide(
        owner,
        teamSlug,
        'Sortie pointee',
        startsAt: DateTime.now().add(const Duration(hours: 1)),
        groups: [
          {'name': 'Groupe A', 'leaderId': captain.id},
        ],
      );
      final rideSlug = ride['slug'] as String;
      final groupId =
          (ride['groups'] as List).cast<Json>().single['id'] as String;
      await backend.joinGroup(member, teamSlug, rideSlug, groupId);

      await openAppSignedIn($, owner);
      await openLink($, Paths.teamSettings(teamSlug));
      await modules.teamEditor.waitUntilShown();
      await modules.teamEditor.toggleRollCall();
      await modules.teamEditor.save();
      await eventually(
        () => backend.team(owner, teamSlug),
        until: (t) => t['enableRollCall'] == true,
        description: 'the roll call turned on',
        timeout: const Duration(seconds: 15),
      );

      await openAppSignedIn($, captain);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      await modules.ride.openRollCall(member.id);
      expect(modules.ride.rollCallTicked(member.id), isFalse);
      await modules.ride.tickRollCall(member.id);
      await eventually(
        () => backend.get(
          captain,
          '/api/teams/$teamSlug/rides/$rideSlug/groups/$groupId/roll-call',
        ),
        until: (r) => r['presentCount'] == 1,
        description: 'the tick saved',
        timeout: const Duration(seconds: 15),
      );

      await modules.ride.closeRollCall();
      await modules.ride.openRollCall(member.id);
      expect(modules.ride.rollCallTicked(member.id), isTrue);
    },
  );
}
