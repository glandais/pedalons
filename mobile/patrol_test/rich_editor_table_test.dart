import 'common.dart';

/// A table in the rich text editor (ledger `MOB-161`), from the ride editor: « Insérer un
/// tableau » in the toolbar, the cells filled, columns and rows added and removed with the
/// toolbar's table actions, and « Enregistrer » — the description the API reads holds the table
/// **in markdown**, never as a `<table>` (which neither the site nor the app renders).
///
/// The cells are typed through the app's test-only hook (`modules.richEditor.typeInCell`,
/// `RichMarkdownEditorDebug.typeInCell`): Patrol cannot type inside the WebView, and Enter from
/// cell to cell does not go through a synthetic key event the way it does from the keyboard.
/// The toolbar's buttons, the page's table commands, its `change` message, the form and what the
/// server stores are the real thing. Each action follows a keystroke in the cell it must act on:
/// the caret is where the text went.
///
/// The hook exists for Android: there, the text `rich_editor_test` types at the caret after
/// Enter does not stay in its cell, and that test is skipped. Enter from cell to cell is covered
/// on iOS by `rich_editor_test`; « - » and space, pasting, « Ligne avant » and « Supprimer le
/// tableau » by `tables.test.ts` and `rich_markdown_editor_field_test`.
///
/// Since 2026-12-18 it also checks that the markdown survives a round trip: a `|` typed in a cell
/// is saved escaped (`\|`, `WEB-308`), then the ride is reopened, the page loads the saved table,
/// one cell gets more text, and the table saved again is the same line for line — the `\|` neither
/// lost nor doubled. The `|` goes through the hook, not a real keyboard: dictation and pasting stay
/// a manual recette. Writing *after* the table is not possible here: the hook's `focusEnd` puts the
/// caret in the table's last cell.
void main() {
  testApp(
    'A team administrator writes a table in a ride\'s description, adds and removes rows and '
    'columns, saves it as markdown, and gets the same table back after editing it again',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Tableau owner');
      final team = await backend.newTeam(owner, 'Equipe tableau');
      final teamSlug = team['slug'] as String;
      final ride = await backend.newRide(owner, teamSlug, 'Sortie tableau');
      final rideSlug = ride['slug'] as String;
      final rideName = ride['name'] as String;
      Future<String> savedMarkdown() async {
        final saved = await backend.ride(owner, teamSlug, rideSlug);
        return (saved['media'] as Json)['markdown'] as String;
      }

      await openAppSignedIn($, owner);
      await openLink($, Paths.rideEdit(teamSlug, rideSlug));
      await modules.rideEditor.waitUntilShown();
      await modules.richEditor.openFromRideEditor();
      final editor = modules.richEditor;

      // « Insérer un tableau »: 3 rows of 2 columns, the first row the header.
      await editor.tapTableTool('insertTable');
      await editor.waitUntilTableTool('deleteTable');
      await editor.typeInCell(0, 0, 'Groupe');
      await editor.typeInCell(1, 0, 'A');
      await editor.typeInCell(2, 0, 'B');
      await editor.typeInCell(0, 1, 'Départ');
      // A `|` typed in a cell stays in it: the page writes it `\|` (WEB-308).
      await editor.typeInCell(1, 1, '8 h | 8 h 30');
      await editor.waitUntilRideEditorReads('8 h | 8 h 30');

      // « Colonne avant » from the second column, then « Supprimer la colonne » on the new one.
      await editor.tapTableTool('columnBefore');
      await editor.typeInCell(0, 1, 'Colonne de trop');
      await editor.waitUntilRideEditorReads('Colonne de trop');
      await editor.tapTableTool('deleteColumn');
      await editor.waitUntilRideEditorLacks('Colonne de trop');

      // « Colonne après » from the second column: a third one, kept.
      await editor.typeInCell(2, 1, '9 h');
      await editor.waitUntilRideEditorReads('9 h');
      await editor.tapTableTool('columnAfter');
      await editor.typeInCell(0, 2, 'Distance');
      await editor.typeInCell(1, 2, '100 km');
      await editor.typeInCell(2, 2, '80 km');
      await editor.waitUntilRideEditorReads('80 km');

      // « Ligne après » from the last row, then « Supprimer la ligne » on the new one.
      await editor.tapTableTool('rowAfter');
      await editor.typeInCell(3, 0, 'Ligne de trop');
      await editor.waitUntilRideEditorReads('Ligne de trop');
      await editor.tapTableTool('deleteRow');
      await editor.waitUntilRideEditorLacks('Ligne de trop');

      // Back in the form, « Enregistrer »: the API reads the table in markdown.
      await editor.back();
      await modules.rideEditor.save();
      await modules.rideEditor.waitUntilRideTitleIs(rideName);
      final first = await savedMarkdown();
      final rows = tableLines(first);
      expect(rows.map(normalized), [
        '|Groupe|Départ|Distance|',
        '|---|---|---|',
        r'|A|8 h \| 8 h 30|100 km|',
        '|B|9 h|80 km|',
      ], reason: 'the saved description is « $first »');
      expect(first, isNot(contains('<table')));
      expect(first, isNot(contains(r'\\|')));
      expect(first, isNot(contains('Ligne de trop')));
      expect(first, isNot(contains('Colonne de trop')));

      // Reopened: the page loads the saved table, one cell is changed, and the table written back
      // is the same, byte for byte, but for that cell — the `\|` neither lost nor doubled.
      await modules.rideEditor.waitUntilRideIsReadAgain(
        teamSlug,
        rideSlug,
        first,
      );
      await openLink($, Paths.rideEdit(teamSlug, rideSlug));
      await modules.rideEditor.waitUntilShown();
      await modules.richEditor.openFromRideEditor();
      await editor.waitUntilRideEditorReads('8 h | 8 h 30');
      await editor.typeInCell(2, 0, ' bis');
      await editor.waitUntilRideEditorReads('B bis');
      await editor.back();
      await modules.rideEditor.save();
      await modules.rideEditor.waitUntilRideTitleIs(rideName);
      final second = await savedMarkdown();
      expect(tableLines(second), [
        rows[0],
        rows[1],
        rows[2],
        rows[3].replaceFirst(RegExp(r'\|\s*B\s*\|'), '| B bis |'),
      ], reason: 'saved first « $first », then « $second »');
      expect(second, isNot(contains('<table')));
      expect(second, isNot(contains(r'\\|')));
    },
  );
}

/// The lines of the markdown's table, as written.
List<String> tableLines(String markdown) => [
  for (final line in markdown.split('\n'))
    if (line.trim().startsWith('|')) line.trim(),
];

/// A table line without the spaces around its cells; an escaped `\|` stays inside its cell.
String normalized(String line) =>
    line.split(RegExp(r'(?<!\\)\|')).map((cell) => cell.trim()).join('|');
