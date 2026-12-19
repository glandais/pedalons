import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/rich_markdown_editor_field.dart';

import 'module.dart';

/// The rich text editor (ledger `MOB-160`): the site's Tiptap editor in a WebView, opened full
/// screen from the text field of every form (ride, template, route, ad, post, team page…).
///
/// Patrol finds nothing by key inside the WebView, and typing there would need the native
/// keyboard. The app has a test-only hook instead (`RichMarkdownEditorDebug.insertText`, set once
/// the page took its text): it types at the end of the text through the browser's own editing
/// command, which the page reads as a keystroke and answers with its `change` message — the same
/// path a real keystroke takes back to the form. The page itself is not modified.
final class RichEditor extends Module {
  RichEditor(super.$);

  // ── From the ride editor ──────────────────────────────────────────────

  /// The ride editor's « Description » field → the full-screen editor.
  Future<void> openFromRideEditor() => openFrom(keys.rideEditor.markdownField);

  /// Waits until the ride editor's field, under the editor, renders [text].
  Future<void> waitUntilRideEditorReads(String text) =>
      waitUntilFormReads(keys.rideEditor.markdownField, text);

  /// Whether the ride editor's field renders [text], on screen.
  bool rideEditorFieldShows(String text) =>
      fieldShows(keys.rideEditor.markdownField, text);

  // ── Any form ──────────────────────────────────────────────────────────

  /// Taps the form's text field [fieldKey] and waits until the full-screen editor has loaded the
  /// form's text.
  Future<void> openFrom(Key fieldKey) async {
    await (await scrolledTo(fieldKey)).tap();
    await $(keys.richEditor.screen).waitUntilVisible();
    final deadline = DateTime.now().add(const Duration(seconds: 30));
    while (!RichMarkdownEditorDebug.loaded) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('the editor page never took its text');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// Types [text] at the end of the editor's text.
  Future<void> write(String text) async {
    final insert = RichMarkdownEditorDebug.insertText;
    if (insert == null) throw TestFailure('no rich editor open');
    await insert(text);
  }

  /// Types [text] where the caret is — in a table's cell, unlike [write].
  Future<void> writeAtCaret(String text) async {
    final type = RichMarkdownEditorDebug.typeAtCaret;
    if (type == null) throw TestFailure('no rich editor open');
    await type(text);
  }

  /// Types [text] at the end of the cell at [row], [column] of the first table (both counted from
  /// 0, the header is row 0), and leaves the caret there. Unlike [writeAtCaret] after
  /// [pressEnter], the text stays in its cell on Android too (ledger `MOB-161`).
  Future<void> typeInCell(int row, int column, String text) async {
    final type = RichMarkdownEditorDebug.typeInCell;
    if (type == null) throw TestFailure('no rich editor open');
    await type(row, column, text);
  }

  /// Enter, where the caret is: in a table, the next cell. On iOS ProseMirror leaves the key to
  /// the keyboard for 200 ms before it acts on it: typing sooner would land in the same cell.
  Future<void> pressEnter() async {
    final enter = RichMarkdownEditorDebug.pressEnter;
    if (enter == null) throw TestFailure('no rich editor open');
    await enter();
    await $.pump(const Duration(milliseconds: 600));
  }

  /// Waits until the toolbar offers the table action [command].
  Future<void> waitUntilTableTool(String command) async =>
      $(keys.richEditor.tableTool(command)).waitUntilExists();

  /// Taps a table action of the toolbar, which scrolls sideways (Patrol's `scrollTo` only goes
  /// downwards). Waits for it first: the toolbar turns to the table's actions once the page says
  /// the caret is in one, and enables « Supprimer la ligne »… once it says the cell under the
  /// caret allows it — the page tells the app after each keystroke.
  Future<void> tapTableTool(String command) async {
    final tool = $(keys.richEditor.tableTool(command));
    await tool.waitUntilExists();
    final deadline = DateTime.now().add(const Duration(seconds: 10));
    while (!_enabled($.tester.widget(tool.finder))) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('the table action $command never enabled');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
    await $.tester.ensureVisible(tool);
    await $.pump(const Duration(milliseconds: 300));
    await tool.tap();
  }

  static bool _enabled(Widget button) => switch (button) {
    ButtonStyleButton() => button.enabled,
    IconButton() => button.onPressed != null,
    _ => true,
  };

  /// Waits until the form's field [fieldKey], under the full-screen editor, renders [text] — the
  /// page's `change` has reached the form's controller.
  Future<void> waitUntilFormReads(Key fieldKey, String text) async {
    final deadline = DateTime.now().add(const Duration(seconds: 15));
    while (!_fieldShows(fieldKey, text, skipOffstage: false)) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('the form never read « $text » from the editor');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// Waits until the ride editor's field, under the editor, no longer renders [text].
  Future<void> waitUntilRideEditorLacks(String text) =>
      waitUntilFormLacks(keys.rideEditor.markdownField, text);

  /// Waits until the form's field [fieldKey], under the full-screen editor, no longer renders
  /// [text] — a row or a column removed in the page has reached the form.
  Future<void> waitUntilFormLacks(Key fieldKey, String text) async {
    final deadline = DateTime.now().add(const Duration(seconds: 15));
    while (_fieldShows(fieldKey, text, skipOffstage: false)) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('the form still reads « $text » from the editor');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// The arrow of the full-screen editor: back to the form.
  Future<void> back() async {
    await $(keys.richEditor.back).tap();
    await waitUntilGone(keys.richEditor.screen);
  }

  /// Whether the form's field [fieldKey] renders [text], on screen.
  bool fieldShows(Key fieldKey, String text) =>
      _fieldShows(fieldKey, text, skipOffstage: true);

  bool _fieldShows(Key fieldKey, String text, {required bool skipOffstage}) =>
      find
          .descendant(
            of: find.byKey(fieldKey, skipOffstage: skipOffstage),
            matching: find.textContaining(
              text,
              findRichText: true,
              skipOffstage: skipOffstage,
            ),
            skipOffstage: skipOffstage,
          )
          .evaluate()
          .isNotEmpty;
}
