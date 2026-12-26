import 'common.dart';

/// Web counterpart: `ride-stories.e2e.ts` (ledger `API-347`).
void main() {
  testApp(
    'The captain of a group that left tells how the ride went, and another member reads it',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Story owner');
      final captain = await backend.newUser('Story captain');
      final member = await backend.newUser('Story member');
      final team = await backend.newTeam(owner, 'Equipe recit');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, captain);
      await backend.addMember(teamSlug, member);
      final ride = await backend.newRide(
        owner,
        teamSlug,
        'Sortie racontee',
        startsAt: DateTime.now().subtract(const Duration(days: 1)),
        groups: [
          {'name': 'Groupe A', 'leaderId': captain.id},
        ],
      );
      final rideSlug = ride['slug'] as String;
      final groupId =
          (ride['groups'] as List).cast<Json>().single['id'] as String;

      await openAppSignedIn($, captain);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      await modules.ride.writeStory(
        groupId,
        turnout: 'Une douzaine',
        text: 'Vent de face à l’aller.',
      );

      await openAppSignedIn($, member);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      await modules.ride.waitUntilStoryShows(
        groupId,
        'Vent de face à l’aller.',
      );
      expect(modules.ride.offersStory(groupId), isFalse);
    },
  );
}
