import 'common.dart';

/// The rich text editor full screen (ledger `MOB-160`), from the ride editor: the form's text
/// field opens the site's Tiptap editor in a WebView, text written there comes back to the form
/// (rendered in the field), and « Enregistrer » sends it — checked through the API.
///
/// The text is typed through the app's test-only hook (`modules.richEditor.write`,
/// `RichMarkdownEditorDebug.insertText`): Patrol cannot type inside the WebView. Everything
/// after the keystroke — the page's `change` message, the form's controller, the request and
/// what the server stores — is the real thing.
///
/// Not covered (unit and widget tests drive them, `rich_markdown_editor_field_test`): the
/// toolbar, images and links, the keyboard opening by itself.
void main() {
  testApp(
    'A team administrator writes a ride\'s description in the rich editor and saves it',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Riche owner');
      final team = await backend.newTeam(owner, 'Equipe texte riche');
      final teamSlug = team['slug'] as String;
      final ride = await backend.newRide(owner, teamSlug, 'Sortie texte riche');
      final rideSlug = ride['slug'] as String;
      final rideName = ride['name'] as String;

      await openAppSignedIn($, owner);
      await openLink($, Paths.rideEdit(teamSlug, rideSlug));
      await modules.rideEditor.waitUntilShown();

      // The field opens the editor full screen; text written there reaches the form.
      await modules.richEditor.openFromRideEditor();
      final text = unique('Rendez-vous au parking');
      await modules.richEditor.write(text);
      await modules.richEditor.waitUntilRideEditorReads(text);

      // Back in the form: the field renders the text.
      await modules.richEditor.back();
      expect(modules.richEditor.rideEditorFieldShows(text), isTrue);

      // « Enregistrer »: the description the API reads holds the text.
      await modules.rideEditor.save();
      await modules.rideEditor.waitUntilRideTitleIs(rideName);
      final saved = await backend.ride(owner, teamSlug, rideSlug);
      expect(
        ((saved['media'] as Json)['markdown'] as String).contains(text),
        isTrue,
        reason:
            'the saved description is « ${(saved['media'] as Json)['markdown']} »',
      );
    },
  );
}
