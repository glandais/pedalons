import 'package:flutter/widgets.dart';
import 'package:pedalons/core/pdl/pdl.dart' show PdlButton;

import 'module.dart';
import 'route_editor.dart';
import 'route_generator.dart';

/// Retouching a saved route (`RouteRetouchPage`, ledger `MOB-185`): its rows in the « Gérer le
/// parcours » menu of the route page, « Ajuster la distance » and its field, a refusal, the
/// proposals, and « Remplacer le tracé », which opens the route's editor with its planner on the
/// proposal.
final class RouteRetouch extends Module {
  RouteRetouch(super.$);

  late final _editor = RouteEditor($);

  // ── The menu ───────────────────────────────────────────────────────────

  /// The route page's pencil → « Gérer le parcours ».
  Future<void> openManageMenu() => _editor.openManageMenu();

  /// Closes « Gérer le parcours » without choosing: a tap on the barrier above the sheet.
  Future<void> closeManageMenu() async {
    await $.tester.tapAt(const Offset(24, 80));
    await waitUntilGone(keys.routeManage.edit);
  }

  /// Whether the menu offers « Ajuster la distance » or « Déplacer l'arrivée ».
  bool get menuOffersRetouch =>
      isShown(keys.routeManage.resize) || isShown(keys.routeManage.moveEnd);

  bool get menuOffersResize => isShown(keys.routeManage.resize);

  bool get menuOffersMoveEnd => isShown(keys.routeManage.moveEnd);

  /// The inert « Retoucher » row of a route still being analysed.
  bool get menuShowsNotReady => isShown(keys.routeManage.retouch);

  bool notReadySays(String text) => shows(keys.routeManage.retouch, text);

  /// Taps the inert row: nothing should open.
  Future<void> tapNotReady() async {
    await $(keys.routeManage.retouch).tap();
    await $.pump(const Duration(milliseconds: 500));
  }

  bool get isRetouchShown => isShown(keys.routeRetouch.submitButton);

  /// « Ajuster la distance »: the retouch opens in that mode.
  Future<void> openResize() async {
    await $(keys.routeManage.resize).tap();
    await $(keys.routeRetouch.submitButton).waitUntilVisible();
  }

  // ── The distance ───────────────────────────────────────────────────────

  /// « + »: a kilometre more than the target.
  Future<void> lengthenByOneKm() async {
    // An error or the proposals below may have scrolled the panel past it.
    await scrolledUpTo(keys.routeRetouch.plusButton);
    await $(keys.routeRetouch.plusButton).tap();
  }

  /// « − »: a kilometre less than the target.
  Future<void> shortenByOneKm() async {
    // An error or the proposals below may have scrolled the panel past it.
    await scrolledUpTo(keys.routeRetouch.minusButton);
    await $(keys.routeRetouch.minusButton).tap();
  }

  bool targetReads(String text) => shows(keys.routeRetouch.targetValue, text);

  /// The line under the field: the bounds, or what is wrong with the target.
  bool helpReads(String text) => shows(keys.routeRetouch.resizeHelp, text);

  bool get submitIsEnabled =>
      ($(keys.routeRetouch.submitButton).evaluate().single.widget as PdlButton)
          .enabled;

  /// « Proposer ».
  Future<void> submit() async {
    await $(keys.routeRetouch.submitButton).tap();
  }

  // ── A refusal ──────────────────────────────────────────────────────────

  /// Waits for the refusal block, under the field, and brings it into view.
  Future<void> waitUntilRefused() async {
    await $(keys.routeRetouch.error)
        .waitUntilExists(timeout: const Duration(seconds: 30));
    await scrolledIntoView(keys.routeRetouch.error);
  }

  bool refusalSays(String text) => shows(keys.routeRetouch.error, text);

  bool get offersRetry => isShown(keys.routeRetouch.retryButton);

  /// « Autres propositions » on a refusal another seed may turn into proposals.
  bool get offersOtherSeedAfterRefusal =>
      isShown(keys.routeRetouch.moreAfterError);

  /// « Ouvrir le générateur » on a refusal that is an answer.
  bool get offersGenerator => isShown(keys.routeRetouch.generatorButton);

  /// « Réessayer »: the same target, asked again.
  Future<void> retry() async {
    await $(keys.routeRetouch.retryButton).tap();
  }

  // ── The proposals ──────────────────────────────────────────────────────

  Future<void> waitUntilProposalsShown() async {
    await $(keys.routeRetouch.card(0))
        .waitUntilVisible(timeout: const Duration(seconds: 30));
  }

  /// Whether the first card counts [count] proposals (« 1 / 3 »).
  bool proposalsCount(int count) =>
      shows(keys.routeRetouch.card(0), '1 / $count');

  /// Whether the card of proposal [index] reads [text] (« 4,0 km → 5,0 km »…).
  bool proposalReads(int index, String text) =>
      shows(keys.routeRetouch.card(index), text);

  /// « Autres propositions »: the next seed.
  Future<void> moreProposals() async {
    await $(keys.routeRetouch.moreButton).tap();
  }

  Future<void> swipeToProposal(int index) async {
    await swipeCards(
      $,
      from: keys.routeRetouch.card(index - 1),
      to: keys.routeRetouch.card(index),
    );
  }

  bool isProposalSelected(int index) =>
      isCardSelected($, keys.routeRetouch.card(index));

  /// Whether « Remplacer le tracé » is offered: the route is the caller's to edit, one track.
  bool get offersReplaceTrack => isShown(keys.routeRetouch.editButton);

  /// « Remplacer le tracé »: the route's editor opens, its planner on the chosen proposal.
  Future<void> replaceTrack() async {
    await $(keys.routeRetouch.editButton).tap();
    await waitUntilPlannerHoldsProposal($);
  }
}
