import 'package:flutter_test/flutter_test.dart';

import 'module.dart';

/// The post editor (ledger `MOB-164`) and an organizer's gestures on a post page: the pencil,
/// and the « Gérer la publication » menu behind `⋯`.
final class PostEditor extends Module {
  PostEditor(super.$);

  /// The team dashboard's « Créer » menu → « Créer une publication ».
  Future<void> openFromDashboard() async {
    await (await scrolledTo(keys.teamDashboard.createMenuButton)).tap();
    await $(keys.teamDashboard.newPostButton).tap();
    await waitUntilShown();
  }

  Future<void> waitUntilShown() async {
    await $(keys.postEditor.nameField).waitUntilVisible();
  }

  /// The refusal someone who may not write a post reads instead of the form.
  Future<bool> showsForbidden() async {
    await $(keys.postEditor.forbidden).waitUntilExists();
    return !isShown(keys.postEditor.saveButton);
  }

  /// Types the title only: the body is the rich text editor, a WebView, and stays empty.
  Future<void> enterName(String name) async {
    await $(keys.postEditor.nameField).enterText(name);
  }

  /// « Créer la publication » or « Enregistrer », then waits for the editor to leave.
  Future<void> save() async {
    await $(keys.postEditor.saveButton).tap();
    await waitUntilGone(
      keys.postEditor.saveButton,
      timeout: const Duration(seconds: 20),
    );
  }

  // ── On the post page ──────────────────────────────────────────────────

  /// Waits until the post page's title reads [name] — after a save, the page reloads.
  Future<void> waitUntilPostTitleIs(String name) async {
    await $(keys.post.title).waitUntilVisible();
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (!shows(keys.post.title, name)) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('post title never read « $name »');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// The post page's back arrow, back to the screen it was opened from.
  Future<void> leavePost() async {
    await $(keys.post.backButton).tap();
    await waitUntilGone(keys.post.title);
  }

  bool get offersEdit => isShown(keys.postManage.editButton);

  Future<void> openEditor() async {
    await $(keys.postManage.editButton).tap();
    await waitUntilShown();
  }

  /// Whether the open `⋯` menu is « Gérer la publication » — any of its rows — rather than the
  /// moderation menu alone.
  bool get menuOffersManage => [
    keys.postManage.publish,
    keys.postManage.unpublish,
    keys.postManage.cancel,
    keys.postManage.delete,
    keys.postManage.restore,
    keys.postManage.report,
  ].any(isShown);

  /// Publishes a draft from the « Gérer la publication » menu.
  Future<void> publish() async {
    await $(keys.post.moreButton).tap();
    await $(keys.postManage.publish).tap();
    await waitUntilGone(keys.postManage.publish);
  }

  /// Puts a published post back to draft, through its confirmation.
  Future<void> unpublish() async {
    await $(keys.post.moreButton).tap();
    await $(keys.postManage.unpublish).tap();
    await _confirm();
  }

  /// Deletes the post through its confirmation: the page closes.
  Future<void> delete() async {
    await $(keys.post.moreButton).tap();
    await $(keys.postManage.delete).tap();
    await _confirm();
    await waitUntilGone(keys.post.title, timeout: const Duration(seconds: 20));
  }

  /// Waits for the banner of a deleted post — only the team's administrators read one.
  Future<void> waitUntilDeletedBannerIsShown() async {
    await $(keys.postManage.deletedBanner).waitUntilExists();
  }

  /// Restores a deleted post from the menu, its only row: the banner goes.
  Future<void> restore() async {
    await $(keys.post.moreButton).tap();
    await $(keys.postManage.restore).tap();
    await waitUntilGone(
      keys.postManage.deletedBanner,
      timeout: const Duration(seconds: 20),
    );
  }

  Future<void> _confirm() async {
    await $(keys.profile.confirmDestructiveButton).waitUntilVisible();
    await $(keys.profile.confirmDestructiveButton).tap();
    await waitUntilGone(keys.profile.confirmDestructiveButton);
  }

  // ── On the team dashboard ─────────────────────────────────────────────

  /// Waits until « À traiter » counts drafts and names [name] among them.
  Future<void> waitUntilDraftsToDoNames(String name) async {
    await scrolledIntoView(keys.teamDashboard.todoDrafts);
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (!shows(keys.teamDashboard.todoDrafts, name)) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('« À traiter » never named the draft « $name »');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }
}
