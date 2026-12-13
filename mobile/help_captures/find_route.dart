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
      find.byKey(keys.routes.rowsViewSegment),
    ],
  );

  await capture.open(viewer, Paths.route(club.team, club.routes['lac']!));
  await capture.modules.routes.waitUntilRouteIsShown();
  await capture.bringToTop(keys.routeDetail.routeSection);
  await capture.$(keys.routeDetail.surfaceColorBy).waitUntilVisible();
  await capture.shot(
    'find-route-detail',
    highlight: [find.byKey(keys.routeDetail.surfaceColorBy)],
  );
}
