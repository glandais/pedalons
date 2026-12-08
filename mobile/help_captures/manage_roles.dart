import 'capture.dart';

/// The app's captures of « Gérer les rôles » (`manage-roles`).
Future<void> manageRoles(HelpCapture capture) async {
  final viewer = await capture.signIn('viewer');
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.teamAdminMembers(capture.club.team));
  final members = capture.modules.teamMembersAdmin;
  await members.waitUntilShown();
  await members.waitUntilMemberIsShown(viewer.id);
  await capture.shot(
    'manage-roles-members',
    highlight: [find.byKey(keys.teamAdminMembers.rowMore(viewer.id))],
  );

  await members.openMemberMenu(viewer.id);
  await capture.shot(
    'manage-roles-edit',
    highlight: [
      find.byKey(keys.teamAdminMembers.changeRoleAction),
      find.byKey(keys.teamAdminMembers.removeAction),
    ],
  );
}
