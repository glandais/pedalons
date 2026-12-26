import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/logging/app_log.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/rich_editor_web_view.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/rich_markdown_editor_field.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// docs/LEDGER_*.md MOB-160: the bridge between the form's field and the
/// site's Tiptap editor in a WebView. The WebView never exists in a widget
/// test: [_FakeEditorPage] stands in for it, records the JavaScript the app
/// runs and plays the page's messages — what the app sends (the initial
/// markdown, the toolbar commands, an image's directive, a link), and what it
/// does with what the page sends back (`change`, `state`).
class _FakeEditorPage implements RichEditorWebView {
  late void Function(String raw) _onMessage;
  late VoidCallback _onPageFinished;
  late VoidCallback _onStopped;
  int created = 0;
  int reloads = 0;

  /// `reload()` fails.
  bool reloadFailing = false;

  /// Holds the answer of `pedalons.load(…)`, when set.
  Completer<void>? loadAnswer;

  /// Every script the app ran, in order.
  final List<String> scripts = <String>[];

  /// Every script fails, as on iOS when the page throws.
  bool failing = false;

  /// What `pedalons.linkContext()` answers, as Android returns it: the JSON
  /// string, itself JSON-quoted.
  String linkContext = jsonEncode(
    jsonEncode(<String, String>{'text': '', 'href': ''}),
  );

  RichEditorWebView create({
    required void Function(String raw) onMessage,
    required VoidCallback onPageFinished,
    required VoidCallback onStopped,
  }) {
    created++;
    _onMessage = onMessage;
    _onPageFinished = onPageFinished;
    _onStopped = onStopped;
    return this;
  }

  void emit(Map<String, dynamic> message) => _onMessage(jsonEncode(message));

  void finishLoading() => _onPageFinished();

  /// iOS terminates the page's process.
  void stop() => _onStopped();

  /// The scripts that call `pedalons.<method>(…)`.
  List<String> callsTo(String method) => <String>[
    for (final String s in scripts)
      if (s.startsWith('pedalons.$method(')) s,
  ];

  @override
  Future<void> runJavaScript(String source) async {
    scripts.add(source);
    if (failing) throw PlatformException(code: 'FWFEvaluateJavaScriptError');
    if (source.startsWith('pedalons.load(')) await loadAnswer?.future;
  }

  @override
  Future<Object> runJavaScriptReturningResult(String source) async {
    scripts.add(source);
    if (failing) throw PlatformException(code: 'FWFEvaluateJavaScriptError');
    return linkContext;
  }

  @override
  void setBackgroundColor(Color color) {}

  @override
  Widget build(BuildContext context) => const SizedBox.expand();

  @override
  Future<void> reload() async {
    reloads++;
    if (reloadFailing) throw PlatformException(code: 'reload');
  }
}

