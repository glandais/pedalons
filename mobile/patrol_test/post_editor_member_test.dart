import 'common.dart';

/// Web counterpart: `EditPostPage` redirects a plain member to the post. In the app (ledgers
/// `MOB-164`, `MOB-157`), a member reads the post with no pencil, its `⋯` is the moderation menu
/// and not « Gérer la publication », and the editor links opened by hand show the refusal rather
/// than a form that would end in a 403.
void main() {
  testApp(
    'A plain member gets no pencil nor « Gérer la publication » on a post, and a refusal from the editor links',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Publication refus owner');
      final member = await backend.newUser('Publication refus membre');
      final team = await backend.newTeam(owner, 'Equipe publication refus');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, member);
      final post = await backend.newPost(owner, teamSlug, 'Publication gardee');
      final postSlug = post['slug'] as String;

      await openAppSignedIn($, member);
      await openLink($, Paths.post(teamSlug, postSlug));
      await modules.post.waitUntilShown();
      expect(modules.postEditor.offersEdit, isFalse);

      await modules.post.openMoreMenu();
      await modules.moderation.waitUntilMenuIsShown();
      expect(modules.moderation.menuOffersReport, isTrue);
      expect(modules.postEditor.menuOffersManage, isFalse);

      await openLink($, Paths.postEdit(teamSlug, postSlug));
      expect(await modules.postEditor.showsForbidden(), isTrue);

      await openLink($, Paths.postNew(teamSlug));
      expect(await modules.postEditor.showsForbidden(), isTrue);
    },
  );
}
