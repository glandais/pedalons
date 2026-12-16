import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patrol/patrol.dart';
import 'package:pedalons/core/pdl/pdl.dart' show PdlButton, PdlCard;
import 'package:pedalons/features/routes/data/planner_bridge.dart';

import 'module.dart';

/// The route generator (`RouteGeneratorPage`, ledger `MOB-154`): its entries — the « Créer ▾ »
/// sheet of a team's route list and of the team's dashboard —, its settings, « Générer », the
/// refusal, the proposals, and their hand-off to the route editor's planner.
///
/// The settings are driven by their keys only: the bearing chips, the start field. The sliders
/// (distance, discovery) and the segmented choices (type, finish, unpaved) are one key each,
/// with no key per segment: they are read through the request the test intercepts.
final class RouteGenerator extends Module {
  RouteGenerator(super.$);

  // ── Entries ────────────────────────────────────────────────────────────

  /// Whether the team's route list offers the creation sheet, where the generator is.
  bool get offersEntryInTeamRoutes =>
      isShown(keys.routes.createMenuButton) || isShown(keys.routes.generateRow);

  /// The team's route list → the chevron of « Créer » → « Générer un parcours ».
  Future<void> openFromTeamRoutes() async {
    await $(keys.routes.createMenuButton).waitUntilVisible();
    await $(keys.routes.createMenuButton).tap();
    await $(keys.routes.generateRow).waitUntilVisible();
    await $(keys.routes.generateRow).tap();
    await waitUntilShown();
  }

  /// The team's dashboard → the chevron of « Créer » → « Générer un parcours ».
  Future<void> openFromDashboard() async {
    // The link may still be on its way: [scrolledTo] would scroll the home's list, then the
    // dashboard past its « Créer », and it never scrolls back up (ledger MOB-254).
    await $(keys.teamDashboard.summary)
        .waitUntilVisible(timeout: const Duration(seconds: 20));
    await (await scrolledTo(keys.teamDashboard.createMenuButton)).tap();
    await $(keys.teamDashboard.createGeneratedRouteButton).waitUntilVisible();
    await $(keys.teamDashboard.createGeneratedRouteButton).tap();
    await waitUntilShown();
  }

  /// The settings are on screen, « Générer » under them.
  Future<void> waitUntilShown() async {
    await $(keys.routeGenerator.generateButton)
        .waitUntilVisible(timeout: const Duration(seconds: 20));
  }

  // ── Settings ───────────────────────────────────────────────────────────

  /// Whether the start field reads [label] (« Localisation de l'équipe »…).
  bool startReads(String label) => shows(keys.routeGenerator.startField, label);

  /// Picks the bearing chip [compass] (`N`, `NE`… or `any`).
  Future<void> chooseBearing(String compass) async {
    await (await scrolledTo(keys.routeGenerator.bearing(compass))).tap();
  }

  bool get generateIsEnabled =>
      ($(keys.routeGenerator.generateButton).evaluate().single.widget
              as PdlButton)
          .enabled;

  Future<void> generate() async {
    await $(keys.routeGenerator.generateButton).tap();
  }

  // ── A refusal ──────────────────────────────────────────────────────────

  /// Waits for the refusal block, at the head of the settings, and brings it into view.
  Future<void> waitUntilRefused() async {
    await $(keys.routeGenerator.error)
        .waitUntilExists(timeout: const Duration(seconds: 30));
    await scrolledUpTo(keys.routeGenerator.error);
  }

  bool refusalSays(String text) => shows(keys.routeGenerator.error, text);

  bool get offersRetry => isShown(keys.routeGenerator.retryButton);

  /// « Réessayer » on the refusal: the same settings, asked again.
  Future<void> retry() async {
    await $(keys.routeGenerator.retryButton).tap();
  }

  // ── The proposals ──────────────────────────────────────────────────────

  Future<void> waitUntilProposalsShown() async {
    await $(keys.routeGenerator.card(0))
        .waitUntilVisible(timeout: const Duration(seconds: 30));
  }

  /// Whether the first card counts [count] proposals (« 1 / 3 »).
  bool proposalsCount(int count) =>
      shows(keys.routeGenerator.card(0), '1 / $count');

  /// « Autres propositions »: the next seed.
  Future<void> moreProposals() async {
    await $(keys.routeGenerator.moreButton).tap();
  }

  /// Swipes the cards from proposal [index] − 1 to proposal [index], which becomes the chosen one.
  Future<void> swipeToProposal(int index) async {
    await swipeCards(
      $,
      from: keys.routeGenerator.card(index - 1),
      to: keys.routeGenerator.card(index),
    );
  }

  bool isProposalSelected(int index) =>
      isCardSelected($, keys.routeGenerator.card(index));

  /// « Ouvrir dans l'éditeur »: the route editor opens, and its planner on the chosen proposal.
  Future<void> useProposal() async {
    await $(keys.routeGenerator.useButton).tap();
    await waitUntilPlannerHoldsProposal($);
  }
}

/// Waits until the fullscreen planner has taken its `load` and imported the proposal it was
/// handed (`load.generated`): the page says it changed (`dirty`) and computes nothing (`busy`).
/// « Terminer » before the import would hand the form the empty or untouched track.
Future<void> waitUntilPlannerHoldsProposal(PatrolIntegrationTester $) async {
  await $(keys.routeEditor.plannerScreen)
      .waitUntilVisible(timeout: const Duration(seconds: 30));
  bool holds() {
    final PlannerBridge? bridge = PlannerBridge.debugCurrent;
    return bridge != null &&
        bridge.loaded.value &&
        bridge.dirty.value &&
        !bridge.busy.value;
  }

  final DateTime deadline = DateTime.now().add(const Duration(seconds: 60));
  while (true) {
    while (!holds()) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('the planner never imported the proposal');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
    // A computation may start right after the import is drawn: still idle a second later.
    await $.pump(const Duration(seconds: 1));
    if (holds()) return;
  }
}

/// Flings the cards of a proposals' `PageView` from [from] to the next one, [to], and waits until
/// it is the chosen one.
Future<void> swipeCards(
  PatrolIntegrationTester $, {
  required Key from,
  required Key to,
}) async {
  await $.tester.fling(find.byKey(from), const Offset(-300, 0), 1200);
  final DateTime deadline = DateTime.now().add(const Duration(seconds: 10));
  while (!isCardSelected($, to)) {
    if (DateTime.now().isAfter(deadline)) {
      throw TestFailure('$to never became the chosen proposal');
    }
    await $.pump(const Duration(milliseconds: 200));
  }
}

/// Whether the proposal card of [key] is drawn as the chosen one.
bool isCardSelected(PatrolIntegrationTester $, Key key) {
  final Finder card = find.descendant(
    of: find.byKey(key),
    matching: find.byType(PdlCard),
  );
  return card.evaluate().isNotEmpty &&
      (card.evaluate().first.widget as PdlCard).selected;
}
