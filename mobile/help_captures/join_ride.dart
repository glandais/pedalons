import 'package:pedalons/keys.dart';

import '../patrol_test/api/api_clients.dart';
import 'capture.dart';

/// The app's captures of « Participer à une sortie » (`join-ride`).
Future<void> joinRide(HelpCapture capture) async {
  final club = capture.club;
  final backend = ApiClients().backend;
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

  await openAppSignedIn(capture.$, viewer, locale: capture.language);
  await openLink(capture.$, Paths.ride(club.team, club.ride));
  final module = capture.modules.ride;
  await module.waitUntilShown();
  await capture.bringToTop(keys.ride.group(fast));
  await capture.shot(
    'join-ride-groups',
    highlight: [keys.ride.groupJoinButton(intermediate)],
  );

  await module.join(intermediate);
  // One's own group comes first once registered.
  await capture.bringToTop(keys.ride.group(intermediate));
  await capture.shot(
    'join-ride-joined',
    highlight: [
      keys.ride.groupSwitchButton(fast),
      keys.ride.groupLeaveButton(intermediate),
    ],
  );
}
