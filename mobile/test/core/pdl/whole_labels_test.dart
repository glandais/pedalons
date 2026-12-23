import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/lists/list_toolbar.dart';
import 'package:pedalons/core/pdl/elevation/elevation_samples.dart';
import 'package:pedalons/core/pdl/elevation/pdl_elevation_profile.dart';
import 'package:pedalons/core/pdl/pdl_color_ramp.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/profile/presentation/widgets/confirm_sheet.dart';
import 'package:pedalons/features/routes/domain/route_filters.dart';
import 'package:pedalons/features/routes/domain/trace_legend.dart';
import 'package:pedalons/features/routes/presentation/widgets/routes_toolbar.dart';
import 'package:pedalons/features/visibility/presentation/visibility_field.dart';
import 'package:pedalons/keys.dart';

import '../../dev/support/gallery_fonts.dart';
import '../../support/localization.dart';

/// Les libellés que la recette a vus coupés, dans les vraies polices (Inter),
/// aux largeurs et tailles de texte courantes : l'invite de recherche à côté de
/// « Créer » (ledger `MOB-200`), les confirmations et la visibilité des
/// éditeurs (ledger `MOB-212`), les états du profil d'altitude (ledger
/// `MOB-292`), les graduations de son axe (ledger `MOB-300`) et les repères de
/// la rampe de chaleur (ledger `API-216`) et de celle de pente (ledger
/// `MOB-292`).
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

  group('les repères de la rampe de chaleur (API-216)', () {
    for (final (double width, double scale, List<String> shown)
        in <(double, double, List<String>)>[
          (300, 1, <String>['1', '2', '5', '10', '20+']),
          (300, 1.6, <String>['1', '2', '5', '10', '20+']),
          (300, 3.1, <String>['1', '5', '20+']),
          (120, 3.1, <String>['1', '20+']),
        ]) {
      testWidgets('à $width px, texte × $scale', (WidgetTester tester) async {
        const List<String> labels = <String>['1', '2', '5', '10', '20+'];
        await pump(
          tester,
          Align(
            alignment: Alignment.topCenter,
            child: SizedBox(
              width: width,
              child: PdlColorRamp(
                colors: const <Color>[Colors.orange, Colors.purple],
                casing: Colors.white,
                thinTicks: true,
                ticks: <PdlRampTick>[
                  for (final (int i, String label) in labels.indexed)
                    (at: i / 4, label: label),
                ],
              ),
            ),
          ),
          width: 320,
          scale: scale,
        );
        final Finder ticks = find.descendant(
          of: find.byType(PdlColorRamp),
          matching: find.byType(Text),
        );
        expect(<String?>[
          for (final Element e in ticks.evaluate()) (e.widget as Text).data,
        ], shown);
        for (int i = 1; i < shown.length; i++) {
          expect(
            tester.getRect(ticks.at(i)).left -
                tester.getRect(ticks.at(i - 1)).right,
            greaterThanOrEqualTo(4),
            reason: '${shown[i - 1]} et ${shown[i]}',
          );
        }
      });
    }
  });

  // Six repères inégaux : « un sur deux » est impossible, chaque nombre qui
  // tient reste.
  group('les repères de la rampe de pente (MOB-292)', () {
    for (final (double scale, List<String> shown) in <(double, List<String>)>[
      (1, <String>['≤ −3', '0', '4', '8', '12', '≥ 18 %']),
      (2, <String>['≤ −3', '4', '8', '≥ 18 %']),
      (3.1, <String>['≤ −3', '≥ 18 %']),
    ]) {
      testWidgets('à 288 px, texte × $scale', (WidgetTester tester) async {
        await pump(
          tester,
          Align(
            alignment: Alignment.topCenter,
            child: SizedBox(
              width: 288,
              child: PdlColorRamp(
                colors: const <Color>[Colors.green, Colors.purple],
                casing: Colors.white,
                thinTicks: true,
                ticks: <PdlRampTick>[
                  (at: 0, label: '≤ −3'),
                  for (final int grade in kSlopeTicks)
                    (at: slopeRampPosition(grade.toDouble()), label: '$grade'),
                  (at: 1, label: '≥ 18 %'),
                ],
              ),
            ),
          ),
          width: 320,
          scale: scale,
        );
        final Finder ticks = find.descendant(
          of: find.byType(PdlColorRamp),
          matching: find.byType(Text),
        );
        expect(<String?>[
          for (final Element e in ticks.evaluate()) (e.widget as Text).data,
        ], shown);
        for (int i = 1; i < shown.length; i++) {
          expect(
            tester.getRect(ticks.at(i)).left -
                tester.getRect(ticks.at(i - 1)).right,
            greaterThanOrEqualTo(4),
            reason: '${shown[i - 1]} et ${shown[i]}',
          );
        }
      });
    }
  });

  group('les graduations du profil d\'altitude (MOB-300)', () {
    // Menlo n'existe que sur un Mac ; ailleurs la police carrée des tests,
    // plus large, retire des graduations plus tôt : seul le non-recouvrement
    // s'y vérifie.
    final bool realFont = File('/System/Library/Fonts/Menlo.ttc').existsSync();

    for (final (double km, double width, double scale, int count)
        in <(double, double, double, int)>[
          for (final double km in <double>[46.3, 125])
            for (final double width in <double>[288, 274]) ...[
              (km, width, 1, 5),
              (km, width, 1.3, 3),
              (km, width, 2, 3),
            ],
          (125, 274, 3.1, 2),
        ]) {
      testWidgets('$km km, à $width px, texte × $scale', (
        WidgetTester tester,
      ) async {
        await pump(
          tester,
          Align(
            alignment: Alignment.topCenter,
            child: SizedBox(
              width: width,
              child: PdlElevationProfile(
                samples: ElevationSamples.fromPoints(<ElevationPoint>[
                  const ElevationPoint(distance: 0, elevation: 100, grade: 0),
                  ElevationPoint(distance: km * 1000, elevation: 200, grade: 1),
                ]),
                axisLabel: (double meters, {required bool isLast}) =>
                    '${(meters / 1000).toStringAsFixed(1).replaceAll('.', ',')}'
                    '${isLast ? ' km' : ''}',
                tipLabel: (ElevationReading r) => '',
              ),
            ),
          ),
          width: 320,
          scale: scale,
        );
        final Finder ticks = find.descendant(
          of: find.byType(PdlElevationProfile),
          matching: find.byType(Text),
        );
        final List<Rect> rects = <Rect>[
          for (int i = 0; i < ticks.evaluate().length; i++)
            tester.getRect(ticks.at(i)),
        ]..sort((Rect a, Rect b) => a.left.compareTo(b.left));
        if (realFont) expect(rects, hasLength(count));
        // Les extrémités restent toujours, la dernière avec l'unité.
        expect(find.text('0,0'), findsOneWidget);
        expect(find.textContaining(' km'), findsOneWidget);
        if (rects.length == 2) return;
        for (int i = 1; i < rects.length; i++) {
          expect(rects[i].left - rects[i - 1].right, greaterThanOrEqualTo(3.9));
        }
      });
    }
  });

  for (final String language in <String>['fr', 'en']) {
    group('le profil d\'altitude ($language)', () {
      setUpAll(() => loadTestTranslations(languageCode: language));
      // Les traductions sont globales : le reste du fichier attend le français.
      tearDownAll(loadTestTranslations);

      Future<void> pumpProfile(
        WidgetTester tester,
        Widget profile, {
        required double width,
        required double scale,
      }) => pump(
        tester,
        Align(
          alignment: Alignment.topCenter,
          child: SizedBox(width: width, child: profile),
        ),
        width: 320,
        scale: scale,
      );

      // Un écran de 320 points : la fiche, puis le tiroir du plein écran.
      for (final double width in <double>[288, 274]) {
        PdlElevationProfile failed() => PdlElevationProfile.failed(
          label: 'routes.profileUnavailable'.tr(),
          actionLabel: 'common.retry'.tr(),
          onRetry: () {},
        );

        testWidgets('échec, à $width px, texte × 2', (
          WidgetTester tester,
        ) async {
          await pumpProfile(tester, failed(), width: width, scale: 2);
          expect(tester.takeException(), isNull);
          expectWhole(
            tester,
            find.text('routes.profileUnavailable'.tr()),
            oneLine: false,
          );
          expectWhole(tester, find.text('common.retry'.tr()));
        });

        testWidgets('échec, à $width px, texte × 1 : une seule ligne', (
          WidgetTester tester,
        ) async {
          await pumpProfile(tester, failed(), width: width, scale: 1);
          final Finder label = find.text('routes.profileUnavailable'.tr());
          final Finder retry = find.text('common.retry'.tr());
          expectWhole(tester, label);
          expectWhole(tester, retry);
          expect(
            tester.getCenter(retry).dy,
            closeTo(tester.getCenter(label).dy, 1),
          );
          expect(
            tester.getTopLeft(retry).dx,
            greaterThan(tester.getTopRight(label).dx),
          );
        });

        testWidgets('chargement, à $width px, texte × 2', (
          WidgetTester tester,
        ) async {
          await pumpProfile(
            tester,
            PdlElevationProfile.loading(label: 'routes.profileLoading'.tr()),
            width: width,
            scale: 2,
          );
          expect(tester.takeException(), isNull);
          expectWhole(
            tester,
            find.text('routes.profileLoading'.tr()),
            oneLine: false,
          );
        });

        testWidgets('crédit des altitudes, à $width px, texte × 2', (
          WidgetTester tester,
        ) async {
          await pumpProfile(
            tester,
            PdlElevationProfile(
              samples: ElevationSamples.fromPoints(const <ElevationPoint>[
                ElevationPoint(distance: 0, elevation: 100, grade: 0),
                ElevationPoint(distance: 46300, elevation: 200, grade: 1),
              ]),
              axisLabel: (double meters, {required bool isLast}) =>
                  (meters / 1000).toStringAsFixed(1),
              tipLabel: (ElevationReading r) => '',
              credit: 'routes.elevationCredit'.tr(),
            ),
            width: width,
            scale: 2,
          );
          expect(tester.takeException(), isNull);
          expectWhole(
            tester,
            find.text('routes.elevationCredit'.tr()),
            oneLine: false,
          );
        });
      }
    });
  }
}
