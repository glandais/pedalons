import 'api/rides_home_trips_seed.dart';
import 'common.dart';

/// Web counterpart: `flow-notifications.e2e.ts` › « a message to one group reaches that group
/// only » (docs/LEDGER_*.md NOTIF-33, NOTIF-35).
///
/// The message is fanned out by the request that sends it, and travels as a RIDE_UPDATED whose
/// `changes` hold MESSAGE.
void main() {
  testApp(
    'An organizer writes to one group of a ride from the app, and that group alone reads the message',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Message owner');
      final fast = await backend.newUser('Message fast');
      final slow = await backend.newUser('Message slow');
      final team = await backend.newTeam(owner, 'Equipe messages');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, fast);
      await backend.addMember(teamSlug, slow);
      final ride = await backend.newRide(
        owner,
        teamSlug,
        'Sortie a message',
        groups: [
          {'name': 'Groupe A'},
          {'name': 'Groupe B'},
        ],
      );
      final rideSlug = ride['slug'] as String;
      final slowGroup = groupIdNamed(ride, 'Groupe B');
      await backend.joinGroup(
        fast,
        teamSlug,
        rideSlug,
        groupIdNamed(ride, 'Groupe A'),
      );
      await backend.joinGroup(slow, teamSlug, rideSlug, slowGroup);
      final text = unique('Rythme abaisse');

      await openAppSignedIn($, owner);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      await modules.ride.writeToRegistered(text, groupId: slowGroup);

      final received = await eventually(
        () => backend.notificationAbout(slow, 'RIDE_UPDATED', rideSlug),
        until: (Json? n) => n != null,
        description: 'the message, as a RIDE_UPDATED notification',
      );
      expect(received!['changes'], contains('MESSAGE'));
      expect(received['excerpt'], text);
      expect(received['actorName'], owner.displayName);
      expect(
        await backend.notificationAbout(fast, 'RIDE_UPDATED', rideSlug),
        isNull,
      );

      final id = received['id'] as String;
      await openAppSignedIn($, slow);
      await modules.notifications.openInboxFromBell();
      await modules.notifications.waitUntilEntryIsShown(id);
      expect(modules.notifications.entryShows(id, text), isTrue);
      expect(modules.notifications.entryShows(id, owner.displayName), isTrue);

      await modules.notifications.openEntry(id);
      await modules.ride.waitUntilShown();
      expect(modules.ride.title, ride['name']);
    },
  );
}
