import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/models/asset_dto.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pdl_typography.dart';
import 'package:pedalons/core/widgets/authenticated_image.dart';
import 'package:pedalons/core/widgets/markdown_content.dart';

import '../../support/localization.dart';

/// Les directives `::asset{…}` du markdown, jusqu'à l'image affichée.
///
/// Quatre écrans — sortie, parcours, séjour, étape — rendaient leur
/// description avec `PdlMarkdownBody` nu, qui ne résout aucune directive : la
/// page d'une sortie montrait le texte `::asset{id="…"}` là où l'auteur avait
/// posé une image. Ce test tient la façade, seule à savoir les résoudre.
void main() {
  setUpAll(loadTestTranslations);

  AssetDto asset({required String id, String? imageUrl}) => AssetDto(
    id: id,
    fileName: 'photo.jpg',
    contentType: 'image/jpeg',
    url: '/api/download/team/$id',
    imageUrl: imageUrl,
  );

  Future<void> pump(WidgetTester tester, Widget child) async {
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(body: SingleChildScrollView(child: child)),
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
  }

  testWidgets('une directive devient une image, et non son texte brut', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      MarkdownContent(
        data: 'Avant\n\n::asset{id="a1" size="medium" alt="Le col"}\n\nAprès',
        images: <AssetDto>[
          asset(id: 'a1', imageUrl: '/api/images/a1/{size}.webp'),
        ],
      ),
    );

    expect(find.textContaining('::asset'), findsNothing);
    expect(find.byType(AuthenticatedImage), findsOneWidget);
  });

  testWidgets(
    'le gabarit {size} survit au markdown et se résout à l\'affichage',
    (WidgetTester tester) async {
      await pump(
        tester,
        MarkdownContent(
          data: '::asset{id="a1" size="icon" alt=""}',
          images: <AssetDto>[
            asset(id: 'a1', imageUrl: '/api/images/a1/{size}.webp'),
          ],
        ),
      );

      // Le gabarit doit arriver **intact** jusqu'au widget d'image : c'est lui
      // qui permet à la visionneuse plein écran de redemander la variante 1920.
      // Figé à la largeur rédigée, le plein écran reservait l'ignoble 32 px de
      // `size="icon"` étiré sur toute la dalle.
      final AuthenticatedImage image = tester.widget<AuthenticatedImage>(
        find.byType(AuthenticatedImage),
      );
      // `markdown_widget` encode les accolades : c'est cette forme-là qui
      // arrive au widget, et c'est `resolveImageUrl` qui doit la reconnaître.
      expect(image.imageUrl, contains('size'));
      expect(image.imageUrl, isNot(contains('448')));
      expect(
        resolveImageUrl(image.imageUrl, size: 1920),
        contains('/1920.webp'),
      );
      expect(resolveImageUrl(image.imageUrl), isNot(contains('size')));
    },
  );

  testWidgets('un asset introuvable laisse son texte de remplacement', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      MarkdownContent(
        data: '::asset{id="disparu" alt="Photo du départ"}',
        images: <AssetDto>[asset(id: 'a1')],
      ),
    );

    expect(find.textContaining('Photo du départ'), findsOneWidget);
    expect(find.byType(AuthenticatedImage), findsNothing);
  });

  /// `markdown_widget` lit le texte par `package:markdown` (GFM, sans directive
  /// ni emoji) : le défaut du site (WEB-318) n'y existe pas, et ce groupe le
  /// tient si le moteur change.
  group('une heure ou un mot après deux-points reste entier (WEB-318)', () {
    for (final (String markdown, String expected) in <(String, String)>[
      ('Départ 8:30.', 'Départ 8:30.'),
      ('Retour à 18:45', 'Retour à 18:45'),
      ('Départ à 8h30.', 'Départ à 8h30.'),
      ('Les sorties partent à **8:30**.', '8:30'),
      ('Note:important', 'Note:important'),
      ('Bravo :tada: et :+1:', 'Bravo :tada: et :+1:'),
    ]) {
      testWidgets('« $markdown »', (WidgetTester tester) async {
        await pump(tester, MarkdownContent(data: markdown));
        expect(
          find.textContaining(expected, findRichText: true),
          findsOneWidget,
        );
      });
    }

    testWidgets('un deux-points collé après un lien', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        const MarkdownContent(data: 'Voir [le site](https://example.org):ici'),
      );
      // Ni espace ajoutée après le lien (docs/LEDGER_*.md MOB-269), ni suite
      // perdue.
      expect(
        find.textContaining(RegExp(r'^Voir le site:ici$'), findRichText: true),
        findsOneWidget,
      );
    });

    testWidgets('un lien en fin de ligne s\'ouvre sur ses mots, pas au-delà '
        '(MOB-269)', (WidgetTester tester) async {
      final List<String> opened = <String>[];
      await pump(
        tester,
        SizedBox(
          width: 600,
          child: PdlMarkdownBody(
            data: 'Voir [le site](https://example.org)',
            onLinkTap: opened.add,
          ),
        ),
      );
      final Rect line = tester.getRect(
        find.textContaining('Voir le site', findRichText: true),
      );
      await tester.tapAt(Offset(line.left + 590, line.center.dy));
      await tester.pump(const Duration(milliseconds: 400));
      expect(opened, isEmpty);
      final RenderParagraph text = tester.renderObject<RenderParagraph>(
        find.textContaining('Voir le site', findRichText: true),
      );
      final Rect word = text
          .getBoxesForSelection(
            const TextSelection(baseOffset: 5, extentOffset: 12),
          )
          .first
          .toRect();
      await tester.tapAt(text.localToGlobal(word.center));
      await tester.pump(const Duration(milliseconds: 400));
      expect(opened, <String>['https://example.org']);
    });

    testWidgets('une image ::asset et une heure dans le même texte', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        MarkdownContent(
          data: 'Départ 8:30.\n\n::asset{id="a1" alt="Le col"}',
          images: <AssetDto>[
            asset(id: 'a1', imageUrl: '/api/images/a1/{size}.webp'),
          ],
        ),
      );
      expect(find.byType(AuthenticatedImage), findsOneWidget);
      expect(
        find.textContaining('Départ 8:30.', findRichText: true),
        findsOneWidget,
      );
    });
  });

  // docs/LEDGER_*.md WEB-416 : un retour simple s'affiche comme un retour, et
  // comme celui que l'éditeur écrit (`\` en fin de ligne) ; le site fait pareil.
  for (final String markdown in <String>[
    'Appli Android\nAppli Garmin',
    'Appli Android\\\nAppli Garmin',
    'Appli Android  \nAppli Garmin',
  ]) {
    testWidgets('« ${markdown.replaceAll('\n', '⏎')} » tient sur deux lignes', (
      WidgetTester tester,
    ) async {
      await pump(tester, MarkdownContent(data: markdown));
      expect(
        find.textContaining(
          RegExp(r'^Appli Android\nAppli Garmin$'),
          findRichText: true,
        ),
        findsOneWidget,
      );
    });
  }

  // docs/LEDGER_*.md MOB-161: le tableau tel que l'éditeur riche l'écrit, un
  // `|` tapé dans une cellule échappé en `\|` (WEB-308).
  testWidgets('un tableau markdown devient une table, un `\\|` reste dans sa '
      'cellule', (WidgetTester tester) async {
    await pump(
      tester,
      const MarkdownContent(
        data:
            '| Groupe | Départ |\n'
            '| --- | --- |\n'
            '| A | 8 h \\| 8 h 30 |\n'
            '| B | 9 h |',
      ),
    );

    final Table table = tester.widget<Table>(find.byType(Table));
    expect(find.byType(Table), findsOneWidget);
    expect(table.children, hasLength(3));
    for (final TableRow row in table.children) {
      expect(row.children, hasLength(2));
    }

    String cell(int row, int column) {
      final Iterable<RichText> texts = tester.widgetList<RichText>(
        find.descendant(
          of: find.byWidget(table.children[row].children[column]),
          matching: find.byType(RichText),
        ),
      );
      return texts.map((RichText t) => t.text.toPlainText()).join();
    }

    expect(cell(0, 0), 'Groupe');
    expect(cell(0, 1), 'Départ');
    expect(cell(1, 1), '8 h | 8 h 30');
    expect(cell(2, 0), 'B');
    expect(find.textContaining('\\', findRichText: true), findsNothing);
  });

  // docs/LEDGER_*.md MOB-283 : `markdown_widget` perdait le style du texte
  // non coloré d'un bloc de code, celui du code en ligne, et donnait au corps
  // d'un tableau le gras de ses en-têtes.
  testWidgets('le code est en chasse fixe, le corps d\'un tableau sans gras', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      const MarkdownContent(
        data:
            '```\nbloc de code 12\n```\n\nDu `code en ligne`.\n\n'
            '| Heure | Groupe |\n|---|---|\n| 8 h 30 | A |\n',
      ),
    );

    final Map<String, TextStyle?> styles = <String, TextStyle?>{};
    void read(InlineSpan span, TextStyle? inherited) {
      if (span is! TextSpan) return;
      final TextStyle? style = inherited?.merge(span.style) ?? span.style;
      if (span.text != null) styles[span.text!.trim()] = style;
      for (final InlineSpan child in span.children ?? const <InlineSpan>[]) {
        read(child, style);
      }
    }

    for (final RichText text in tester.widgetList<RichText>(
      find.byType(RichText),
    )) {
      read(text.text, null);
    }
    final String mono = PdlTypography.monoFallback.first;
    expect(styles['bloc de code']!.fontFamily, mono);
    expect(styles['bloc de code']!.fontSize, 12);
    expect(styles['code en ligne']!.fontFamily, mono);
    expect(styles['Du']!.fontFamily, isNot(mono));
    expect(styles['Heure']!.fontWeight, FontWeight.w600);
    expect(styles['8 h 30']!.fontWeight, isNot(FontWeight.w600));
  });
}
