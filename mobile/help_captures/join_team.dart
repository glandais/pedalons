import 'capture.dart';

/// The app's captures of « Trouver et rejoindre une équipe » (`join-team`).
Future<void> joinTeam(HelpCapture capture) async {
  final $ = capture.$;
  final team = capture.club.openTeam;
  final sophie = await capture.signIn('sophie');
  final viewer = await capture.signIn('viewer');
  await capture.open(viewer, Paths.teamsDiscover());
  await $(keys.teamsDiscover.searchField)
      .enterText(capture.club.openTeamSearch);
  final card = find.byKey(keys.teamsDiscover.card(team));
  await $(card).waitUntilVisible();
  await capture.shot(
    'join-team-list',
    highlight: [find.descendant(of: card, matching: find.byType(PdlButton))],
  );

  final invitation = await capture.backend.invite(sophie, team, viewer.email);
  try {
    await capture.open(viewer, Paths.teams());
    await capture.modules.teams.waitUntilInvitationIsShown(team);
    await capture.shot(
      'join-team-invitation',
      highlight: [find.byKey(keys.teams.invitationAcceptButton(team))],
    );
  } finally {
    await capture.backend.status(
      sophie,
      'DELETE',
      '/api/teams/$team/invitations/${invitation['id']}',
    );
  }
}
