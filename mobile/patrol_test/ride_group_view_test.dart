import 'api/rides_home_trips_seed.dart';
import 'common.dart';

/// A group's view on its ride's page (ledgers `MOB-67`, `MOB-134`, `MOB-244` — it was a page of
/// its own): a group card on « Tous » opens it in place, it names the designated leader only —
/// never the ride's creator —, joins from its departure block, shows the group's weather, and,
/// registered in one group, offers « Changer pour » on another rather than « Rejoindre »: the
/// server allows one group per ride. « Tous » of the group bar brings the whole ride back.
/// On « Tous », « Choisir un groupe » (ledger `MOB-309`) goes down to the cards.
void main() {
  testApp(
    'A group card opens its view in place, which names its leader, joins and shows its weather',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Group page owner');
      final leader = await backend.newUser('Group page leader');
      final member = await backend.newUser('Group page member');
      final team = await backend.newTeam(owner, 'Equipe page groupe');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, leader);
      await backend.addMember(teamSlug, member);
      final ride = await backend.newRide(
        owner,
        teamSlug,
        'Sortie page groupe',
        groups: [
          {'name': 'Groupe mene', 'leaderId': leader.id},
          {'name': 'Groupe libre'},
        ],
      );
      final rideSlug = ride['slug'] as String;
      final groups = (ride['groups'] as List).cast<Json>();
      final ledId =
          groups.firstWhere((g) => g['name'] == 'Groupe mene')['id'] as String;
      final freeId =
          groups.firstWhere((g) => g['name'] == 'Groupe libre')['id'] as String;

      await openAppSignedIn($, member);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();

      await modules.ride.openGroup(ledId);
      expect(
        await modules.ride.groupPageShowsLeader(leader.displayName),
        isTrue,
      );
      expect(
        await modules.ride.groupPageShowsLeader(owner.displayName),
        isFalse,
      );

      await modules.ride.joinFromGroupPage();
      expect(await backend.registeredGroupIds(member, teamSlug, rideSlug), [
        ledId,
      ]);

      // The other group: no leader, and « Changer pour », not « Rejoindre », while registered here.
      await modules.ride.switchGroupPageTo(freeId);
      expect(await modules.ride.groupPageHasLeader(), isFalse);
      expect(await modules.ride.groupPageOffersSwitch(), isTrue);
      expect(await modules.ride.groupPageOffersJoin(), isFalse);

      await modules.ride.waitUntilGroupWeatherIsShown();

      await modules.ride.closeGroup();
    },
  );

  testApp(
    'Choisir un groupe goes down to the cards, where Rejoindre registers',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Choose group owner');
      final member = await backend.newUser('Choose group member');
      final team = await backend.newTeam(owner, 'Equipe choisir groupe');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, member);
      final ride = await backend.newRide(
        owner,
        teamSlug,
        'Sortie choisir groupe',
        // Long enough to push the group cards below any phone screen.
        description: List.generate(30, (i) => 'Paragraphe $i.').join('\n\n'),
        groups: [
          {'name': 'Groupe un'},
          {'name': 'Groupe deux'},
        ],
      );
      final rideSlug = ride['slug'] as String;
      final groupId = groupIdNamed(ride, 'Groupe un');

      await openAppSignedIn($, member);
      await openLink($, Paths.ride(teamSlug, rideSlug));
      await modules.ride.waitUntilShown();
      await modules.ride.waitUntilGroupChoiceIsOffered();

      await modules.ride.chooseGroup();
      await modules.ride.join(groupId);
      expect(await backend.registeredGroupIds(member, teamSlug, rideSlug), [
        groupId,
      ]);
      expect(modules.ride.offersGroupChoice, isFalse);
    },
  );
}
