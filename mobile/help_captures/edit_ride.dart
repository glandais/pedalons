import 'package:material_ui/material_ui.dart' show Text;

import 'capture.dart';

/// The app's captures of « Modifier ou annuler une sortie » (`edit-ride`): its « Gérer la sortie »
/// sheet, the cancellation, « Après la sortie » and the roll call. The site's foot « Modifications non publiées » has no twin in the app.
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

  // « Après la sortie » opens once a group has left, and the demo ride is a year ahead: its first
  // group is answered as gone. Nothing is saved.
  final club = capture.club;
  final group = club.groups.first;
  final fr = capture.language == 'fr';
  await capture.scene('ride-gone');
  await capture.open(julien, '${Paths.ride(club.team, club.ride)}?vue=tous');
  await capture.modules.ride.waitUntilShown();
  await (await capture.modules.ride.scrolledTo(keys.rideStory.edit(group)))
      .tap();
  await capture
      .$(keys.rideStory.turnout)
      .enterText(
        fr
            ? '8 + 5, le groupe s’est séparé au col'
            : '8 + 5, the group split at the pass',
      );
  await capture
      .$(keys.rideStory.text)
      .enterText(
        fr
            ? 'Vent de face à l’aller, café au retour. Tout le monde est rentré avant midi.'
            : 'Headwind on the way out, coffee on the way back. Everyone was home before noon.',
      );
  await capture.shot('edit-ride-story');

  // The roll call opens three hours before a group leaves: the first is answered as leaving in an
  // hour, with its list. Nothing is ticked.
  await capture.scene('roll-call');
  await capture.open(julien, Paths.rideGroup(club.team, club.ride, group));
  await capture.modules.ride.waitUntilShown();
  await capture.modules.ride.openRollCall('0000000000000');
  await capture.shot('edit-ride-roll-call');
  await capture.scene(null);
}
