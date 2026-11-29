import 'api/route_engine_seed.dart';
import 'common.dart';
import 'fake_responses.dart';
import 'route_engine_fakes.dart';

/// Web counterpart: `route-generator.e2e.ts`. The generator screen of the app
/// (`RouteGeneratorPage`, ledger `MOB-154`), from its entries to a route saved from a proposal.
///
/// **What is real, what is simulated.** The e2e stack runs osm-route-details without a graph
/// (`docker-compose.e2e.yml`): every generation answers `GENERATOR_UNAVAILABLE` (503). So the first
/// « Générer » goes to the server and reads that real refusal; then, as the web suite stubs
/// `POST …/route-generator` with `page.route`, the test answers that one request with three
/// loops (`fake_responses.dart`, an interceptor added to the app's `Dio`; the loops are
/// `generatedLoops()` of `route_engine_fakes.dart`, built from the generated DTOs, around the
/// team's location). Everything else is the real thing: the team, its location and its quota, the
/// rights that hide the entries, the request the screen builds (read back from the interceptor),
/// the route editor and its embedded planner — which imports the proposal (`load.generated`) with
/// **no routing request** —, the save, and what the server derives and counts from it.
///
/// « Terminer » goes through the planner's test-only command (`modules.routeEditor.placeAndFinish`
/// with no point: only « Terminer »), as in `route_planner_test.dart`.
///
/// Not covered here: a generation that really runs (a hand-run recipe on a stack with the graph),
/// the sliders (distance, discovery) and the segmented choices (type, finish elsewhere, unpaved —
/// one key per control, none per segment), a start or finish picked on the map or among the
/// team's places, the refusals that propose other settings, the quota refusal, the dark mode.
void main() {
  testApp(
    'An organizer reaches the generator, reads the real refusal, then saves a simulated proposal',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Generateur owner');
      final member = await backend.newUser('Generateur membre');
      final team = await backend.newTeamLocatedAt(
        owner,
        'Equipe generateur',
        lon: kEngineStartLon,
        lat: kEngineStartLat,
      );
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, member);
      final generatorPath = '/api/teams/$teamSlug/route-generator';
      final quotaBefore = await backend.plannerSaves(owner, teamSlug);

      // A plain member cannot create a route: no creation sheet, hence no generator.
      await openAppSignedIn($, member);
      await openLink($, Paths.routes(teamSlug));
      await modules.routeEditor.waitUntilTeamRoutesShown();
      expect(modules.routeGenerator.offersEntryInTeamRoutes, isFalse);

      // The team's administrator: the entry of the dashboard, then the route list's. In that
      // order: the Teams tab keeps its stack, so once the route list is open a link to the team
      // lands on the list again, not on the dashboard.
      modules.routeEditor.enablePlannerTestCommands();
      await openAppSignedIn($, owner);
      final engine = FakeResponses.install($);
      await openLink($, Paths.team(teamSlug));
      await modules.routeGenerator.openFromDashboard();
      // The generator is pushed above the tab shell: back home before the next link.
      await openLink($, Paths.home());
      await modules.home.waitUntilShown();
      await openLink($, Paths.routes(teamSlug));
      await modules.routeEditor.waitUntilTeamRoutesShown();
      await modules.routeGenerator.openFromTeamRoutes();

      // The settings: the team's location is the start, a bearing is chosen.
      expect(
        modules.routeGenerator.startReads("Localisation de l'équipe"),
        isTrue,
      );
      await modules.routeGenerator.chooseBearing('E');
      expect(modules.routeGenerator.generateIsEnabled, isTrue);

      // The real server: the engine cannot generate here, and the screen says so.
      await modules.routeGenerator.generate();
      await modules.routeGenerator.waitUntilRefused();
      expect(
        modules.routeGenerator.refusalSays(
          'Le générateur de parcours est indisponible',
        ),
        isTrue,
      );
      expect(modules.routeGenerator.offersRetry, isTrue);
      expect(engine.calls('POST', generatorPath), 0);

      // From here the engine's answer is simulated: three loops around the team's location.
      engine.answer('POST', generatorPath, generatedLoops());
      await modules.routeGenerator.retry();
      await modules.routeGenerator.waitUntilProposalsShown();
      expect(modules.routeGenerator.proposalsCount(3), isTrue);
      final first = engine.bodies('POST', generatorPath).single;
      expect(first['distanceKm'], 50);
      expect(first['type'], 'ROAD');
      expect(first['bearing'], 'E');
      expect(first['seed'], 0);
      // The team's location is the server's own default: no start is sent.
      expect(first['start'], isNull);

      // « Autres propositions » asks the next seed, with the same settings.
      await modules.routeGenerator.moreProposals();
      await engine.waitForCalls($, 'POST', generatorPath, count: 2);
      final second = engine.bodies('POST', generatorPath)[1];
      expect(second['seed'], 1);
      expect(second['bearing'], 'E');
      await modules.routeGenerator.waitUntilProposalsShown();

      // The second proposal, the 50 km loop, is chosen and opened in the editor.
      await modules.routeGenerator.swipeToProposal(1);
      expect(modules.routeGenerator.isProposalSelected(1), isTrue);
      await modules.routeGenerator.useProposal();
      await modules.routeEditor.placeAndFinish(const []);
      await modules.routeEditor.waitUntilFormShown();
      await modules.routeEditor.nameReads('Parcours généré de 50');
      await modules.routeEditor.waitUntilDrawnTrackShown();
      await modules.routeEditor.save();
      // The route's page replaces the generator.
      await modules.routeEditor.waitUntilRouteTitleIs('Parcours généré de 50');

      // The server derived the track from the planner state: the chosen loop, not another.
      final routes = await eventually(
        () => backend.teamRoutes(owner, teamSlug),
        until: (routes) => routes.isNotEmpty,
        description: 'the generated route listed',
        timeout: const Duration(seconds: 15),
      );
      final saved = routes.single;
      expect(
        (saved['name'] as String).startsWith('Parcours généré de'),
        isTrue,
      );
      expect(saved['surfaceType'], 'ROAD');
      final distance = saved['distance'] as num;
      expect(
        distance > 47000 && distance < 53000,
        isTrue,
        reason: 'the second loop is about 50 km, got $distance m',
      );
      // A proposal is saved through the planner, so it counts in the team's quota (`BILL-10`).
      final quotaAfter = await backend.plannerSaves(owner, teamSlug);
      if (quotaBefore != null) expect(quotaAfter, quotaBefore + 1);
      engine.stop();
    },
  );
}
