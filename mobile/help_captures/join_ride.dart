import 'capture.dart';

/// The app's captures of « Participer à une sortie » (`join-ride`).
Future<void> joinRide(HelpCapture capture) async {
  final club = capture.club;
  final backend = capture.backend;
  final viewer = await capture.signIn('viewer');
  final ride = '/api/teams/${club.team}/rides/${club.ride}';
  for (final id in await backend.registeredGroupIds(
    viewer,
    club.team,
    club.ride,
  )) {
    await backend.post(viewer, '$ride/groups/$id/leave');
  }
  final [fast, intermediate, _] = club.groups;

  await capture.open(viewer, Paths.ride(club.team, club.ride));
  final module = capture.modules.ride;
  await module.waitUntilShown();
  await capture.bringToTop(keys.ride.group(fast));
  await capture.shot(
    'join-ride-groups',
    highlight: [find.byKey(keys.ride.groupJoinButton(intermediate))],
  );

  await module.join(intermediate);
  // One's own group comes first once registered.
  await capture.bringToTop(keys.ride.group(intermediate));
  await capture.shot(
    'join-ride-joined',
    highlight: [
      find.byKey(keys.ride.groupSwitchButton(fast)),
      find.byKey(keys.ride.groupLeaveButton(intermediate)),
    ],
  );
}
