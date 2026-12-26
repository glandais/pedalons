import 'package:material_ui/material_ui.dart' show Text;

import 'capture.dart';

/// The app's captures of « Gérer les rôles » (`manage-roles`).
Future<void> manageRoles(HelpCapture capture) async {
  final viewer = await capture.signIn('viewer');
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.teamAdminMembers(capture.club.team));
  final members = capture.modules.teamMembersAdmin;
  await members.waitUntilShown();
  await members.waitUntilMemberIsShown(viewer.id);
  // The push figures, above the list (answered by answers.ts).
  await capture.$(keys.teamAdminMembers.pushReach).waitUntilVisible();
  await capture.shot(
    'manage-roles-push-reach',
    highlight: [find.byKey(keys.teamAdminMembers.copyHelp)],
  );
  await capture.bringToStart(keys.teamAdminMembers.row(viewer.id));
  // The person's name, the row to touch, not the row across the screen.
  await capture.shot(
    'manage-roles-members',
    highlight: [
      find
          .descendant(
            of: find.byKey(keys.teamAdminMembers.row(viewer.id)),
            matching: find.text(viewer.displayName),
          )
          .first,
    ],
  );

  // The menu, then « Modifier le rôle »: the picture shows the choice of the role.
  await members.openMemberMenu(viewer.id);
  await capture.$(keys.teamAdminMembers.changeRoleAction).tap();
  final organizer = keys.teamAdminMembers.roleOption('ORGANIZER');
  await capture.$(organizer).waitUntilVisible();
  await capture.shot(
    'manage-roles-edit',
    highlight: [
      find
          .descendant(of: find.byKey(organizer), matching: find.byType(Text))
          .first,
    ],
  );
}
