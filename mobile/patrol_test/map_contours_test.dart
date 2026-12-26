import 'common.dart';

/// « Courbes de niveau » in the sheet of a map's layers (ledger `MOB-252`): off at first, and one
/// setting for every map — turned on over the blank map, it is on over the routes' map, and off
/// again from there.
///
/// No web counterpart: the site computes its lines itself (ledger `WEB-319`), without an end-to-end
/// test. The lines are drawn by the native map, which Patrol cannot read: the test checks what each
/// map is given, from the tiles the stack's `GET /api/config` serves.
void main() {
  testApp(
    'The contour lines turned on over a map are on over another one, and off again from there',
    ($, modules, apiClients) async {
      final rider = await apiClients.backend.newUser('Courbes de niveau');

      await openAppSignedIn($, rider);
      await openLink($, Paths.gpxToolsBlankMap());
      await modules.mapLayers.waitUntilContoursAre(shown: false);
      await modules.mapLayers.toggleContours();
      await modules.mapLayers.waitUntilContoursAre(shown: true);

      await openLink($, Paths.home());
      await modules.home.waitUntilShown();
      await modules.routes.goToRoutes();
      await modules.mapLayers.waitUntilContoursAre(shown: true);
      await modules.mapLayers.toggleContours();
      await modules.mapLayers.waitUntilContoursAre(shown: false);

      await openLink($, Paths.gpxToolsBlankMap());
      await modules.mapLayers.waitUntilContoursAre(shown: false);
    },
  );
}
