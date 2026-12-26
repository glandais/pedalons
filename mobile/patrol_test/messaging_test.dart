import 'api/messaging_seed.dart';
import 'common.dart';

/// Web counterpart: `flow-messaging.e2e.ts` (ledger `MSG-2`).
void main() {
  testApp(
    'A ride is discussed live by its team, and a group’s channel stays closed to who is not in it',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Messages owner');
      final member = await backend.newUser('Messages member');
      final team = await backend.newTeam(owner, 'Equipe bavarde');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, member);
      await backend.turnMessagingOn(team['id'] as String);
      final ride = await backend.newRide(
        owner,
        teamSlug,
        'Sortie bavarde',
        groups: [
          {'name': 'Groupe A', 'leaderId': owner.id},
          {'name': 'Groupe B'},
        ],
      );
      final rideSlug = ride['slug'] as String;
      final groupId = (ride['groups'] as List).cast<Json>().first['id'];

      // Written from the ride page: the first message opens the discussion.
      await openAppSignedIn($, member);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      await modules.messages.openTeamDiscussion();
      await modules.messages.send('Qui a une chambre à air ?');

      // The answer arrives by the change stream, with nothing touched.
      final conversations = await backend.rideConversations(
        owner,
        teamSlug,
        rideSlug,
      );
      final discussionId =
          (conversations['discussion'] as Json)['id'] as String;
      await backend.sendMessage(owner, discussionId, 'J’en apporte deux');
      await modules.messages.waitUntilShows('J’en apporte deux');

      // From the home screen, the icon beside the bell leads to the same conversation.
      await openAppSignedIn($, member);
      await modules.messages.openFromHome(discussionId);
      await modules.messages.waitUntilShows('J’en apporte deux');

      // The channel of a group they are not in: a refusal, even by its link.
      final channel = await backend.openGroupChannel(
        owner,
        teamSlug,
        rideSlug,
        groupId as String,
      );
      await backend.sendMessage(owner, channel, 'Rendez-vous derrière la gare');
      await openLink($, Paths.conversation(channel));
      await modules.messages.waitUntilNoAccess();
    },
  );
}
