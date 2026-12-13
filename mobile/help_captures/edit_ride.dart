import 'capture.dart';

/// The app's captures of « Modifier ou annuler une sortie » (`edit-ride`): its « Gérer la sortie »
/// sheet. The site's foot « Modifications non publiées » has no twin in the app.
Future<void> editRide(HelpCapture capture) async {
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.ride(capture.club.team, capture.club.ride));
  await capture.modules.ride.waitUntilShown();
  await capture.modules.detailMenus.openRideMenu();
  await capture.$(keys.rideManage.cancel).waitUntilVisible();
  await capture.shot(
    'edit-ride-menu',
    highlight: [find.byKey(keys.rideManage.cancel)],
  );
}
