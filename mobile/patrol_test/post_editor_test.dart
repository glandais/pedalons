import 'api/post_editor_seed.dart';
import 'common.dart';

/// Web counterpart: `CreatePostPage` / `EditPostPage` and the menu of `PostDetailPage`. In the
/// app since ledger `MOB-164`: the post editor, the pencil of the post page and its « Gérer la
/// publication » menu (ledger `MOB-157` for this test). What leaves the app is checked through
/// the API.
///
/// A team administrator, not an organizer: only an administrator reads a deleted post back
/// (`IncludeDeletedService`), so as to restore it.
///
/// Not covered here: the body (the rich text editor is a WebView — the title alone is typed), the
/// photo library and the document picker (native dialogs), tags, the signature, the dates and a
/// scheduled publication, « Annuler la publication », the address (slug) change. « À traiter »
/// is read, not followed: its « Reprendre » button carries no key.
void main() {
  testApp(
    'A team administrator writes a draft post, publishes, unpublishes, deletes and restores it',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final admin = await backend.newUser('Publication admin');
      final team = await backend.newTeam(admin, 'Equipe publication');
      final teamSlug = team['slug'] as String;

      // Création depuis le tableau de bord : un brouillon, le titre seul.
      await openAppSignedIn($, admin);
      await openLink($, Paths.team(teamSlug));
      await modules.postEditor.openFromDashboard();
      final name = unique('Publication editee');
      await modules.postEditor.enterName(name);
      await modules.postEditor.save();
      await modules.postEditor.waitUntilPostTitleIs(name);

      final postSlug = await eventually(
        () => backend.postSlugNamed(admin, teamSlug, name),
        until: (slug) => slug != null,
        description: 'the created draft listed',
        timeout: const Duration(seconds: 15),
      );
      final created = (await backend.findPost(admin, teamSlug, postSlug!))!;
      expect(created['status'], 'DRAFT');
      expect(created['deleted'], isFalse);

      // Retrouvée dans « À traiter » du tableau de bord.
      await modules.postEditor.leavePost();
      await modules.postEditor.waitUntilDraftsToDoNames(name);

      // Modification depuis le crayon : le titre change, le statut reste.
      await openLink($, Paths.post(teamSlug, postSlug));
      await modules.postEditor.waitUntilPostTitleIs(name);
      expect(modules.postEditor.offersEdit, isTrue);
      await modules.postEditor.openEditor();
      final renamed = unique('Publication renommee');
      await modules.postEditor.enterName(renamed);
      await modules.postEditor.save();
      await modules.postEditor.waitUntilPostTitleIs(renamed);

      final edited = (await backend.findPost(admin, teamSlug, postSlug))!;
      expect(edited['name'], renamed);
      expect(edited['status'], 'DRAFT');

      // Publier, puis dépublier après confirmation.
      await modules.postEditor.publish();
      await eventually(
        () => backend.findPost(admin, teamSlug, postSlug),
        until: (post) => post?['status'] == 'PUBLISHED',
        description: 'the post published',
        timeout: const Duration(seconds: 15),
      );
      await modules.postEditor.unpublish();
      await eventually(
        () => backend.findPost(admin, teamSlug, postSlug),
        until: (post) => post?['status'] == 'DRAFT',
        description: 'the post back to draft',
        timeout: const Duration(seconds: 15),
      );

      // Supprimer après confirmation : l'écran se ferme.
      await modules.postEditor.delete();
      await eventually(
        () => backend.findPost(admin, teamSlug, postSlug),
        until: (post) => post?['deleted'] == true,
        description: 'the post deleted',
        timeout: const Duration(seconds: 15),
      );

      // Restaurer : l'administration rouvre la publication supprimée, sous son bandeau.
      await openLink($, Paths.post(teamSlug, postSlug));
      await modules.postEditor.waitUntilDeletedBannerIsShown();
      expect(modules.postEditor.offersEdit, isFalse);
      await modules.postEditor.restore();
      final restored = await eventually(
        () => backend.findPost(admin, teamSlug, postSlug),
        until: (post) => post?['deleted'] == false,
        description: 'the post restored',
        timeout: const Duration(seconds: 15),
      );
      expect(restored!['name'], renamed);
      expect(restored['status'], 'DRAFT');
    },
  );
}
