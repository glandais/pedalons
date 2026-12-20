import 'capture.dart';

/// The app's captures of « Créer et régler une équipe » (`create-team`).
Future<void> createTeam(HelpCapture capture) async {
  final julien = await capture.signIn('julien');
  final editor = capture.modules.teamEditor;
  await capture.open(julien, Paths.teamsNew());
  await editor.waitUntilShown();
  await editor.enterName(
    capture.language == 'fr' ? 'Les Rouleurs du Semnoz' : 'Semnoz Riders',
  );
  // Typing scrolls the field under the bar.
  await capture.bringToTop(keys.teamEditor.nameField, above: 80);
  // Not the save bar: the band ends above it, on the last line of the list that is whole.
  await capture.shot(
    'create-team-form',
    highlight: [find.byKey(keys.teamEditor.nameField)],
  );

  await capture.open(julien, Paths.teamSettings(capture.club.team));
  await editor.waitUntilShown();
  await capture.bringToTop(keys.teamEditor.visibilityRow, above: 56);
  await capture.shot('create-team-settings');
}
