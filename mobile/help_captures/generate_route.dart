import 'capture.dart';

/// The app's captures of « Générer un parcours » (`generate-route`).
Future<void> generateRoute(HelpCapture capture) async {
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.routeGenerate(capture.club.team));
  final generator = capture.modules.routeGenerator;
  await generator.waitUntilShown();
  await capture.shot(
    'generate-route-form',
    highlight: [find.byKey(keys.routeGenerator.generateButton)],
  );

  await generator.generate();
  await generator.waitUntilProposalsShown();
  await capture.shot(
    'generate-route-proposals',
    highlight: [find.byKey(keys.routeGenerator.useButton)],
  );
}
