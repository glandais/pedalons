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
void main() {
  testApp('A team administrator writes a table in a ride\'s description, adds and removes rows and '
      'columns, and saves it as markdown', ($, modules, apiClients) async {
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
    final editor = modules.richEditor;

    // « Insérer un tableau »: 3 rows of 2 columns, the first row the header.
    await editor.tapTableTool('insertTable');
    await editor.waitUntilTableTool('deleteTable');
    await editor.typeInCell(0, 0, 'Groupe');
    await editor.typeInCell(1, 0, 'A');
    await editor.typeInCell(2, 0, 'B');
    await editor.typeInCell(0, 1, 'Départ');
    await editor.typeInCell(1, 1, '8 h');
    await editor.waitUntilRideEditorReads('8 h');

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
    final saved = await backend.ride(owner, teamSlug, rideSlug);
    final markdown = (saved['media'] as Json)['markdown'] as String;
    final rows = [
      for (final line in markdown.split('\n'))
        if (line.trim().startsWith('|'))
          line.split('|').map((cell) => cell.trim()).join('|'),
    ];
    expect(rows, [
      '|Groupe|Départ|Distance|',
      '|---|---|---|',
      '|A|8 h|100 km|',
      '|B|9 h|80 km|',
    ], reason: 'the saved description is « $markdown »');
    expect(markdown, isNot(contains('<table')));
    expect(markdown, isNot(contains('Ligne de trop')));
    expect(markdown, isNot(contains('Colonne de trop')));
  });
}
