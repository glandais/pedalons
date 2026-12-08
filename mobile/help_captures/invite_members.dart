import 'package:pedalons/keys.dart';

import '../patrol_test/api/api_clients.dart';
import '../patrol_test/api/teams_content_seed.dart';
import 'capture.dart';

/// Reserved by RFC 2606: no such address can belong to anyone.
const String _invitee = 'manon.leroy@example.com';

/// The app's captures of « Inviter des membres » (`invite-members`).
Future<void> inviteMembers(HelpCapture capture) async {
  final team = capture.club.team;
  final backend = ApiClients().backend;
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
  await openAppSignedIn(capture.$, admin, locale: capture.language);
  await openLink(capture.$, Paths.teamAdminMembers(team));
  final module = capture.modules.teamMembersAdmin;
  await module.waitUntilShown();
  await module.openInviteSheet();
  await capture.$(keys.teamAdminMembers.inviteEmailField).enterText(_invitee);
  await capture.shot(
    'invite-members-form',
    highlight: [keys.teamAdminMembers.inviteSubmit],
  );

  await capture.$(keys.teamAdminMembers.inviteSubmit).tap();
  await module.waitUntilInviteSheetIsGone();
  final pending = await backend.pendingInvitations(admin, team);
  final id = pending.single['id'] as String;
  await module.waitUntilInvitationIsShown(id);
  await module.scrolledUpTo(keys.teamAdminMembers.inviteButton);
  await capture.waitUntilNoMessage();
  await capture.shot(
    'invite-members-pending',
    highlight: [
      keys.teamAdminMembers.invitationResend(id),
      keys.teamAdminMembers.invitationRevoke(id),
    ],
  );
  await cancelInvitations();
}
