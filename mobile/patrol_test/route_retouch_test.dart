import 'package:patrol/patrol.dart';

import 'api/routes_seed.dart';
import 'common.dart';
import 'fake_responses.dart';
import 'modules/modules.dart';
import 'route_engine_fakes.dart';

/// Web counterpart: `route-retouch.e2e.ts`. Retouching a saved route from its page
/// (`RouteRetouchPage`, ledger `MOB-185`): the rows of « Gérer le parcours », « Ajuster la
/// distance », the refusals, the proposals and « Remplacer le tracé ».
///
/// **What is real, what is simulated.** The e2e stack's osm-route-details has no graph and
/// announces no route edits (`docker-compose.e2e.yml`), so the backend (`RouteRetouchService`)
/// answers:
/// - `GET …/routes/{slug}/retouch`, to the route's administrator: `available: false`,
///   `ENGINE_UNAVAILABLE` — the menu shows no retouch row. The test reads that real offer first;
/// - `POST …/routes/{slug}/retouch`: `GENERATOR_UNAVAILABLE` (503), once the rights, the quota and
///   the request are checked — nothing is sent to an engine that cannot edit. The first
///   « Proposer » reads that real refusal.
///
/// The rest is answered by the test, as the web suite does with `page.route`
/// (`fake_responses.dart`, an interceptor added to the app's `Dio`, with the DTOs of
/// `route_engine_fakes.dart`): the offer `NOT_READY`, then the web suite's `OFFER` on the seeded
/// 4 km route (2.8 to 5.2 km, 0.5 km of change at least); the refusal `ROUTE_RETOUCH_NO_SHORTER`;
/// three lengthenings that leave the route at 1.5 km for a detour north. Everything else is real:
/// the route and its page, the rights, the screen's checks before any call (the dead zone), the
/// requests (read back from the interceptor), the route's editor and its embedded planner — on the
/// route's saved track, replaced by the proposal (`load.generated`) with **no routing request** —,
/// the save, and the track the server stores.
///
/// Not covered here: « Déplacer l'arrivée » (a point on the map, a place of the team),
/// « Ouvrir dans l'éditeur » (a new route, « … (retouché) »), « Ouvrir le générateur », the slider
/// and the ±5 / ±10 km chips, the quota spent, a reader who may not edit, the dark mode — and a
/// retouch that really runs (a hand-run recipe on a stack whose engine edits).
void main() {
  testApp(
    'An administrator retouches a route: real refusals, the dead zone, then a simulated proposal',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Retouche owner');
      final team = await backend.newTeam(owner, 'Equipe retouche');
      final teamSlug = team['slug'] as String;
      final name = unique('Boucle a retoucher');
      final route = await backend.newRoute(owner, teamSlug, name);
      final routeSlug = route['slug'] as String;
      final retouchPath = '/api/teams/$teamSlug/routes/$routeSlug/retouch';

      modules.routeEditor.enablePlannerTestCommands();
      await openAppSignedIn($, owner);
      final engine = FakeResponses.install($);

      // The real offer: the engine cannot retouch here, the menu has no retouch row.
      await openLink($, Paths.route(teamSlug, routeSlug));
      await modules.routes.waitUntilRouteIsShown();
      await modules.routeRetouch.openManageMenu();
      expect(modules.routeRetouch.menuOffersRetouch, isFalse);
      expect(modules.routeRetouch.menuShowsNotReady, isFalse);
      await modules.routeRetouch.closeManageMenu();

      // A route still being analysed: « Retoucher » is there, inert, with its reason.
      engine.answer('GET', retouchPath, retouchOfferNotReady());
      await _reopenRoute($, modules, teamSlug, routeSlug);
      await engine.waitForCalls($, 'GET', retouchPath, count: 1);
      await modules.routeRetouch.openManageMenu();
      expect(modules.routeRetouch.menuShowsNotReady, isTrue);
      expect(modules.routeRetouch.notReadySays("en cours d'analyse"), isTrue);
      expect(modules.routeRetouch.menuOffersRetouch, isFalse);
      await modules.routeRetouch.tapNotReady();
      expect(modules.routeRetouch.isRetouchShown, isFalse);
      await modules.routeRetouch.closeManageMenu();

      // The route can be retouched: « Ajuster la distance ».
      engine.answer('GET', retouchPath, retouchOffer());
      await _reopenRoute($, modules, teamSlug, routeSlug);
      await engine.waitForCalls($, 'GET', retouchPath, count: 2);
      await modules.routeRetouch.openManageMenu();
      expect(modules.routeRetouch.menuOffersResize, isTrue);
      expect(modules.routeRetouch.menuOffersMoveEnd, isTrue);
      await modules.routeRetouch.openResize();
      expect(modules.routeRetouch.targetReads('4,0'), isTrue);
      expect(modules.routeRetouch.helpReads('2,8'), isTrue);
      expect(modules.routeRetouch.helpReads('5,2'), isTrue);

      // The dead zone: back on the route's own length, nothing to ask.
      await modules.routeRetouch.lengthenByOneKm();
      await modules.routeRetouch.shortenByOneKm();
      expect(modules.routeRetouch.targetReads('4,0'), isTrue);
      expect(modules.routeRetouch.helpReads('Visez au moins'), isTrue);
      expect(modules.routeRetouch.submitIsEnabled, isFalse);

      // 3 km, asked of the real server: the engine is unavailable, a failure to retry.
      await modules.routeRetouch.shortenByOneKm();
      expect(modules.routeRetouch.targetReads('3,0'), isTrue);
      expect(modules.routeRetouch.submitIsEnabled, isTrue);
      await modules.routeRetouch.submit();
      await modules.routeRetouch.waitUntilRefused();
      expect(
        modules.routeRetouch.refusalSays(
          'Le générateur de parcours est indisponible',
        ),
        isTrue,
      );
      expect(modules.routeRetouch.offersRetry, isTrue);
      expect(engine.calls('POST', retouchPath), 0);

      // The shortening refused, simulated: an answer, not a failure — no « Réessayer », but
      // another seed and the generator.
      engine.answer('POST', retouchPath, {
        'code': 'ROUTE_RETOUCH_NO_SHORTER',
        'message': 'ROUTE_RETOUCH_NO_SHORTER',
      }, status: 400);
      await modules.routeRetouch.retry();
      await engine.waitForCalls($, 'POST', retouchPath, count: 1);
      await modules.routeRetouch.waitUntilRefused();
      expect(
        modules.routeRetouch.refusalSays('ne se raccourcit pas à 3,0'),
        isTrue,
      );
      expect(modules.routeRetouch.offersRetry, isFalse);
      expect(modules.routeRetouch.offersOtherSeedAfterRefusal, isTrue);
      expect(modules.routeRetouch.offersGenerator, isTrue);
      final refused = engine.bodies('POST', retouchPath).single;
      expect(refused['targetDistanceKm'], 3.0);
      expect(refused['seed'], 0);
      expect(refused['end'], isNull);

      // 5 km: three lengthenings, simulated.
      engine.answer('POST', retouchPath, retouchLengthenings(5));
      await modules.routeRetouch.lengthenByOneKm();
      await modules.routeRetouch.lengthenByOneKm();
      expect(modules.routeRetouch.targetReads('5,0'), isTrue);
      await modules.routeRetouch.submit();
      await modules.routeRetouch.waitUntilProposalsShown();
      expect(modules.routeRetouch.proposalsCount(3), isTrue);
      expect(modules.routeRetouch.proposalReads(0, '4,0'), isTrue);
      expect(modules.routeRetouch.proposalReads(0, '→'), isTrue);
      expect(modules.routeRetouch.proposalReads(0, '5,0'), isTrue);
      final lengthen = engine.bodies('POST', retouchPath)[1];
      expect(lengthen['targetDistanceKm'], 5.0);
      expect(lengthen['seed'], 0);

      // « Autres propositions »: the next seed, the same target.
      await modules.routeRetouch.moreProposals();
      await engine.waitForCalls($, 'POST', retouchPath, count: 3);
      final other = engine.bodies('POST', retouchPath)[2];
      expect(other['seed'], 1);
      expect(other['targetDistanceKm'], 5.0);
      await modules.routeRetouch.waitUntilProposalsShown();

      // The second proposal, 5.5 km, replaces the route's track in its editor.
      await modules.routeRetouch.swipeToProposal(1);
      expect(modules.routeRetouch.isProposalSelected(1), isTrue);
      expect(modules.routeRetouch.offersReplaceTrack, isTrue);
      await modules.routeRetouch.replaceTrack();
      await modules.routeEditor.placeAndFinish(const []);
      await modules.routeEditor.waitUntilFormShown();
      // « Remplacer le tracé » keeps the route's name.
      await modules.routeEditor.nameReads(name);
      await modules.routeEditor.waitUntilDrawnTrackShown();
      await modules.routeEditor.save();
      await modules.routeEditor.waitUntilRouteTitleIs(name);

      // The server stores the proposal's track: 5.5 km instead of 4, under the same route.
      final retouched = await eventually(
        () => backend.teamRouteOrNull(owner, teamSlug, routeSlug),
        until: (route) => route != null && (route['distance'] as num) > 5000,
        description: 'the retouched track stored',
        timeout: const Duration(seconds: 20),
      );
      final distance = retouched!['distance'] as num;
      expect(
        distance > 5250 && distance < 5750,
        isTrue,
        reason: 'the second proposal is about 5.5 km, got $distance m',
      );
      expect(retouched['name'], name);
      engine.stop();
    },
  );
}

/// Leaves the route's page for the home, then opens it again: its retouch offer, read while the
/// page is open (`routeRetouchOfferProvider`, disposed with it), is asked again.
Future<void> _reopenRoute(
  PatrolIntegrationTester $,
  Modules modules,
  String teamSlug,
  String routeSlug,
) async {
  await openLink($, Paths.home());
  await modules.home.waitUntilShown();
  // The route's page slides out: the offer is disposed with it, once the transition is over.
  await modules.routes.waitUntilRouteIsGone();
  await openLink($, Paths.route(teamSlug, routeSlug));
  await modules.routes.waitUntilRouteIsShown();
}
