import 'package:material_ui/material_ui.dart' show Text;

import 'capture.dart';

/// The app's captures of « Modifier ou annuler une sortie » (`edit-ride`): its « Gérer la sortie »
/// sheet. The site's foot « Modifications non publiées » has no twin in the app.
Future<void> editRide(HelpCapture capture) async {
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.ride(capture.club.team, capture.club.ride));
  await capture.modules.ride.waitUntilShown();
  await capture.modules.detailMenus.openRideMenu();
  await capture.$(keys.rideManage.cancel).waitUntilVisible();
  // The row's label, not the row: it runs to both edges of the sheet.
  await capture.shot(
    'edit-ride-menu',
    highlight: [
      find
          .descendant(
            of: find.byKey(keys.rideManage.cancel),
            matching: find.byType(Text),
          )
          .first,
    ],
  );

  // The confirmation and its figures (answered by answers.ts). Left open: nothing is confirmed.
  await capture.$(keys.rideManage.cancel).tap();
  await capture.$(keys.rideManage.cancelReach).waitUntilVisible();
  await capture.$(keys.rideManage.copyMessage).waitUntilVisible();
  await capture.shot(
    'edit-ride-cancel',
    highlight: [find.byKey(keys.rideManage.copyMessage)],
  );
}
