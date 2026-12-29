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

  final link = '/api/teams/$team/invite-link';
  await backend.status(admin, 'DELETE', link);
  await capture.open(admin, Paths.teamAdminMembers(team));
  await module.waitUntilShown();
  await capture.bringToStart(keys.teamAdminMembers.inviteLinkButton);
  await capture.$(keys.teamAdminMembers.inviteLinkButton).tap();
  // Made then read again: `answers.ts` puts right the address of a link that is read, not made.
  await capture.$(keys.teamAdminMembers.inviteLinkCreate).tap();
  await capture.$(keys.teamAdminMembers.inviteLinkCopy).waitUntilVisible();
  await capture.open(admin, Paths.teamAdminMembers(team));
  await module.waitUntilShown();
  await capture.bringToStart(keys.teamAdminMembers.inviteLinkButton);
  await capture.$(keys.teamAdminMembers.inviteLinkButton).tap();
  await capture.$(keys.teamAdminMembers.inviteLinkCopy).waitUntilVisible();
  await capture.shot(
    'invite-members-link',
    highlight: [find.byKey(keys.teamAdminMembers.inviteLinkCopy)],
  );
  await backend.status(admin, 'DELETE', link);

  // The demo club is private and takes no request: one is answered in place of the server.
  await capture.scene('join-request');
  const request = '0h4a8xzk8jv80';
  await capture.open(admin, Paths.teamAdminMembers(team));
  await module.waitUntilShown();
  await capture
      .$(keys.teamAdminMembers.acceptRequest(request))
      .waitUntilVisible();
  await capture.bringToStart(keys.teamAdminMembers.acceptRequest(request));
  await capture.shot(
    'invite-members-requests',
    highlight: [
      find.byKey(keys.teamAdminMembers.acceptRequest(request)),
      find.byKey(keys.teamAdminMembers.declineRequest(request)),
    ],
  );
  await capture.scene(null);
}
