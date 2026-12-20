import 'capture.dart';

/// The app's captures of « Utiliser les outils GPX sans équipe » (`gpx-tools`).
Future<void> gpxTools(HelpCapture capture) async {
  final viewer = await capture.signIn('viewer');
  await capture.deleteGpxFiles(viewer);
  await capture.open(viewer, Paths.gpxTools());
  await capture.modules.gpxTools.waitUntilHubShown();
  await capture.shot('gpx-tools-home');

  final name = capture.language == 'fr' ? 'Tour du lac' : 'Lake loop';
  final id = await capture.uploadGpxFile(viewer, name);
  await capture.open(viewer, Paths.gpxToolsView(id));
  await capture.modules.gpxTools.waitUntilTitleIs(name);
  await capture.bringToTop(keys.gpxTools.previewTitle, above: 16);
  await capture.shot(
    'gpx-tools-file',
    highlight: [
      find.byKey(keys.gpxTools.shareButton),
      find.byKey(keys.gpxTools.moreButton),
    ],
  );
  await capture.deleteGpxFiles(viewer);
}
