import 'capture.dart';

/// The app's captures of « Ajouter un parcours » (`add-route`).
Future<void> addRoute(HelpCapture capture) async {
  final $ = capture.$;
  // What lets the scenario know when the planner has drawn.
  capture.modules.routeEditor.enablePlannerTestCommands();
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.routes(capture.club.team));
  await capture.modules.routeEditor.waitUntilTeamRoutesShown();
  await $(keys.routes.createMenuButton).tap();
  await $(keys.routes.importGpxRow).waitUntilVisible();
  await capture.shot(
    'add-route-menu',
    highlight: [
      find.byKey(keys.routes.importGpxRow),
      find.byKey(keys.routes.drawRow),
    ],
  );

  // The planner on a proposal of the generator: in its WebView, a point cannot be placed by a tap.
  await $(keys.routes.generateRow).tap();
  final generator = capture.modules.routeGenerator;
  await generator.waitUntilShown();
  await generator.generate();
  await generator.waitUntilProposalsShown();
  await generator.useProposal();
  await capture.shot('add-route-draw');
}
