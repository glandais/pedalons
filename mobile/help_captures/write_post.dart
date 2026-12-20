import 'capture.dart';

/// The app's captures of « Écrire une publication » (`write-post`): the draft with a picture and a
/// file the site's scenario made, then the menu of the month's post.
Future<void> writePost(HelpCapture capture) async {
  final $ = capture.$;
  final club = capture.club;
  final julien = await capture.signIn('julien');
  final slug = capture.language == 'fr'
      ? 'commande-groupee-de-maillots'
      : 'club-jersey-group-order';
  if (await capture.backend.findPost(julien, club.team, slug) == null) {
    capture.missing('post « $slug »', 'write-post');
  }

  await capture.open(julien, Paths.postEdit(club.team, slug));
  await $(keys.postEditor.nameField).waitUntilVisible();
  await capture.bringToTop(keys.postEditor.markdownField, above: 32);
  // The add buttons, not the text; the attachments' is often under the bar, its list above.
  final addImage = find.byKey(keys.rideEditor.imageAddButton);
  final addFile = find.byKey(keys.rideEditor.attachmentAddButton);
  await capture.shot(
    'write-post-media',
    highlight: [
      if (capture.isClear(addImage)) addImage,
      if (capture.isClear(addFile)) addFile,
    ],
  );

  await capture.bringToTop(keys.postEditor.visibility, above: 32);
  await capture.shot(
    'write-post-editor',
    highlight: [
      find.byKey(keys.postEditor.visibility),
      find.byKey(keys.postEditor.status),
    ],
  );

  await capture.open(julien, Paths.post(club.team, club.posts.first));
  await $(keys.post.moreButton).tap();
  await $(keys.postManage.unpublish).waitUntilVisible();
  await capture.shot(
    'write-post-menu',
    highlight: [
      find.byKey(keys.postManage.unpublish),
      find.byKey(keys.postManage.cancel),
      find.byKey(keys.postManage.delete),
    ],
  );
}
