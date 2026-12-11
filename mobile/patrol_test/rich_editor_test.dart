import 'dart:io';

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
/// rest of the toolbar, images and links, the keyboard opening by itself.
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

  testApp(
    'A table is inserted, filled cell by cell and resized, and is saved as a markdown table',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Tableau owner');
      final team = await backend.newTeam(owner, 'Equipe tableau');
      final teamSlug = team['slug'] as String;
      final ride = await backend.newRide(owner, teamSlug, 'Sortie tableau');
      final rideSlug = ride['slug'] as String;
      final rideName = ride['name'] as String;

      await openAppSignedIn($, owner);
      await openLink($, Paths.rideEdit(teamSlug, rideSlug));
      await modules.rideEditor.waitUntilShown();
      await modules.richEditor.openFromRideEditor();

      // Three rows of two columns, the caret in the first cell; Enter goes to the next one.
      await modules.richEditor.tapTableTool('insertTable');
      await modules.richEditor.waitUntilTableTool('deleteTable');
      const cells = ['Lieu', 'Km', 'Mairie', '0', 'Col', '42'];
      for (final (index, cell) in cells.indexed) {
        if (index > 0) await modules.richEditor.pressEnter();
        await modules.richEditor.writeAtCaret(cell);
        await modules.richEditor.waitUntilRideEditorReads(cell);
      }

      // A row after the last, filled; a column after, taken off again.
      await modules.richEditor.tapTableTool('rowAfter');
      await modules.richEditor.pressEnter();
      await modules.richEditor.writeAtCaret('Arrivée');
      await modules.richEditor.waitUntilRideEditorReads('Arrivée');
      await modules.richEditor.pressEnter();
      await modules.richEditor.writeAtCaret('87');
      await modules.richEditor.waitUntilRideEditorReads('87');
      await modules.richEditor.tapTableTool('columnAfter');
      await modules.richEditor.pressEnter();
      await modules.richEditor.writeAtCaret('De trop');
      await modules.richEditor.waitUntilRideEditorReads('De trop');
      await modules.richEditor.tapTableTool('deleteColumn');

      await modules.richEditor.back();
      await modules.rideEditor.save();
      await modules.rideEditor.waitUntilRideTitleIs(rideName);
      final saved = await backend.ride(owner, teamSlug, rideSlug);
      final markdown = (saved['media'] as Json)['markdown'] as String;
      final rows = [
        for (final line in markdown.split('\n'))
          if (line.trim().startsWith('|'))
            line.split('|').map((cell) => cell.trim()).join('|'),
      ];
      expect(rows, [
        '|Lieu|Km|',
        '|---|---|',
        '|Mairie|0|',
        '|Col|42|',
        '|Arrivée|87|',
      ], reason: 'the saved description is « $markdown »');
    },
    // On Android the test hook's keystrokes do not stick in a cell: the text the form read is
    // gone once Enter moves on, and the table is saved empty. A real Gboard keyboard keeps it
    // (recette of 11 December 2026, ledger MOB-161): the hook is at fault, not the editor.
    skip: Platform.isAndroid,
  );
}
