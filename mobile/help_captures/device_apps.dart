import 'capture.dart';

/// The app's captures of « Installer Pédalons sur un Karoo ou un Garmin » (`device-apps`).
Future<void> deviceApps(HelpCapture capture) async {
  final backend = capture.backend;
  final viewer = await capture.signIn('viewer');
  Future<void> unpairAll() async {
    for (final device in await backend.pairedDevices(viewer)) {
      await backend.status(
        viewer,
        'DELETE',
        '/api/users/me/devices/${device['id']}',
      );
    }
  }

  await unpairAll();
  final flow = await backend.startDeviceFlow('karoo');
  await capture.open(
    viewer,
    '${Paths.deviceVerifyKaroo()}?code=${flow['userCode']}',
  );
  await capture.$(keys.device.confirm).waitUntilExists();
  await capture.$(keys.device.authorizeButton).scrollTo();
  await capture.shot(
    'device-apps-authorize',
    highlight: [find.byKey(keys.device.authorizeButton)],
  );

  await backend.pairDevice(viewer, 'karoo');
  final id = (await backend.pairedDevices(viewer)).single['id'] as String;
  await capture.open(viewer, Paths.profileDevices());
  await capture.modules.profileSettings.waitUntilDeviceIsListed(id);
  await capture.shot(
    'device-apps-paired',
    highlight: [find.byKey(keys.profile.unpairDevice(id))],
  );
  await unpairAll();
}
