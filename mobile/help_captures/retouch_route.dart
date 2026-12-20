import 'capture.dart';

/// The app's captures of « Retoucher un parcours » (`retouch-route`): the proposal is
/// `retouch.ts`'s, the stack's engine having no graph.
Future<void> retouchRoute(HelpCapture capture) async {
  final club = capture.club;
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.route(club.team, club.routes['lac']!));
  await capture.modules.routes.waitUntilRouteIsShown();
  final retouch = capture.modules.routeRetouch;
  // The menu offers the retouch once the route's offer has come.
  await capture.$.pump(const Duration(seconds: 3));
  await retouch.openManageMenu();
  await retouch.openResize();
  // From 41 km to 52, the proposal's own distance (`retouchTargetKm`, retouch.ts).
  for (var i = 0; i < 11; i++) {
    await retouch.lengthenByOneKm();
  }
  await capture.shot(
    'retouch-route-resize',
    // The slider the caption speaks of, not the value between its « − » and « + ».
    highlight: [
      find.byKey(keys.routeRetouch.slider),
      find.byKey(keys.routeRetouch.submitButton),
    ],
  );

  await retouch.submit();
  await retouch.waitUntilProposalsShown();
  await capture.shot(
    'retouch-route-proposals',
    highlight: [find.byKey(keys.routeRetouch.card(0))],
  );
}
