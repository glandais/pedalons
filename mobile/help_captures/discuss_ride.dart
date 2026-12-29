import 'capture.dart';

/// The app's capture of « Discuter d'une sortie » (`discuss-ride`, ledger MSG-2): messaging is
/// turned on for the demo club, whose ride's comments become its discussion, then off again — the
/// other pages show the comments.
Future<void> discussRide(HelpCapture capture) async {
  final club = capture.club;
  final backend = capture.backend;
  final viewer = await capture.signIn('viewer');
  final id =
      (await backend.get(viewer, '/api/teams/${club.team}'))['id'] as String;
  await backend.turnMessagingOn(id);
  try {
    await capture.open(viewer, Paths.ride(club.team, club.ride));
    await capture.modules.ride.waitUntilShown();
    await capture.modules.messages.openTeamDiscussion();
    await capture.modules.messages.waitUntilThreadIsShown();
    await capture.shot(
      'discuss-ride-team',
      highlight: [find.byKey(keys.messages.field)],
    );
  } finally {
    await backend.turnMessagingOff(id);
  }
}
