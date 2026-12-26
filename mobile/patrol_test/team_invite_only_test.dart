import 'common.dart';

/// Web counterpart: `flow-join-request.e2e.ts` — a public team that is not open to free joining is
/// joined on request (ledger `API-341`): asking and withdrawing make nobody a member.
void main() {
  testApp(
    'A closed public team is asked for, the request withdrawn, and nobody joins',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Invite owner');
      final rider = await backend.newUser('Invite rider');
      final team = await backend.newTeam(
        owner,
        'Equipe sur demande',
        visibility: 'PUBLIC',
        joinable: false,
      );
      final slug = team['slug'] as String;

      await openAppSignedIn($, rider);
      await modules.teams.openFromDiscovery(
        slug: slug,
        name: team['name'] as String,
      );
      expect(modules.teams.offersRequest, isTrue);
      expect(modules.teams.offersJoin, isFalse);

      await modules.teams.askToJoin('I ride on Sundays');
      expect(modules.teams.offersLeave, isFalse);
      expect((await backend.team(rider, slug))['role'], isNull);

      await modules.teams.withdrawRequest();
      expect(modules.teams.offersRequest, isTrue);
      expect((await backend.team(rider, slug))['role'], isNull);
    },
  );
}
