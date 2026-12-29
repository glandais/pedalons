import 'capture.dart';

/// The app's captures of « Annoncer dans Slack, Discord ou Mattermost » (`webhook`): the hook is
/// `answers.ts`'s, never saved on the stack.
Future<void> webhook(HelpCapture capture) async {
  final $ = capture.$;
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.teamSettings(capture.club.team));
  await capture.modules.teamEditor.waitUntilShown();
  await (await capture.modules.ride.scrolledTo(keys.teamEditor.webhookRow))
      .tap();
  await $(keys.teamWebhook.maskedUrl).waitUntilVisible();
  // The test button whole above the save bar, the URL still in sight.
  await capture.bringClear(
    keys.teamWebhook.testButton,
    above: keys.teamWebhook.saveButton,
  );
  await capture.shot(
    'webhook-form',
    highlight: [
      find.byKey(keys.teamWebhook.maskedUrl),
      find.byKey(keys.teamWebhook.saveButton),
    ],
  );

  await $(keys.teamWebhook.testButton).tap();
  await $(keys.teamWebhook.testResult).waitUntilExists();
  await capture.bringToTop(keys.teamWebhook.testResult, above: 120);
  await capture.shot(
    'webhook-test',
    highlight: [find.byKey(keys.teamWebhook.testResult)],
  );

  // The comments' own hook (NOTIF-23), in the same sheet.
  await capture.open(julien, Paths.teamSettings(capture.club.team));
  await capture.modules.teamEditor.waitUntilShown();
  await (await capture.modules.ride.scrolledTo(
    keys.teamEditor.commentWebhookRow,
  )).tap();
  await $(keys.teamWebhook.maskedUrl).waitUntilVisible();
  await capture.bringClear(
    keys.teamWebhook.testButton,
    above: keys.teamWebhook.saveButton,
  );
  await capture.shot(
    'webhook-comments-form',
    highlight: [
      find.byKey(keys.teamWebhook.maskedUrl),
      find.byKey(keys.teamWebhook.saveButton),
    ],
  );
}
