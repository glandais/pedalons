import 'package:flutter/widgets.dart' show Scrollable;
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/adaptive/navigation_destination.dart';
import 'package:pedalons/core/pdl/pdl.dart'
    show PdlMap, PdlMapLegend, PdlMassStyle;

import 'module.dart';

/// The route library (the Explorer tab, and a team's Parcours section): search, filters, the
/// list/map toggle — and a route's page, its trace and « Utilisé dans ».
final class Routes extends Module {
  Routes(super.$);

  /// The Explorer tab, which opens on the map (ledger `WEB-114`); then [switchToList] for the
  /// cards.
  Future<void> goToRoutes() async {
    await $(
      keys.navigation.tab(
        kAppDestinations.firstWhere((d) => d.label == 'nav.explore'),
      ),
    ).tap();
    await $(keys.routes.mapView).waitUntilExists();
  }

  // ── The list ────────────────────────────────────────────────────────────

  Future<void> search(String text) async {
    await $(keys.routes.searchField).enterText(text);
  }

  /// Waits until the list holds the card of [routeSlug] (the search is debounced, then answered by
  /// the API).
  Future<void> waitUntilListed(String routeSlug) async {
    await $(keys.routes.card(routeSlug))
        .waitUntilExists(timeout: const Duration(seconds: 20));
  }

  Future<void> waitUntilNotListed(String routeSlug) async {
    await waitUntilGone(keys.routes.card(routeSlug));
  }

  bool isListed(String routeSlug) => isShown(keys.routes.card(routeSlug));

  /// The filter sheet: picks [value] among a choice (a `SurfaceType`, a `Hilliness`…), applies.
  Future<void> filterBy(Object value) async {
    await $(keys.routes.filterButton).tap();
    await $(keys.routes.filterChoice(value)).waitUntilExists();
    await $.tester.ensureVisible(find.byKey(keys.routes.filterChoice(value)));
    await $.pump(const Duration(milliseconds: 300));
    await $(keys.routes.filterChoice(value)).tap();
    await $(keys.routes.filterApplyButton).tap();
    await waitUntilGone(keys.routes.filterApplyButton);
  }

  /// Waits for the filtered dead end: nothing matches, the way out is offered.
  Future<void> waitUntilFilteredEmpty() async {
    await $(keys.routes.emptyState).waitUntilExists();
  }

  /// Whether the tags of [routeSlug]'s card name [label] — brought into view first.
  Future<bool> cardTagsShow(String routeSlug, String label) async {
    await scrolledIntoView(keys.routes.cardTags(routeSlug));
    return shows(keys.routes.cardTags(routeSlug), label);
  }

  /// The « Tags » chip of a team's list → ticks [tagId] in the sheet → « Appliquer ». The chip is
  /// the last of its row, past its right edge on a phone.
  Future<void> filterByTag(String tagId) async {
    await $(keys.tags.filterChip)
        .waitUntilExists(timeout: const Duration(seconds: 20));
    await $.tester.ensureVisible(find.byKey(keys.tags.filterChip));
    await $.pump(const Duration(milliseconds: 300));
    await $(keys.tags.filterChip).tap();
    await $(keys.tags.pickerRow(tagId)).tap();
    await $(keys.tags.pickerApply).tap();
    await waitUntilGone(keys.tags.pickerApply);
  }

  Future<void> switchToMap() async {
    await $(keys.routes.mapViewSegment).tap();
    await $(keys.routes.mapView).waitUntilExists();
  }

  Future<void> switchToList() async {
    await $(keys.routes.listViewSegment).tap();
    await waitUntilGone(keys.routes.mapView);
  }

  bool get showsMap => isShown(keys.routes.mapView);

  // ── The heat map of a team (ledger `API-216`) ───────────────────────────

  bool get offersHeat => isShown(keys.routes.mapModeHeatSegment);

  bool get showsHeatLegend => isShown(keys.routes.heatLegend);

  /// « Tracés / Chaleur » waits for the team's page to be read.
  Future<void> waitUntilHeatIsOffered() async {
    await $(keys.routes.mapModeHeatSegment)
        .waitUntilVisible(timeout: const Duration(seconds: 20));
  }

  Future<void> showHeat() async {
    await $(keys.routes.mapModeHeatSegment).tap();
    await $(keys.routes.heatLegend).waitUntilExists();
  }

  Future<void> showTraces() async {
    await $(keys.routes.mapModeTracesSegment).tap();
    await waitUntilGone(keys.routes.heatLegend);
  }

