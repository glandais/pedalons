import 'api/ad_editor_seed.dart';
import 'common.dart';

/// Web counterpart: `CreateAdPage` / `EditAdPage` and the menu of `AdDetailPage`. In the app since
/// ledger `MOB-158`: any member publishes an ad, its author edits it from the pencil and manages it
/// from « Gérer l'annonce » (ledger `MOB-159` for this test). What leaves the app is checked
/// through the API.
///
/// The author is a plain member: neither the restoration (only a team administrator reads a
/// deleted ad back) nor the address (slug) change is theirs. The administrator's side is
/// `ad_editor_admin_test`.
///
/// Not covered here: the photo library and the document picker (native dialogs), the description
/// (the rich text editor is a WebView), the position on the map (its sheet searches an address
/// through the geocoding provider, which the e2e stack calls for real), a rental and its period,
/// tags.
void main() {
  testApp(
    'A member publishes an ad, finds the draft, publishes, edits, unpublishes and deletes it',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Annonce owner');
      final member = await backend.newUser('Annonce membre');
      final team = await backend.newTeam(owner, 'Equipe annonce');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, member);

      // Création depuis la liste des annonces : un brouillon, sans photo ni position.
      await openAppSignedIn($, member);
      await openLink($, Paths.teamAds(teamSlug));
      await modules.adEditor.openFromList();
      final name = unique('Velo edite');
      await modules.adEditor.enterName(name);
      await modules.adEditor.enterPrice('120');
      await modules.adEditor.enterPlace('Atelier du centre');
      expect(
        await modules.adEditor.positionRowShows('Aucune position sur la carte'),
        isTrue,
      );
      await modules.adEditor.save();
      await modules.adEditor.waitUntilAdTitleIs(name);

      final adSlug = await eventually(
        () => backend.adSlugNamed(member, teamSlug, name),
        until: (slug) => slug != null,
        description: 'the created draft listed for its author',
        timeout: const Duration(seconds: 15),
      );
      final created = await backend.adEdit(member, teamSlug, adSlug!);
      expect(created['status'], 'DRAFT');
      expect(created['adType'], 'SALE');
      expect((created['price'] as num).toDouble(), 120);
      expect(created['locationDescription'], 'Atelier du centre');
      expect(created['locationGeometry'], isNull);

      // Retrouvée dans la liste, marquée « Brouillon » — seule la personne qui l'a écrite la voit.
      await modules.adEditor.leaveAd();
      await modules.adEditor.waitUntilListShowsDraft(adSlug);
      await modules.adEditor.openFromListCard(adSlug);

      // Publier depuis « Gérer l'annonce ».
      await modules.adEditor.publish();
      await eventually(
        () => backend.adEdit(member, teamSlug, adSlug),
        until: (ad) => ad['status'] == 'PUBLISHED',
        description: 'the ad published',
        timeout: const Duration(seconds: 15),
      );

      // Modifier depuis le crayon : le titre et le prix changent, le lieu et le statut restent.
      expect(modules.adEditor.offersEdit, isTrue);
      await modules.adEditor.openEditor();
      final renamed = unique('Velo renomme');
      await modules.adEditor.enterName(renamed);
      await modules.adEditor.enterPrice('95');
      await modules.adEditor.save();
      await modules.adEditor.waitUntilAdTitleIs(renamed);

      final edited = await backend.adEdit(member, teamSlug, adSlug);
      expect(edited['name'], renamed);
      expect((edited['price'] as num).toDouble(), 95);
      expect(edited['locationDescription'], 'Atelier du centre');
      expect(edited['status'], 'PUBLISHED');

      // Dépublier, après confirmation.
      await modules.adEditor.unpublish();
      await eventually(
        () => backend.adEdit(member, teamSlug, adSlug),
        until: (ad) => ad['status'] == 'DRAFT',
        description: 'the ad back to draft',
        timeout: const Duration(seconds: 15),
      );

      // Supprimer, après confirmation : l'écran se ferme, l'annonce disparaît pour son auteur.
      await modules.adEditor.delete();
      await eventually(
        () => backend.adOrNull(member, teamSlug, adSlug),
        until: (ad) => ad == null || ad['deleted'] == true,
        description: 'the ad deleted',
        timeout: const Duration(seconds: 15),
      );
      // A deleted ad is not read back, not even by the team's administrator (`AdService.getDto`
      // goes through `findBySlug`; only the restore looks the deleted ones up).
      expect(await backend.adOrNull(owner, teamSlug, adSlug), isNull);

      // Le lien `…/annonces/nouvelle` ouvre l'éditeur, vide.
      await openLink($, Paths.adNew(teamSlug));
      await modules.adEditor.waitUntilShown();
      expect(modules.adEditor.nameText, isEmpty);
    },
  );
}
