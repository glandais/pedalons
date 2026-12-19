import 'api/rides_home_trips_seed.dart';
import 'common.dart';

/// Web counterpart: `flow-trips.e2e.ts` › registration › « a member registers to a trip from its
/// page, then leaves it », and « a team admin cancels a trip: it says « Annulé » and takes no more
/// registrations ».
///
/// The trip started yesterday and ends the day after tomorrow: « passé » is judged on the end
/// (`endDate`, the last stage — `trip_detail_provider.dart`, `isPast`), so it is still open to
/// members. A stage opens in place, from its card or the pill of the bar, and « Tous » of the bar
/// brings the whole trip back (ledger `MOB-261`). Once cancelled — behind the app, seen through
/// pull-to-refresh — neither « Rejoindre » nor « Quitter le voyage » is offered.
void main() {
  testApp(
    'A multi-day trip that has started stays open: join, its stages in place, leave, then cancelled offers nothing',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Trip owner');
      final member = await backend.newUser('Trip member');
      final team = await backend.newTeam(owner, 'Equipe voyage');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, member);

      final today = DateTime.now();
      DateTime at(int days) =>
          DateTime(today.year, today.month, today.day + days, 8);
      final stageNames = [
        unique('Etape depart'),
        unique('Etape montagne'),
        unique('Etape arrivee'),
      ];
      final trip = await backend.newTrip(
        owner,
        teamSlug,
        'Voyage commence',
        dateTime: at(-1),
        stages: [
          (name: stageNames[0], at: at(-1)),
          (name: stageNames[1], at: at(1)),
          (name: stageNames[2], at: at(2)),
        ],
      );
      final tripSlug = trip['slug'] as String;
      final stageSlugs = <String>[
        for (final name in stageNames)
          (trip['stages'] as List).cast<Json>().firstWhere(
                (stage) => stage['name'] == name,
              )['slug']
              as String,
      ];

      await openAppSignedIn($, member);
      await openLink($, Paths.trip(teamSlug, tripSlug));
      await modules.trip.waitUntilShown();
      expect(modules.trip.saysFinished, isFalse);
      expect(modules.trip.saysCancelled, isFalse);
      for (final slug in stageSlugs) {
        expect(await modules.trip.listsStage(slug), isTrue);
      }
      expect(await modules.trip.offersJoin(), isTrue);

      await modules.trip.join();
      await eventually(
        () => backend.trip(member, teamSlug, tripSlug),
        until: (Json t) => t['registered'] == true,
        description: 'the registration to the trip',
        timeout: const Duration(seconds: 15),
      );

      // The stages, in place on the trip's page (ledger `MOB-261`): the second from its card, the
      // third from the bar, then « Tous » again. On a stage's view « J'y vais » is under the
      // badges of the identity, once on the page.
      await modules.trip.openStage(stageSlugs[1], stageNames[1]);
      expect(modules.trip.barSelects(stageSlugs[1]), isTrue);
      expect(modules.trip.saysGoing, isTrue);
      await modules.trip.selectStage(stageSlugs[2]);
      await modules.trip.waitUntilStageIs(stageNames[2]);
      expect(modules.trip.barSelects(stageSlugs[2]), isTrue);
      await modules.trip.showAll();
      expect(modules.trip.barSelects(null), isTrue);

      await modules.trip.leave();
      expect(
        (await backend.trip(member, teamSlug, tripSlug))['registered'],
        isFalse,
      );

      // Cancelled behind the app: pulling the page down reads it again.
      await backend.cancelTrip(owner, teamSlug, tripSlug);
      await modules.trip.pullToRefresh();
      await modules.trip.waitUntilCancelled();
      expect(await modules.trip.offersJoin(), isFalse);
      expect(await modules.trip.offersLeave(), isFalse);
    },
  );
}
