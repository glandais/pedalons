import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/lists/list_toolbar.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/profile/presentation/widgets/confirm_sheet.dart';
import 'package:pedalons/features/routes/domain/route_filters.dart';
import 'package:pedalons/features/routes/presentation/widgets/routes_toolbar.dart';
import 'package:pedalons/features/visibility/presentation/visibility_field.dart';
import 'package:pedalons/keys.dart';

import '../../dev/support/gallery_fonts.dart';
import '../../support/localization.dart';

/// Les libellés que la recette a vus coupés, dans les vraies polices (Inter),
/// aux largeurs et tailles de texte courantes : l'invite de recherche à côté de
/// « Créer » (ledger `MOB-200`), les confirmations et la visibilité des
/// éditeurs (ledger `MOB-212`).
void main() {
  setUpAll(() async {
    await loadTestTranslations();
    await loadGalleryFonts();
  });

  Future<void> pump(
    WidgetTester tester,
    Widget child, {
    required double width,
    required double scale,
  }) async {
    tester.view.physicalSize = Size(width, 844);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: Scaffold(body: child),
      ),
    );
  }

  RenderParagraph paragraph(WidgetTester tester, Finder text) =>
      tester.renderObject<RenderParagraph>(
        find.descendant(of: text, matching: find.byType(RichText)),
      );

  /// Entier, sans mot coupé, et sur une seule ligne.
  void expectWhole(WidgetTester tester, Finder text, {bool oneLine = true}) {
    final RenderParagraph p = paragraph(tester, text);
    expect(p.didExceedMaxLines, isFalse, reason: p.text.toPlainText());
    expect(
      p.getMinIntrinsicWidth(double.infinity),
      lessThanOrEqualTo(p.size.width + 0.01),
      reason: 'mot coupé : ${p.text.toPlainText()}',
    );
    if (oneLine) {
      expect(
        p.getMaxIntrinsicWidth(double.infinity),
        lessThanOrEqualTo(p.size.width + 0.01),
        reason: p.text.toPlainText(),
      );
    }
  }

  const List<(double, double)> screens = <(double, double)>[
    (360, 1),
    (360, 1.3),
    (390, 1),
    (412, 1),
    (412, 1.3),
  ];

  for (final (double width, double scale) in screens) {
    final String at = 'à $width pt, texte × $scale';

    Widget toolbar({required bool create}) => RoutesToolbar(
      filters: const RouteFilters(),
      onChanged: (_) {},
      onOpenFilters: () {},
      listView: false,
      trailing: create
          ? ListCreateButton(
              semanticLabel: 'Créer un parcours',
              onPressed: () {},
            )
          : null,
    );

    testWidgets('l\'invite à côté de « Créer » $at', (
      WidgetTester tester,
    ) async {
      await pump(tester, toolbar(create: true), width: width, scale: scale);
      expect(find.text('Rechercher un parcours…'), findsNothing);
      expectWhole(tester, find.text('Rechercher'));
      expectWhole(tester, find.text('Créer'));
      // Le lecteur d'écran garde l'invite complète.
      expect(
        tester.widget<Text>(find.text('Rechercher')).semanticsLabel,
        'Rechercher un parcours…',
      );
    });

    for (final String label in <String>[
      'Supprimer la publication',
      'Supprimer l\'annonce',
      'Supprimer le voyage',
      'Dépublier',
      'Supprimer définitivement',
      'Déconnecter tous les appareils',
    ]) {
      testWidgets('confirmation « $label » $at', (WidgetTester tester) async {
        await pump(
          tester,
          Builder(
            builder: (BuildContext context) => TextButton(
              onPressed: () => confirmDestructive(
                context,
                title: 'Titre',
                message: 'Message',
                confirmLabel: label,
              ),
              child: const Text('ouvrir'),
            ),
          ),
          width: width,
          scale: scale,
        );
        await tester.tap(find.text('ouvrir'));
        await tester.pumpAndSettle();
        expectWhole(
          tester,
          find.descendant(
            of: find.byKey(keys.profile.confirmDestructiveButton),
            matching: find.text(label),
          ),
          oneLine: scale == 1,
        );
      });
    }

    testWidgets('les trois visibilités $at', (WidgetTester tester) async {
      await pump(
        tester,
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: VisibilityField(
            title: 'Visibilité',
            allowed: Visibility.$valuesDefined,
            value: Visibility.team,
            onChanged: (_) {},
            teamPrivate: false,
          ),
        ),
        width: width,
        scale: scale,
      );
      for (final String label in <String>[
        'Public',
        'Non répertorié',
        'Équipe uniquement',
      ]) {
        // En grand texte, sur deux lignes : jamais coupé.
        expectWhole(tester, find.text(label), oneLine: scale == 1);
      }
    });
  }

  testWidgets('sans « Créer », l\'invite complète reste', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      RoutesToolbar(
        filters: const RouteFilters(),
        onChanged: (_) {},
        onOpenFilters: () {},
        listView: false,
      ),
      width: 390,
      scale: 1,
    );
    expectWhole(tester, find.text('Rechercher un parcours…'));
    expect(find.text('Rechercher'), findsNothing);
  });
}
