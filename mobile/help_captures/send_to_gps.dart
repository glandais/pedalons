import 'capture.dart';

/// The app's captures of « Envoyer un parcours vers un compteur » (`send-to-gps`).
Future<void> sendToGps(HelpCapture capture) async {
  final $ = capture.$;
  final viewer = await capture.signIn('viewer');
  await capture.open(viewer, Paths.profileDevices());
  final autoSync = keys.profile.gpsAutoSyncRow(GpsServiceType.garmin);
  await $(autoSync).waitUntilVisible();
  // Read once the page is there: the translations are not loaded before the app is.
  final connect = find.widgetWithText(PdlButton, 'profile.gps.connect'.tr());
  await capture.shot(
    'send-to-gps-services',
    highlight: [find.byKey(autoSync), connect.first],
  );

  await capture.open(
    viewer,
    Paths.route(capture.club.team, capture.club.routes['lac']!),
  );
  await capture.modules.routes.waitUntilRouteIsShown();
  await $(keys.routeDetail.gps).waitUntilVisible();
  await capture.shot(
    'send-to-gps-button',
    region: [
      find.byKey(keys.routeDetail.gps),
      find.byKey(keys.routeDetail.statTiles),
    ],
    highlight: [find.byKey(keys.routeDetail.gps)],
  );

  await $(keys.routeDetail.gps).tap();
  await $(keys.gpsSheet.sheet).waitUntilVisible();
  await capture.shot(
    'send-to-gps-menu',
    // The service's row, the thing to touch, not the heading above it.
    highlight: [
      find.byKey(keys.gpsSheet.service(GpsServiceType.garmin.toJson())),
    ],
  );
}
