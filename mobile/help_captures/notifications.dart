import 'capture.dart';

/// The app's captures of « Régler ses notifications » (`notifications`).
Future<void> notifications(HelpCapture capture) async {
  final $ = capture.$;
  final viewer = await capture.signIn('viewer');
  await capture.open(viewer, Paths.notifications());
  await $(keys.notifications.settingsButton).waitUntilVisible();
  await capture.shot(
    'notifications-inbox',
    highlight: [find.byKey(keys.notifications.settingsButton)],
  );

  await capture.open(viewer, Paths.profileNotifications());
  final chip = keys.notifications.channelChip('RIDE_PUBLISHED', 'PUSH');
  await $(chip).waitUntilVisible();
  await capture.shot('notifications-settings', highlight: [find.byKey(chip)]);
}
