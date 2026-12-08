import 'capture.dart';

/// The app's captures of « Exporter ses données ou supprimer son compte » (`data-account`).
Future<void> dataAccount(HelpCapture capture) async {
  final profile = capture.modules.profile;
  final viewer = await capture.signIn('viewer');
  await capture.open(viewer, Paths.profilePrivacy());
  await profile.scrolledTo(keys.profile.dataExportButton);
  await capture.shot(
    'data-account-export',
    highlight: [find.byKey(keys.profile.dataExportButton)],
  );

  await capture.open(viewer, Paths.profileAccount());
  await profile.scrolledTo(keys.profile.deleteAccountButton);
  await capture.shot(
    'data-account-delete',
    highlight: [find.byKey(keys.profile.deleteAccountButton)],
  );
}
