import 'capture.dart';

/// The app's captures of « Rejoindre un voyage » (`join-trip`).
Future<void> joinTrip(HelpCapture capture) async {
  final club = capture.club;
  final viewer = await capture.signIn('viewer');
  final path = '/api/teams/${club.team}/trips/${club.trip}';
  // The viewer may be in it from the last run.
  await capture.backend.status(viewer, 'POST', '$path/leave');
  final Json second =
      ((await capture.backend.get(viewer, path))['stages'] as List)
          .cast<Json>()[1];
  final String stage = second['slug'] as String;

  await capture.open(viewer, Paths.trip(club.team, club.trip));
  final module = capture.modules.trip;
  await module.waitUntilShown();
  await capture.shot(
    'join-trip-detail',
    highlight: [find.byKey(keys.trip.joinButton)],
  );

  // The trip's climbs on « Tous », a card per stage (ledger MOB-266).
  await capture.bringToTop(keys.trip.climbsOverview);
  await capture.shot('join-trip-climbs-all');
  await capture.open(viewer, Paths.trip(club.team, club.trip));
  await module.waitUntilShown();

  await module.join();
  // A stage chosen in the pinned bar of the trip's stages, on the same page (ledger MOB-261), as
  // the site's picture shows it: its pill checked, its name, its « GPS » in the header — the
  // stage's route, read with the map's batch —, the one map on its route.
  await module.selectStage(stage);
  await module.waitUntilStageIs(second['name'] as String);
  await capture.$(keys.trip.gps).waitUntilVisible();
  await capture.shot(
    'join-trip-stages',
    highlight: [
      find.byKey(keys.trip.gps),
      find.byKey(keys.trip.stageChip(stage)),
    ],
  );
  await capture.backend.status(viewer, 'POST', '$path/leave');
}
