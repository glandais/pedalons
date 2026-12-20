import 'capture.dart';

/// Reserved by RFC 2606: no such address can belong to anyone.
const String _invitee = 'manon.leroy@example.com';

/// The app's captures of « Inviter des membres » (`invite-members`).
Future<void> inviteMembers(HelpCapture capture) async {
  final team = capture.club.team;
  final backend = capture.backend;
  final admin = await capture.signIn('julien');
  Future<void> cancelInvitations() async {
    for (final invitation in await backend.pendingInvitations(admin, team)) {
      await backend.status(
        admin,
        'DELETE',
        '/api/teams/$team/invitations/${invitation['id']}',
      );
    }
  }

  await cancelInvitations();
  await capture.open(admin, Paths.teamAdminMembers(team));
  final module = capture.modules.teamMembersAdmin;
  await module.waitUntilShown();
  await module.openInviteSheet();
  await capture.$(keys.teamAdminMembers.inviteEmailField).enterText(_invitee);
  await capture.shot(
    'invite-members-form',
    highlight: [find.byKey(keys.teamAdminMembers.inviteSubmit)],
  );

  await capture.$(keys.teamAdminMembers.inviteSubmit).tap();
  await module.waitUntilInviteSheetIsGone();
  final pending = await backend.pendingInvitations(admin, team);
  final id = pending.single['id'] as String;
  await module.waitUntilInvitationIsShown(id);
  await module.scrolledUpTo(keys.teamAdminMembers.inviteButton);
  // The page from its start, the counter included, unless the buttons are then out of reach.
  await capture.bringToStart(keys.teamAdminMembers.inviteButton);
  if (!capture.isClear(
    find.byKey(keys.teamAdminMembers.invitationRevoke(id)),
  )) {
    await capture.bringToTop(keys.teamAdminMembers.pendingSection, above: 8);
  }
  await capture.waitUntilNoMessage();
  await capture.shot(
    'invite-members-pending',
    highlight: [
      find.byKey(keys.teamAdminMembers.invitationResend(id)),
      find.byKey(keys.teamAdminMembers.invitationRevoke(id)),
    ],
  );
  await cancelInvitations();
}