  /// Waits until the map is given its tiles: a team's heat, or the traces. The tiles themselves are
  /// drawn natively, out of Patrol's sight.
  Future<void> waitUntilMapTilesAre({required bool heat}) async {
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (true) {
      final maps = $.tester.widgetList<PdlMap>(find.byType(PdlMap));
      final url = maps.isEmpty ? null : maps.first.massTileUrl;
      if (url != null &&
          url.contains('/routes/tiles/heat/') == heat &&
          (maps.first.massStyle == PdlMassStyle.heat) == heat) {
        return;
      }
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('the map never got its tiles (heat: $heat): $url');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  Future<void> openRoute(String routeSlug) async {
    await (await scrolledTo(keys.routes.card(routeSlug))).tap();
    await waitUntilRouteIsShown();
  }

  // ── A route's page ──────────────────────────────────────────────────────

  Future<void> waitUntilRouteIsShown() async {
    await $(keys.routeDetail.title)
        .waitUntilVisible(timeout: const Duration(seconds: 20));
  }

  /// Waits until the route page is disposed, its closing transition over.
  Future<void> waitUntilRouteIsGone() => waitUntilGone(keys.routeDetail.title);

  /// Waits until the route page's title reads [name] — after a change made elsewhere, for instance.
  Future<void> waitUntilRouteTitleIs(String name) async {
    await waitUntilRouteIsShown();
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (!routeTitleShows(name)) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('route title never read « $name »');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  bool routeTitleShows(String name) => shows(keys.routeDetail.title, name);

  /// Waits for the elevation profile, drawn from the stored track — neither tiles nor routing.
  Future<void> waitUntilTraceIsShown() async {
    await $(keys.routeDetail.elevationProfile)
        .waitUntilExists(timeout: const Duration(seconds: 20));
  }

  /// Waits for the « Utilisé dans » card of the ride or trip [slug]. The page scrolls (ledger
  /// `MOB-134`, lot 10) and the section sits far below the map: the list is brought down to
  /// « Informations », right under it, so that the cards are built.
  Future<void> waitUntilUsageIsShown(String slug) async {
    await scrolledIntoView(keys.routeDetail.informationSection);
    await $(keys.routeDetail.usage(slug))
        .waitUntilExists(timeout: const Duration(seconds: 20));
  }

  bool showsUsage(String slug) => isShown(keys.routeDetail.usage(slug));

  bool usageShows(String slug, String text) =>
      shows(keys.routeDetail.usage(slug), text);

  // ── A route's climbs (ledger `MOB-264`) ─────────────────────────────────

  /// The row of the climb [number] (from 1) in « Cols et montées », brought into view.
  Future<void> scrollToClimbRow(int number) async {
    await scrolledIntoView(keys.routeDetail.climbRow(number));
  }

  Future<void> tapClimbRow(int number) async {
    await scrollToClimbRow(number);
    await $(keys.routeDetail.climbRow(number)).tap();
    await waitUntilClimbDetailIsShown();
  }

  Future<void> waitUntilClimbDetailIsShown() async {
    await $(keys.routeDetail.climbDetailSheet)
        .waitUntilVisible(timeout: const Duration(seconds: 20));
  }

  bool get showsClimbDetail => isShown(keys.routeDetail.climbDetailSheet);

  /// The profile of the open climb writes the grade of its sections (« 6 % »), not the colour
  /// alone: read from the profile's semantics, the sections it lists.
  bool climbProfileReads(String text) {
    final label = $.tester
        .getSemantics(find.byKey(keys.routeDetail.climbProfile))
        .label;
    return label.contains(text);
  }

  /// « ← Montées »: closes the sheet.
  Future<void> closeClimbDetail() async {
    await $(keys.routeDetail.climbDetailBack).tap();
    await waitUntilGone(keys.routeDetail.climbDetailSheet);
  }

  /// The map's « Agrandir » → the fullscreen map.
  ///
  /// Waited for until it takes a tap, the page being perhaps still sliding in, and brought up when
  /// the map runs under the foot of a short screen.
  Future<void> openFullscreenMap() async {
    final buttons = find.bySemanticsLabel('Agrandir');
    final button = buttons.hitTestable();
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    await $.pump(const Duration(milliseconds: 600));
    while (button.evaluate().isEmpty) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('no « Agrandir » to tap on the map');
      }
      if (buttons.evaluate().isNotEmpty) {
        await Scrollable.ensureVisible(buttons.evaluate().last, alignment: 0.5);
      }
      await $.pump(const Duration(milliseconds: 200));
    }
    await $.tester.tap(button.first);
    await $.pump(const Duration(seconds: 1));
    await $(PdlMapLegend.buttonKey).waitUntilVisible();
  }

  /// The fullscreen map's « Légende » panel, opened or closed.
  Future<void> toggleLegend() async {
    await $(PdlMapLegend.buttonKey).tap();
    await $.pump(const Duration(milliseconds: 500));
  }

  /// Ticks the « Cols et montées » box of the legend, then closes the panel.
  Future<void> showClimbLayer() async {
    await toggleLegend();
    await $(keys.routeDetail.climbLayerToggle).tap();
    await toggleLegend();
  }

  /// Taps the badge at the top of the climb whose name is [name].
  Future<void> tapClimbBadge(String name) async {
    final badge = find.bySemanticsLabel('$name, voir le détail');
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (badge.evaluate().isEmpty) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('no badge « $name » on the map');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
    await $.tester.tap(badge.first);
    await waitUntilClimbDetailIsShown();
  }
}
