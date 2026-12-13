import 'capture.dart';

/// The app's captures of « Rejoindre un voyage » (`join-trip`).
Future<void> joinTrip(HelpCapture capture) async {
  final club = capture.club;
  final viewer = await capture.signIn('viewer');
  final path = '/api/teams/${club.team}/trips/${club.trip}';
  // The viewer may be in it from the last run.
  await capture.backend.status(viewer, 'POST', '$path/leave');
  final Json trip = await capture.backend.get(viewer, path);
  final first = ((trip['stages'] as List).first as Json)['slug'] as String;

  await capture.open(viewer, Paths.trip(club.team, club.trip));
  final module = capture.modules.trip;
  await module.waitUntilShown();
  await capture.shot(
    'join-trip-detail',
    highlight: [find.byKey(keys.trip.joinButton)],
  );

  await module.join();
  await capture.bringToTop(keys.trip.stagesSection);
  await capture.shot(
    'join-trip-stages',
    highlight: [find.byKey(keys.trip.stageGps(first))],
  );
  await capture.backend.status(viewer, 'POST', '$path/leave');
}
