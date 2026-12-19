import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/pdl/pdl.dart';

import 'module.dart';

/// A trip's page and its stages.
///
/// The trip's page scrolls (ledger `MOB-134`, lot 9): on « Tous » the registration sits in the
/// departure block at the top — « Rejoindre », or the « J'y vais » badge once registered —, on a
/// stage's view under the badges of the identity (ledger `MOB-261`); « Quitter le voyage » is a
/// link at the foot of « Personnes inscrites », below the stages. The helpers scroll to whichever
/// end they need.
final class Trip extends Module {
  Trip(super.$);

  Future<void> waitUntilShown() async {
    await $(keys.trip.title).waitUntilVisible();
  }

  /// Whether the trip is marked « Terminé ».
  bool get saysFinished => isShown(keys.trip.finishedBadge);

  /// Whether the « Voyage annulé » banner is shown.
  bool get saysCancelled => isShown(keys.trip.cancelledBanner);

  /// Whether the departure block offers « Rejoindre ».
  Future<bool> offersJoin() async {
    await scrolledUpTo(keys.trip.departureBlock);
    return isShown(keys.trip.joinButton);
  }

  /// Whether « Personnes inscrites » ends with « Quitter le voyage ».
  Future<bool> offersLeave() async {
    await scrolledIntoView(keys.trip.participants);
    return isShown(keys.trip.leaveButton);
  }

  /// Taps « Rejoindre » and waits for the « J'y vais » badge that replaces it.
  Future<void> join() async {
    await scrolledUpTo(keys.trip.departureBlock);
    await $(keys.trip.joinButton).tap();
    await $(keys.trip.goingBadge).waitUntilVisible();
  }

  /// Taps « Quitter le voyage » and waits for « Rejoindre » to come back in the departure block.
  Future<void> leave() async {
    await (await scrolledTo(keys.trip.leaveButton)).tap();
    await waitUntilGone(keys.trip.leaveButton);
    await scrolledUpTo(keys.trip.departureBlock);
    await $(keys.trip.joinButton).waitUntilVisible();
  }

  /// Whether the trip lists a card for the stage of [stageSlug].
  Future<bool> listsStage(String stageSlug) async {
    await scrolledTo(keys.trip.stageCard(stageSlug));
    return isShown(keys.trip.stageCard(stageSlug));
  }

  // ── Stages ──────────────────────────────────────────────────────────────

  // A stage is read on the trip's page (ledger `MOB-261`): a trip of two stages or more carries a
  // pinned bar, « Tous » then one pill per stage, and the view of a stage replaces « Tous » in
  // place — no page is pushed, the back button leaves the trip. A trip of one stage has no bar: its
  // page *is* the stage's panel, at its bare address as at the stage's.

  /// Taps the card of the stage of [stageSlug] on « Tous », which opens its view in place, and
  /// waits for it, titled [stageName].
  Future<void> openStage(String stageSlug, String stageName) async {
    await (await scrolledTo(keys.trip.stageCard(stageSlug))).tap();
    await waitUntilStageIs(stageName);
  }

  /// Taps the pill of the stage of [stageSlug] in the bar: its view, in place. The bar is pinned,
  /// so always on screen; the pill is dragged into it first ([tapBarChip]).
  Future<void> selectStage(String stageSlug) async {
    await tapBarChip(
      bar: keys.trip.stageBar,
      chip: keys.trip.stageChip(stageSlug),
    );
    await $.pump(const Duration(milliseconds: 300));
  }

  /// « Tous » of the bar: the whole trip again, on the same page, then its departure block, tiles
  /// or route — the stages, further down under the map, may not be built yet.
  Future<void> showAll() async {
    await tapBarChip(bar: keys.trip.stageBar, chip: keys.trip.allChip);
    await waitUntilGone(keys.trip.stageTitle);
    final DateTime deadline = DateTime.now().add(const Duration(seconds: 10));
    while (!$(keys.trip.departureBlock).exists &&
        !$(keys.trip.statTiles).exists &&
        !$(keys.trip.routeSection).exists &&
        !$(keys.trip.stagesSection).exists) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('« Tous » of the trip is not shown');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// Whether the bar's pill of [stageSlug] — « Tous » when null — is the checked one.
  bool barSelects(String? stageSlug) => $.tester
      .widget<PdlChip>(
        find.byKey(
          stageSlug == null
              ? keys.trip.allChip
              : keys.trip.stageChip(stageSlug),
        ),
      )
      .selected;

  /// Whether the page shows « J'y vais » — in the departure block on « Tous », under the badges of
  /// the identity on a stage's view (ledger `MOB-261`). Built though scrolled out: the bar pins
  /// itself to the top when a stage is chosen, the identity above it.
  bool get saysGoing =>
      find.byKey(keys.trip.goingBadge, skipOffstage: false).evaluate().length ==
      1;

  /// Waits until the stage shown is the one named [stageName] — its view on the trip's page, or
  /// the panel of a trip of one stage.
  Future<void> waitUntilStageIs(
    String stageName, {
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final finder = find.byWidgetPredicate(
      (Widget widget) =>
          widget is Text &&
          widget.key == keys.trip.stageTitle &&
          widget.data == stageName,
    );
    await $(finder).waitUntilVisible(timeout: timeout);
    await $.pumpAndTrySettle();
  }

  /// The stage's departure block as a screen reader reads it: « Départ 08:00 », its date, the
  /// estimated arrival, the timezone mention. The date is in the day box, not written out
  /// (ledger `MOB-134`, lot 11), so it is only found here.
  String stageDepartureLabel() =>
      $.tester
          .widget<PdlDepartureBlock>(find.byKey(keys.trip.stageDepartureBlock))
          .semanticLabel ??
      '';

  /// Pulls the trip's page down to refresh it: its detail is read again from the API.
  ///
  /// The indicator only arms for a drag that starts at the top of the page, so the page is brought
  /// back there first — which may already refresh it, harmlessly.
  Future<void> pullToRefresh() async {
    final title = find.byKey(keys.trip.title);
    // The page scrolls (lot 9): the helpers before this one may have left it at the departure
    // block, below the title.
    await scrolledUpTo(keys.trip.title);
    await $(keys.trip.title).waitUntilVisible();
    await $.tester.drag(title, const Offset(0, 600));
    await $.pump(const Duration(milliseconds: 800));
    await $.tester.fling(title, const Offset(0, 400), 1000);
    await $.pump(const Duration(seconds: 2));
  }

  /// Waits for the « Voyage annulé » banner.
  Future<void> waitUntilCancelled() async {
    await $(keys.trip.cancelledBanner).waitUntilExists();
  }
}
