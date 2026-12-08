import 'capture.dart';

/// The app's capture of « Comprendre les offres » (`plans`).
Future<void> plans(HelpCapture capture) async {
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.teamAdminMembers(capture.club.team));
  await capture.modules.teamMembersAdmin.waitUntilShown();
  final count = find.textContaining(RegExp(r'/\s25'));
  await capture.$(count).waitUntilVisible();
  await capture.shot('plans-members', highlight: [count]);
}
