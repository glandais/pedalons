import 'capture.dart';

/// The app's captures of « Rejoindre un voyage » (`join-trip`).
Future<void> joinTrip(HelpCapture capture) async {
  final club = capture.club;
  final viewer = await capture.signIn('viewer');
  final path = '/api/teams/${club.team}/trips/${club.trip}';
  // The viewer may be in it from the last run.
  await capture.backend.status(viewer, 'POST', '$path/leave');

  await capture.open(viewer, Paths.trip(club.team, club.trip));
  final module = capture.modules.trip;
  await module.waitUntilShown();
  await capture.shot(
    'join-trip-detail',
    highlight: [find.byKey(keys.trip.joinButton)],
  );

  await module.join();
  // The stage cards under the pinned bar of the trip's stages, which opens a
  // stage in place (ledger MOB-261): a stage's « GPS » is in its view's header.
  await capture.bringToTop(keys.trip.stagesSection);
  await capture.shot(
    'join-trip-stages',
    highlight: [find.byKey(keys.trip.stageBar)],
  );
  await capture.backend.status(viewer, 'POST', '$path/leave');
}