const AssetDto _image = AssetDto(
  id: 'a1',
  fileName: 'col.jpg',
  contentType: 'image/jpeg',
  url: '/api/download/public/a1',
  imageUrl: '/api/images/a1/{size}',
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  const MethodChannel keyboard = MethodChannel(
    'fr.pedalons.mobile/rich_editor',
  );
  late int keyboardRequests;

  setUp(() {
    keyboardRequests = 0;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(keyboard, (MethodCall call) async {
          if (call.method == 'showKeyboard') keyboardRequests++;
          return true;
        });
  });
  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(keyboard, null);
    RichMarkdownEditorDebug.loaded = false;
    RichMarkdownEditorDebug.insertText = null;
    RichMarkdownEditorDebug.typeAtCaret = null;
    RichMarkdownEditorDebug.pressEnter = null;
    RichMarkdownEditorDebug.typeInCell = null;
  });

  Future<void> pump(
    WidgetTester tester, {
    required TextEditingController controller,
    required _FakeEditorPage page,
    List<AssetDto> images = const <AssetDto>[],
    Future<String?> Function()? onInsertImage,
  }) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          richEditorWebViewFactoryProvider.overrideWithValue(page.create),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: SingleChildScrollView(
              child: RichMarkdownEditorField(
                title: 'Description',
                fieldKey: const ValueKey<String>('field'),
                controller: controller,
                hintText: 'Décrivez la sortie',
                images: images,
                onInsertImage: onInsertImage,
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> openEditor(WidgetTester tester, _FakeEditorPage page) async {
    await tester.tap(find.byKey(const ValueKey<String>('field')));
    await tester.pumpAndSettle();
    page.finishLoading();
    await tester.pumpAndSettle();
  }

  testWidgets('the field renders the markdown, or its hint when empty', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(tester, controller: controller, page: page);

    expect(find.text('Décrivez la sortie'), findsOneWidget);
    // No page until the editor opens.
    expect(page.created, 0);

    controller.text = 'Départ **à 8 h** du parking';
    await tester.pumpAndSettle();
    expect(find.text('Décrivez la sortie'), findsNothing);
    expect(find.textContaining('à 8 h', findRichText: true), findsOneWidget);
    expect(find.textContaining('**', findRichText: true), findsNothing);
  });

  testWidgets('opening sends the initial markdown, the images and the hint, '
      'then the caret at the end and the keyboard', (
    WidgetTester tester,
  ) async {
    const String initial = 'Ligne 1\\\nLigne 2 avec "guillemets"';
    final TextEditingController controller = TextEditingController(
      text: initial,
    );
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(
      tester,
      controller: controller,
      page: page,
      images: const <AssetDto>[_image],
    );
    await openEditor(tester, page);

    expect(find.byKey(keys.richEditor.screen), findsOneWidget);
    expect(find.text('Description'), findsWidgets);
    expect(page.created, 1);

    final String load = page.callsTo('load').single;
    final String imageRefs = jsonEncode(<Map<String, String?>>[
      <String, String?>{
        'id': 'a1',
        'imageUrl': '/api/images/a1/{size}',
        'url': '/api/download/public/a1',
      },
    ]);
    expect(
      load,
      startsWith(
        'pedalons.load(${jsonEncode(initial)}, $imageRefs, '
        '${jsonEncode('Décrivez la sortie')}, {',
      ),
    );
    expect(load, contains('"fontSize"'));
    expect(
      page.scripts.indexOf('pedalons.focusEnd()'),
      greaterThan(page.scripts.indexOf(load)),
    );
    // Android (the test platform): the app asks for the keyboard.
    expect(keyboardRequests, 1);

    // The page's own `ready`, after `onPageFinished`, loads nothing twice.
    page.emit(<String, dynamic>{'type': 'ready'});
    await tester.pumpAndSettle();
    expect(page.callsTo('load'), hasLength(1));
  });

  testWidgets('a `change` from the page writes the controller, and the field '
      'renders it after going back', (WidgetTester tester) async {
    final TextEditingController controller = TextEditingController(
      text: 'Avant',
    );
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(tester, controller: controller, page: page);
    await openEditor(tester, page);

    page.emit(<String, dynamic>{
      'type': 'change',
      'markdown': 'Avant, puis **après**',
    });
    await tester.pumpAndSettle();
    expect(controller.text, 'Avant, puis **après**');

    await tester.tap(find.byKey(keys.richEditor.back));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.richEditor.screen), findsNothing);
    expect(
      find.textContaining('Avant, puis après', findRichText: true),
      findsOneWidget,
    );
  });

  testWidgets('the toolbar sends its commands, and `state` lights its '
      'buttons', (WidgetTester tester) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(tester, controller: controller, page: page);
    await openEditor(tester, page);

    for (final (String tooltip, String command) in <(String, String)>[
      ('Gras', 'bold'),
      ('Italique', 'italic'),
      ('Titre', 'heading'),
      ('Liste à puces', 'bulletList'),
      ('Liste numérotée', 'orderedList'),
      ('Citation', 'blockquote'),
    ]) {
      await tester.tap(find.byTooltip(tooltip));
      await tester.pumpAndSettle();
      expect(page.scripts.last, 'pedalons.cmd("$command")');
    }

    IconButton bold() => tester.widget<IconButton>(
      find.ancestor(
        of: find.byTooltip('Gras'),
        matching: find.byType(IconButton),
      ),
    );
    expect(bold().isSelected, isFalse);
    page.emit(<String, dynamic>{
      'type': 'state',
      'active': <String, bool>{'bold': true, 'italic': false},
      'focused': true,
    });
    await tester.pumpAndSettle();
    expect(bold().isSelected, isTrue);
  });

  // docs/LEDGER_*.md MOB-161
  group('tables', () {
    const Map<String, bool> inTable = <String, bool>{
      'table': true,
      'canRowBefore': true,
      'canDeleteRow': true,
      'canDeleteColumn': true,
    };
    const List<(String, String, IconData)> actions =
        <(String, String, IconData)>[
          ('Ligne avant', 'rowBefore', PdlIcons.tableRowBefore),
          ('Ligne après', 'rowAfter', PdlIcons.tableRowAfter),
          ('Colonne avant', 'columnBefore', PdlIcons.tableColumnBefore),
          ('Colonne après', 'columnAfter', PdlIcons.tableColumnAfter),
          ('Supprimer la ligne', 'deleteRow', PdlIcons.tableRowDelete),
          ('Supprimer la colonne', 'deleteColumn', PdlIcons.tableColumnDelete),
          ('Supprimer le tableau', 'deleteTable', PdlIcons.tableDelete),
        ];

    Future<void> state(
      WidgetTester tester,
      _FakeEditorPage page,
      Map<String, bool> active,
    ) async {
      page.emit(<String, dynamic>{
        'type': 'state',
        'active': active,
        'focused': true,
      });
      await tester.pumpAndSettle();
    }

    Future<_FakeEditorPage> open(WidgetTester tester) async {
      final TextEditingController controller = TextEditingController();
      addTearDown(controller.dispose);
      final _FakeEditorPage page = _FakeEditorPage();
      await pump(
        tester,
        controller: controller,
        page: page,
        onInsertImage: () async => null,
      );
      await openEditor(tester, page);
      return page;
    }

    // What the page writes for a table: a header row, and a `|` typed in a
    // cell escaped as `\|` (WEB-308).
    const String tableMarkdown =
        'Départs\n\n'
        '| Groupe | Départ |\n'
        '| --- | --- |\n'
        '| A | 8 h \\| 8 h 30 |\n'
        '| B | 9 h |';

    testWidgets('a description holding one: the field shows a table, the '
        'page receives the markdown untouched', (WidgetTester tester) async {
      final TextEditingController controller = TextEditingController(
        text: tableMarkdown,
      );
      addTearDown(controller.dispose);
      final _FakeEditorPage page = _FakeEditorPage();
      await pump(tester, controller: controller, page: page);
      expect(find.byType(Table), findsOneWidget);

      await openEditor(tester, page);
      expect(
        page.callsTo('load').single,
        startsWith('pedalons.load(${jsonEncode(tableMarkdown)}, '),
      );
    });

    testWidgets('a `change` holding one is written byte for byte, and the '
        'field shows it as a table', (WidgetTester tester) async {
      final TextEditingController controller = TextEditingController();
      addTearDown(controller.dispose);
      final _FakeEditorPage page = _FakeEditorPage();
      await pump(tester, controller: controller, page: page);
      await openEditor(tester, page);

      page.emit(<String, dynamic>{'type': 'change', 'markdown': tableMarkdown});
      await tester.pumpAndSettle();
      expect(controller.text, tableMarkdown);

      await tester.tap(find.byKey(keys.richEditor.back));
      await tester.pumpAndSettle();
      expect(find.byType(Table), findsOneWidget);
      expect(
        find.textContaining('8 h | 8 h 30', findRichText: true),
        findsOneWidget,
      );
    });

    testWidgets('inserting one', (WidgetTester tester) async {
      final _FakeEditorPage page = await open(tester);
      await tester.ensureVisible(find.byTooltip('Insérer un tableau'));
      await tester.tap(find.byTooltip('Insérer un tableau'));
      await tester.pumpAndSettle();
      expect(page.scripts.last, 'pedalons.cmd("insertTable")');
    });

    testWidgets('not before the text is in the page', (
      WidgetTester tester,
    ) async {
      final TextEditingController controller = TextEditingController();
      addTearDown(controller.dispose);
      final _FakeEditorPage page = _FakeEditorPage();
      await pump(tester, controller: controller, page: page);
      await tester.tap(find.byKey(const ValueKey<String>('field')));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byTooltip('Insérer un tableau'));
      await tester.tap(find.byTooltip('Insérer un tableau'));
      await state(tester, page, inTable);
      await tester.tap(find.byTooltip('Ligne après'));
      await tester.pumpAndSettle();
      expect(page.scripts, isEmpty);
    });

    testWidgets('the toolbar changes in a table, and back', (
      WidgetTester tester,
    ) async {
      final _FakeEditorPage page = await open(tester);
      expect(find.byTooltip('Ligne avant'), findsNothing);

      await state(tester, page, inTable);
      for (final (String label, _, _) in actions) {
        expect(find.byTooltip(label), findsOneWidget);
      }
      for (final String kept in <String>['Gras', 'Italique', 'Lien']) {
        expect(find.byTooltip(kept), findsOneWidget);
      }
      // What a cell cannot hold in markdown.
      for (final String gone in <String>[
        'Titre',
        'Insérer une image',
        'Liste à puces',
        'Liste numérotée',
        'Citation',
        'Insérer un tableau',
      ]) {
        expect(find.byTooltip(gone), findsNothing);
      }

      await state(tester, page, const <String, bool>{'table': false});
      expect(find.byTooltip('Ligne avant'), findsNothing);
      expect(find.byTooltip('Titre'), findsOneWidget);
    });

    testWidgets('each action sends its command, on a 44 px target', (
      WidgetTester tester,
    ) async {
      final _FakeEditorPage page = await open(tester);
      await state(tester, page, inTable);
      for (final (String label, String command, IconData icon) in actions) {
        final Finder button = find.widgetWithIcon(IconButton, icon);
        await tester.ensureVisible(button);
        expect(tester.widget<IconButton>(button).tooltip, label);
        expect(
          tester.getSize(button).shortestSide,
          greaterThanOrEqualTo(PdlMetrics.tapTarget),
        );
        await tester.tap(button);
        await tester.pumpAndSettle();
        expect(page.scripts.last, 'pedalons.cmd("$command")');
      }
    });

    testWidgets('what the page does not allow is disabled', (
      WidgetTester tester,
    ) async {
      final _FakeEditorPage page = await open(tester);
      await state(tester, page, const <String, bool>{'table': true});
      for (final (String label, _, IconData icon) in actions) {
        final IconButton button = tester.widget<IconButton>(
          find.widgetWithIcon(IconButton, icon),
        );
        expect(
          button.onPressed != null,
          !<String>[
            'Ligne avant',
            'Supprimer la ligne',
            'Supprimer la colonne',
          ].contains(label),
          reason: label,
        );
      }
    });
  });

  // docs/LEDGER_*.md MOB-221
  testWidgets('the toolbar waits for the text to be in the page', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    int asked = 0;
    await pump(
      tester,
      controller: controller,
      page: page,
      onInsertImage: () async {
        asked++;
        return null;
      },
    );
    await tester.tap(find.byKey(const ValueKey<String>('field')));
    await tester.pumpAndSettle();

    for (final String tooltip in <String>[
      'Gras',
      'Lien',
      'Insérer une image',
    ]) {
      await tester.tap(find.byTooltip(tooltip));
      await tester.pumpAndSettle();
    }
    expect(page.scripts, isEmpty);
    expect(asked, 0);

    page.finishLoading();
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Gras'));
    await tester.pumpAndSettle();
    expect(page.scripts.last, 'pedalons.cmd("bold")');
  });

  // docs/LEDGER_*.md MOB-221
  testWidgets('a command the page refuses is logged, not thrown', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(tester, controller: controller, page: page);
    await openEditor(tester, page);

    page.failing = true;
    await tester.tap(find.byTooltip('Gras'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(page.scripts.last, 'pedalons.cmd("bold")');
    expect(AppLog.instance.entries.last.message, startsWith('pedalons.cmd: '));

    await tester.tap(find.byTooltip('Lien'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(page.scripts.last, 'pedalons.linkContext()');
    // No sheet over a page that did not answer.
    expect(find.byType(TextField), findsNothing);
  });

  // docs/LEDGER_*.md MOB-221
  testWidgets('a text the page cannot load is reported, the toolbar stays '
      'disabled', (WidgetTester tester) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage()..failing = true;
    await pump(tester, controller: controller, page: page);
    await tester.tap(find.byKey(const ValueKey<String>('field')));
    await tester.pumpAndSettle();

    // Nobody awaits the load: its failure reaches the zone, as it reaches
    // `PlatformDispatcher.onError` in the app.
    final List<Object> uncaught = <Object>[];
    runZonedGuarded(page.finishLoading, (Object e, _) => uncaught.add(e));
    await tester.pumpAndSettle();
    expect(uncaught.single, isA<PlatformException>());

    await tester.tap(find.byTooltip('Gras'));
    await tester.pumpAndSettle();
    expect(page.callsTo('cmd'), isEmpty);
  });

  // docs/LEDGER_*.md MOB-299
  group('the system stops the page', () {
    const String stopped = "L'éditeur s'est arrêté.";

    Future<(_FakeEditorPage, TextEditingController)> open(
      WidgetTester tester, {
      String text = 'Avant',
      Future<String?> Function()? onInsertImage,
    }) async {
      final TextEditingController controller = TextEditingController(
        text: text,
      );
      addTearDown(controller.dispose);
      final _FakeEditorPage page = _FakeEditorPage();
      await pump(
        tester,
        controller: controller,
        page: page,
        onInsertImage: onInsertImage,
      );
      await openEditor(tester, page);
      return (page, controller);
    }

    void type(_FakeEditorPage page, String markdown) =>
        page.emit(<String, dynamic>{'type': 'change', 'markdown': markdown});

    bool toolbarEnabled(WidgetTester tester) =>
        tester
            .widget<IconButton>(
              find.widgetWithIcon(IconButton, PdlIcons.formatBold),
            )
            .onPressed !=
        null;

    // The message's icon floats endlessly: nothing settles while it shows.
    Future<void> pumpMessage(WidgetTester tester) async {
      await tester.pump();
      await tester.pump();
    }

    Matcher loads(String text) =>
        startsWith('pedalons.load(${jsonEncode(text)}, ');

    testWidgets('it reloads and gets the latest text back', (
      WidgetTester tester,
    ) async {
      final (_FakeEditorPage page, TextEditingController controller) =
          await open(tester);
      type(page, 'Avant, puis après');
      await tester.pumpAndSettle();
      expect(toolbarEnabled(tester), isTrue);

      page.stop();
      await tester.pumpAndSettle();
      expect(page.reloads, 1);
      expect(toolbarEnabled(tester), isFalse);
      expect(RichMarkdownEditorDebug.loaded, isFalse);
      expect(page.callsTo('load'), hasLength(1));
      expect(find.text(stopped), findsNothing);

      page.finishLoading();
      await tester.pumpAndSettle();
      expect(page.callsTo('load'), hasLength(2));
      expect(page.callsTo('load').last, loads('Avant, puis après'));
      expect(page.callsTo('focusEnd'), hasLength(2));
      expect(toolbarEnabled(tester), isTrue);
      expect(RichMarkdownEditorDebug.loaded, isTrue);
      expect(controller.text, 'Avant, puis après');
      expect(page.created, 1);
    });

    testWidgets('again and again, with writing in between: it always comes '
        'back', (WidgetTester tester) async {
      final (_FakeEditorPage page, _) = await open(tester);
      for (int i = 1; i <= 6; i++) {
        type(page, 'Texte $i');
        page.stop();
        await tester.pumpAndSettle();
        expect(page.reloads, i);
        page.finishLoading();
        await tester.pumpAndSettle();
        expect(page.callsTo('load').last, loads('Texte $i'));
        expect(toolbarEnabled(tester), isTrue);
      }
      expect(find.text(stopped), findsNothing);
    });

    testWidgets('the fourth time without writing, it says so; « Réessayer » '
        'reloads', (WidgetTester tester) async {
      final (_FakeEditorPage page, TextEditingController controller) =
          await open(tester);
      for (int i = 1; i <= 3; i++) {
        page.stop();
        await tester.pumpAndSettle();
        page.finishLoading();
        await tester.pumpAndSettle();
        expect(find.text(stopped), findsNothing);
      }
      expect(page.reloads, 3);

      page.stop();
      await pumpMessage(tester);
      expect(page.reloads, 3);
      expect(find.text(stopped), findsOneWidget);
      expect(find.text('Votre texte est conservé.'), findsOneWidget);
      expect(toolbarEnabled(tester), isFalse);

      await tester.tap(find.text('Réessayer'));
      await tester.pumpAndSettle();
      expect(page.reloads, 4);
      expect(find.text(stopped), findsNothing);
      page.finishLoading();
      await tester.pumpAndSettle();
      expect(page.callsTo('load').last, loads('Avant'));
      expect(toolbarEnabled(tester), isTrue);
      expect(controller.text, 'Avant');

      // The count starts over.
      page.stop();
      await tester.pumpAndSettle();
      expect(page.reloads, 5);
      expect(find.text(stopped), findsNothing);
    });

    for (final bool fails in <bool>[false, true]) {
      testWidgets('while the text loads, the old load then '
          '${fails ? 'failing' : 'succeeding'}: the toolbar waits for the new '
          'page', (WidgetTester tester) async {
        final TextEditingController controller = TextEditingController(
          text: 'Avant',
        );
        addTearDown(controller.dispose);
        final Completer<void> answer = Completer<void>();
        final _FakeEditorPage page = _FakeEditorPage()..loadAnswer = answer;
        await pump(tester, controller: controller, page: page);
        await openEditor(tester, page);
        expect(page.callsTo('load'), hasLength(1));

        page.stop();
        page.loadAnswer = null;
        if (fails) {
          answer.completeError(PlatformException(code: 'terminated'));
        } else {
          answer.complete();
        }
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(toolbarEnabled(tester), isFalse);
        expect(page.callsTo('focusEnd'), isEmpty);

        page.finishLoading();
        await tester.pumpAndSettle();
        expect(page.callsTo('load'), hasLength(2));
        expect(toolbarEnabled(tester), isTrue);
      });
    }

    testWidgets('a `change` from a page without the text is ignored', (
      WidgetTester tester,
    ) async {
      final (_FakeEditorPage page, TextEditingController controller) =
          await open(tester);
      page.stop();
      type(page, 'x');
      await tester.pumpAndSettle();
      expect(controller.text, 'Avant');
    });

    testWidgets('while an image is chosen: its directive goes to the end of '
        'the text', (WidgetTester tester) async {
      const String directive = '::asset{id="a1"}';
      final Completer<String?> choice = Completer<String?>();
      final (_FakeEditorPage page, TextEditingController controller) =
          await open(tester, onInsertImage: () => choice.future);
      await tester.tap(find.byTooltip('Insérer une image'));
      await tester.pumpAndSettle();
      page.stop();
      choice.complete(directive);
      await tester.pumpAndSettle();
      expect(controller.text, 'Avant\n$directive\n');
      expect(page.callsTo('insertDirective'), isEmpty);

      page.finishLoading();
      await tester.pumpAndSettle();
      expect(page.callsTo('load').last, loads('Avant\n$directive\n'));
    });

    testWidgets('with the caret in a table: the text toolbar is back', (
      WidgetTester tester,
    ) async {
      final (_FakeEditorPage page, _) = await open(tester);
      page.emit(<String, dynamic>{
        'type': 'state',
        'active': <String, bool>{'table': true},
        'focused': true,
      });
      await tester.pumpAndSettle();
      expect(find.byTooltip('Ligne après'), findsOneWidget);

      page.stop();
      await tester.pumpAndSettle();
      expect(find.byTooltip('Ligne après'), findsNothing);
      expect(find.byTooltip('Titre'), findsOneWidget);
    });

    testWidgets('under the link sheet: the focus stays in the sheet', (
      WidgetTester tester,
    ) async {
      final (_FakeEditorPage page, _) = await open(tester);
      await tester.tap(find.byTooltip('Lien'));
      await tester.pumpAndSettle();
      expect(find.byType(TextField), findsNWidgets(2));
      final int keyboardBefore = keyboardRequests;

      page.stop();
      page.finishLoading();
      await tester.pumpAndSettle();
      expect(page.callsTo('load'), hasLength(2));
      expect(page.callsTo('focusEnd'), hasLength(1));
      expect(keyboardRequests, keyboardBefore);
      expect(RichMarkdownEditorDebug.loaded, isTrue);
    });

    testWidgets('a reload that fails says so, and « Retour » leaves', (
      WidgetTester tester,
    ) async {
      final (_FakeEditorPage page, TextEditingController controller) =
          await open(tester);
      page.reloadFailing = true;
      page.stop();
      await pumpMessage(tester);
      expect(tester.takeException(), isNull);
      expect(find.text(stopped), findsOneWidget);

      await tester.tap(find.text('Retour'));
      await tester.pumpAndSettle();
      expect(find.byKey(keys.richEditor.screen), findsNothing);
      expect(controller.text, 'Avant');
    });

    testWidgets('after the screen closed: nothing', (
      WidgetTester tester,
    ) async {
      final (_FakeEditorPage page, _) = await open(tester);
      await tester.tap(find.byKey(keys.richEditor.back));
      await tester.pumpAndSettle();
      page.stop();
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(page.reloads, 0);
    });
  });

  testWidgets('without onInsertImage there is no image tool', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(tester, controller: controller, page: page);
    await openEditor(tester, page);

    expect(find.byTooltip('Insérer une image'), findsNothing);
  });

  testWidgets('an image goes through the app, which inserts its directive', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    const String directive = '::asset{id="a1" size="medium"}';
    int asked = 0;
    await pump(
      tester,
      controller: controller,
      page: page,
      onInsertImage: () async {
        asked++;
        return directive;
      },
    );
    await openEditor(tester, page);
    final int keyboardBefore = keyboardRequests;

    await tester.tap(find.byTooltip('Insérer une image'));
    await tester.pumpAndSettle();

    expect(asked, 1);
    expect(page.callsTo('insertDirective'), <String>[
      'pedalons.insertDirective(${jsonEncode(directive)})',
    ]);
    // The photo picker closed the keyboard: it is asked again.
    expect(keyboardRequests, keyboardBefore + 1);
  });

  testWidgets('a cancelled image inserts nothing', (WidgetTester tester) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(
      tester,
      controller: controller,
      page: page,
      onInsertImage: () async => null,
    );
    await openEditor(tester, page);

    await tester.tap(find.byTooltip('Insérer une image'));
    await tester.pumpAndSettle();
    expect(page.callsTo('insertDirective'), isEmpty);
  });

  testWidgets('a link: the page\'s selection, the sheet, then setLink', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage()
      ..linkContext = jsonEncode(
        jsonEncode(<String, String>{'text': 'le parking', 'href': ''}),
      );
    await pump(tester, controller: controller, page: page);
    await openEditor(tester, page);

    await tester.tap(find.byTooltip('Lien'));
    await tester.pumpAndSettle();
    expect(page.scripts, contains('pedalons.linkContext()'));
    // A selection: the sheet recalls its text and asks for the address only.
    expect(find.text('Lien sur « le parking »'), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);

    await tester.enterText(find.byType(TextField), ' https://pedalons.fr/ ');
    await tester.tap(find.text('Insérer'));
    await tester.pumpAndSettle();

    expect(page.callsTo('setLink'), <String>[
      'pedalons.setLink("https://pedalons.fr/", "")',
    ]);
  });

  testWidgets('a link under the caret (iOS reply, unquoted) is edited', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage()
      ..linkContext = jsonEncode(<String, String>{
        'text': 'site',
        'href': 'https://old.example/',
      });
    await pump(tester, controller: controller, page: page);
    await openEditor(tester, page);

    await tester.tap(find.byTooltip('Lien'));
    await tester.pumpAndSettle();
    expect(find.text('Modifier le lien'), findsOneWidget);
    expect(find.text('https://old.example/'), findsOneWidget);
  });

  testWidgets('a link sheet closed without an address sends nothing', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(tester, controller: controller, page: page);
    await openEditor(tester, page);

    await tester.tap(find.byTooltip('Lien'));
    await tester.pumpAndSettle();
    // Empty selection: address and label fields.
    expect(find.byType(TextField), findsNWidgets(2));
    await tester.tap(find.text('Insérer'));
    await tester.pumpAndSettle();
    // No address: the sheet stays, nothing sent.
    expect(page.callsTo('setLink'), isEmpty);
  });

  testWidgets('images changed by the form while open reach the page', (
    WidgetTester tester,
  ) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    final ValueNotifier<List<AssetDto>> images = ValueNotifier<List<AssetDto>>(
      const <AssetDto>[],
    );
    addTearDown(images.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          richEditorWebViewFactoryProvider.overrideWithValue(page.create),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: ValueListenableBuilder<List<AssetDto>>(
              valueListenable: images,
              builder: (_, List<AssetDto> list, _) => RichMarkdownEditorField(
                title: 'Description',
                fieldKey: const ValueKey<String>('field'),
                controller: controller,
                images: list,
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await openEditor(tester, page);
    expect(page.callsTo('setImages'), isEmpty);

    images.value = const <AssetDto>[_image];
    await tester.pumpAndSettle();
    expect(page.callsTo('setImages').single, contains('"id":"a1"'));
  });

  testWidgets('an open editor follows a change of theme or of text size '
      'without reloading the text (MOB-161)', (WidgetTester tester) async {
    // iOS: Android's WebView applies the text size by itself.
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    addTearDown(() => debugDefaultTargetPlatformOverride = null);
    final TextEditingController controller = TextEditingController(
      text: 'Texte',
    );
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    final ValueNotifier<(Brightness, double)> look =
        ValueNotifier<(Brightness, double)>((Brightness.light, 1));
    addTearDown(look.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          richEditorWebViewFactoryProvider.overrideWithValue(page.create),
        ],
        child: ValueListenableBuilder<(Brightness, double)>(
          valueListenable: look,
          builder: (_, (Brightness, double) v, _) => MaterialApp(
            theme: PedalonsTheme.build(v.$1),
            builder: (BuildContext context, Widget? child) => MediaQuery(
              data: MediaQuery.of(context)
                  .copyWith(textScaler: TextScaler.linear(v.$2)),
              child: child!,
            ),
            home: Scaffold(
              body: RichMarkdownEditorField(
                title: 'Description',
                fieldKey: const ValueKey<String>('field'),
                controller: controller,
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await openEditor(tester, page);
    expect(page.callsTo('setTheme'), isEmpty);

    look.value = (Brightness.dark, 1);
    await tester.pumpAndSettle();
    // The theme animates: the page gets the steps, the last is the dark one.
    expect(page.callsTo('setTheme'), isNotEmpty);
    expect(page.callsTo('setTheme').last, contains('"background":"#242424"'));

    final int before = page.callsTo('setTheme').length;
    look.value = (Brightness.dark, 1.5);
    await tester.pumpAndSettle();
    expect(page.callsTo('setTheme').length, before + 1);

    // Neither the text nor the caret is touched.
    expect(page.callsTo('load'), hasLength(1));
    expect(page.callsTo('focusEnd'), hasLength(1));
  });

  testWidgets('the Patrol hook types at the end of the text, and is cleared '
      'when the screen closes', (WidgetTester tester) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    final _FakeEditorPage page = _FakeEditorPage();
    await pump(tester, controller: controller, page: page);
    await tester.tap(find.byKey(const ValueKey<String>('field')));
    await tester.pumpAndSettle();
    expect(RichMarkdownEditorDebug.loaded, isFalse);

    page.finishLoading();
    await tester.pumpAndSettle();
    expect(RichMarkdownEditorDebug.loaded, isTrue);

    page.scripts.clear();
    await RichMarkdownEditorDebug.insertText!('Bonjour "à tous"');
    expect(page.scripts, <String>[
      'pedalons.focusEnd()',
      'document.execCommand("insertText", false, '
          '${jsonEncode('Bonjour "à tous"')})',
    ]);

    // docs/LEDGER_*.md MOB-161: a cell, by row and column, the text as JSON.
    page.scripts.clear();
    await RichMarkdownEditorDebug.typeInCell!(2, 1, '9 h "tôt"');
    final String script = page.scripts.single;
    expect(script, contains('querySelectorAll("table tr")[2]'));
    expect(script, contains('querySelectorAll("th, td")[1]'));
    expect(
      script,
      contains(
        'document.execCommand("insertText", false, '
        '${jsonEncode('9 h "tôt"')})',
      ),
    );

    await tester.tap(find.byKey(keys.richEditor.back));
    await tester.pumpAndSettle();
    expect(RichMarkdownEditorDebug.loaded, isFalse);
    expect(RichMarkdownEditorDebug.insertText, isNull);
    expect(RichMarkdownEditorDebug.typeInCell, isNull);
  });

  test('la taille de texte d\'iOS agrandit l\'éditeur, pas celle d\'Android, '
      'que la WebView applique déjà', () {
    const TextScaler large = TextScaler.linear(2);
    expect(editorFontSize(15, large, TargetPlatform.iOS), 30);
    expect(editorFontSize(15, large, TargetPlatform.android), 15);
    expect(editorFontSize(15, TextScaler.noScaling, TargetPlatform.iOS), 15);
  });
}
