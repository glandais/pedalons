import 'api/ad_editor_seed.dart';
import 'api/ads_seed.dart';
import 'common.dart';

/// Web counterpart: `EditAdPage` opened by a team administrator on someone else's ad. In the app
/// (ledgers `MOB-158`, `MOB-159`): the administrator gets the pencil, and the editor is served the
/// **blurred** point (`GET …/edit` to a non-author), so saving the form without touching the
/// position must not swap the seller's exact point for the cell centre — the backend keeps it
/// (`AdService.locationKeptOnUpdate`). Checked through the API, as the author reads it.
void main() {
  testApp(
    "A team administrator edits someone else's ad without touching its position: the exact point stays",
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final admin = await backend.newUser('Annonce admin');
      final author = await backend.newUser('Annonce vendeur');
      final team = await backend.newTeam(admin, 'Equipe annonce admin');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, author);
      // Off any ~1 km cell centre, so that a blurred point written back would show.
      const exact = [1.4893217, 48.4471853];
      final ad = await backend.newAdWithLocation(
        author,
        teamSlug,
        'Cadre carbone',
        locationDescription: 'Près de Chartres',
        lonLat: exact,
      );
      final adSlug = ad['slug'] as String;

      await openAppSignedIn($, admin);
      await openLink($, Paths.ad(teamSlug, adSlug));
      await modules.ad.waitUntilShown();
      expect(modules.adEditor.offersEdit, isTrue);
      await modules.adEditor.openEditor();
      expect(
        await modules.adEditor.positionRowShows('Position enregistrée'),
        isTrue,
      );
      final renamed = unique('Cadre renomme');
      await modules.adEditor.enterName(renamed);
      await modules.adEditor.save();
      await modules.adEditor.waitUntilAdTitleIs(renamed);

      final asAuthor = await backend.adEdit(author, teamSlug, adSlug);
      expect(asAuthor['name'], renamed);
      expect(asAuthor['locationDescription'], 'Près de Chartres');
      final coordinates =
          ((asAuthor['locationGeometry'] as Json)['coordinates'] as List)
              .cast<num>();
      expect(coordinates.length, 2);
      expect((coordinates[0] - exact[0]).abs() < 1e-9, isTrue);
      expect((coordinates[1] - exact[1]).abs() < 1e-9, isTrue);
    },
  );
}
