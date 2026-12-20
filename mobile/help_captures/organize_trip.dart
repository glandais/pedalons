import 'capture.dart';

/// The app's captures of « Organiser un voyage » (`organize-trip`): the demo trip's form.
Future<void> organizeTrip(HelpCapture capture) async {
  final julien = await capture.signIn('julien');
  await capture.open(
    julien,
    Paths.tripEdit(capture.club.team, capture.club.trip),
  );
  await capture.modules.tripEditor.waitUntilShown();
  await capture.shot(
    'organize-trip-form',
    highlight: [
      find.byKey(keys.tripEditor.nameField),
      // Under the save bar on a small screen.
      if (capture.isClear(find.byKey(keys.tripEditor.dateRow)))
        find.byKey(keys.tripEditor.dateRow),
    ],
  );

  await capture.bringToTop(keys.tripEditor.stage(0), above: 16);
  await capture.shot(
    'organize-trip-stage',
    highlight: [
      find.byKey(keys.tripEditor.stageDate(0)),
      find.byKey(keys.tripEditor.stageStartPlace(0)),
      // The route the caption speaks of, when the page holds it.
      if (capture.isClear(find.byKey(keys.tripEditor.stageRoute(0))))
        find.byKey(keys.tripEditor.stageRoute(0)),
    ],
  );
}
