import 'capture.dart';

/// The app's captures of « Trouver un parcours » (`find-route`): the lake's loop carries the
/// surfaces production computes (`answers.ts`).
Future<void> findRoute(HelpCapture capture) async {
  final club = capture.club;
  final viewer = await capture.signIn('viewer');
  await capture.open(viewer, Paths.routes(club.team));
  // Newest first: the lake's loop is far down, the count says the list is in.
  await capture.$(keys.routes.resultCount).waitUntilVisible();
  await capture.$.pump(const Duration(seconds: 2));
  await capture.shot(
    'find-route-list',
    highlight: [
      find.byKey(keys.routes.searchField),
      find.byKey(keys.routes.filterButton),
    ],
    // The whole selector, its three segments.
    surround: [
      [
        find.byKey(keys.routes.listViewSegment),
        find.byKey(keys.routes.rowsViewSegment),
        find.byKey(keys.routes.mapViewSegment),
      ],
    ],
  );

  await capture.open(viewer, Paths.route(club.team, club.routes['lac']!));
  await capture.modules.routes.waitUntilRouteIsShown();
  // The picture is taken once the profile is refined, not on its « provisoire » state.
  // Asked for with the block on screen: out of it, the mention may not be built yet.
  await capture.bringToTop(keys.routeDetail.routeSection);
  await capture.waitUntilGone(keys.routeDetail.elevationRefining);
  await capture.bringToTop(keys.routeDetail.routeSection);
  await capture.$(keys.routeDetail.surfaceColorBy).waitUntilVisible();
  await capture.shot(
    'find-route-detail',
    // The two segments of the switch, not the full width it sits in.
    surround: [
      [
        find.byKey(keys.routeDetail.colorByMode('grade')),
        find.byKey(keys.routeDetail.colorByMode('surface')),
      ],
    ],
  );

  // The climbs: the layer ticked in the legend of the enlarged map, then the detail of the last.
  final forclaz = club.routes['forclaz']!;
  final climbs = await capture.climbsOf(viewer, forclaz);
  await capture.open(viewer, Paths.route(club.team, forclaz));
  final routes = capture.modules.routes;
  await routes.waitUntilRouteIsShown();
  await capture.bringToTop(keys.routeDetail.routeSection);
  await capture.$.tester.tap(
    find.bySemanticsLabel('map.enlarge'.tr()).hitTestable().first,
  );
  await capture.$(PdlMapLegend.buttonKey).waitUntilVisible();
  await routes.toggleLegend();
  await capture.$(keys.routeDetail.climbLayerToggle).tap();
  await capture.shot(
    'find-route-climbs-layer',
    highlight: [find.byKey(keys.routeDetail.climbLayerToggle)],
  );

  await capture.open(viewer, Paths.route(club.team, forclaz));
  await routes.waitUntilRouteIsShown();
  await routes.tapClimbRow(climbs);
  await capture.shot(
    'find-route-climb-detail',
    highlight: [find.byKey(keys.routeDetail.climbDetailBack)],
  );
}
