import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_color_mode_switch.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// Les quatre modes d'une carte sur une ligne (ledger `MOB-223`), mesurés dans
/// la vraie police : celle des tests fait chaque lettre carrée.
void main() {
  setUpAll(() async {
    final FontLoader inter = FontLoader('Inter');
    for (final String weight in <String>[
      'Regular',
      'Medium',
      'SemiBold',
      'Bold',
    ]) {
      inter.addFont(rootBundle.load('assets/fonts/inter/Inter-$weight.ttf'));
    }
    await inter.load();
    await loadTestTranslations();
  });

  const List<String> labels = <String>[
    'Pente',
    'Revêtement',
    'Météo',
    'Difficulté',
  ];

  // Les marges du tiroir du plein écran, de part et d'autre de l'interrupteur.
  const double drawerMargins = 46;

  for (final Brightness brightness in Brightness.values) {
    for (final double screen in <double>[360, 375, 397]) {
      for (final double scale in <double>[1, 1.3]) {
        for (final String selected in <String>['Revêtement', 'Météo']) {
          testWidgets('${brightness.name}, $screen pt, texte × $scale, '
              '« $selected » choisi : aucun libellé ne se coupe', (
            WidgetTester tester,
          ) async {
            await tester.pumpWidget(
              MaterialApp(
                theme: PedalonsTheme.build(brightness),
                home: MediaQuery(
                  data: MediaQueryData(textScaler: TextScaler.linear(scale)),
                  child: Scaffold(
                    body: Align(
                      alignment: Alignment.topLeft,
                      child: SizedBox(
                        width: screen - drawerMargins,
                        child: MapColorModeSwitch<String>(
                          overMap: true,
                          semanticLabel: 'Colorer selon',
                          value: selected,
                          onChanged: (_) {},
                          options: <MapColorModeOption<String>>[
                            for (final String label in labels)
                              MapColorModeOption<String>(
                                key: ValueKey<String>(label),
                                value: label,
                                label: label,
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            );
            final double line = tester.getSize(find.text('Pente')).height;
            for (final String label in labels) {
              expect(
                tester.getSize(find.text(label)).height,
                line,
                reason: '« $label » passe sur deux lignes',
              );
              expect(
                tester.getSize(find.byKey(ValueKey<String>(label))).width,
                greaterThanOrEqualTo(PdlMetrics.tapTarget),
                reason: '« $label » est trop étroit pour le doigt',
              );
            }
          });
        }
      }
    }
  }

  // ─────────── « Parcours » distinct de la pente, sur « Tous » (MOB-245)

  Widget host(Widget child, {double width = 400, double scale = 1}) =>
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: MediaQuery(
          data: MediaQueryData(textScaler: TextScaler.linear(scale)),
          child: Scaffold(
            body: Align(
              alignment: Alignment.topLeft,
              child: SizedBox(width: width, child: child),
            ),
          ),
        ),
      );

  Finder segment(String mode) => find.byKey(keys.routeDetail.colorByMode(mode));

  testWidgets('onRoutes : un segment « Parcours » en tête, choisi quand la '
      'valeur est nulle ; la pente garde son nom', (WidgetTester tester) async {
    int routes = 0;
    final List<RouteColorBy> picked = <RouteColorBy>[];
    RouteColorBy? value;
    await tester.pumpWidget(
      host(
        StatefulBuilder(
          builder: (BuildContext context, StateSetter setState) =>
              RouteColorModeSwitch(
                modes: const <RouteColorBy>[
                  RouteColorBy.grade,
                  RouteColorBy.surface,
                ],
                value: value,
                layered: true,
                onRoutes: () => routes++,
                onChanged: (RouteColorBy v) => setState(() {
                  picked.add(v);
                  value = v;
                }),
              ),
        ),
      ),
    );
    expect(segment(RouteColorModeSwitch.routesMode), findsOneWidget);
    expect(
      tester.getTopLeft(segment(RouteColorModeSwitch.routesMode)).dx,
      lessThan(tester.getTopLeft(segment('grade')).dx),
    );
    expect(find.text('Parcours'), findsOneWidget);
    expect(find.text('Pente'), findsOneWidget);
    expect(
      tester
          .widget<PdlSegmented<RouteColorBy?>>(
            find.byType(PdlSegmented<RouteColorBy?>),
          )
          .value,
      isNull,
    );

    await tester.tap(segment('grade'));
    await tester.pump();
    expect(picked, <RouteColorBy>[RouteColorBy.grade]);
    expect(routes, 0);

    await tester.tap(segment(RouteColorModeSwitch.routesMode));
    await tester.pump();
    expect(routes, 1);
    expect(picked, <RouteColorBy>[RouteColorBy.grade]);
  });

  testWidgets('sans onRoutes : pas de segment « Parcours », la pente d\'une '
      'carte à couches s\'appelle « Parcours »', (WidgetTester tester) async {
    await tester.pumpWidget(
      host(
        RouteColorModeSwitch(
          modes: const <RouteColorBy>[RouteColorBy.grade, RouteColorBy.wind],
          value: RouteColorBy.grade,
          layered: true,
          onChanged: (_) {},
        ),
      ),
    );
    expect(segment(RouteColorModeSwitch.routesMode), findsNothing);
    expect(find.text('Parcours'), findsOneWidget);
    expect(find.text('Pente'), findsNothing);
  });

  // Les cinq segments de « Tous », sous la carte encastrée : la largeur de
  // l'écran moins les marges de la section.
  for (final double screen in <double>[360, 375, 397]) {
    for (final double scale in <double>[1, 1.3]) {
      testWidgets(
        'cinq segments, $screen pt, texte × $scale : aucun mot coupé, '
        'chaque segment au doigt',
        (WidgetTester tester) async {
          await tester.pumpWidget(
            host(
              RouteColorModeSwitch(
                modes: const <RouteColorBy>[
                  RouteColorBy.grade,
                  RouteColorBy.surface,
                  RouteColorBy.wind,
                  RouteColorBy.difficulty,
                ],
                value: null,
                onRoutes: () {},
                onChanged: (_) {},
              ),
              width: screen - 2 * PdlSpacing.section,
              scale: scale,
            ),
          );
          final double line = tester.getSize(find.text('Pente')).height;
          for (final String label in <String>[
            'Parcours',
            'Pente',
            'Revêtement',
            'Météo',
            'Difficulté',
          ]) {
            expect(
              tester.getSize(find.text(label)).height,
              line,
              reason: '« $label » passe sur deux lignes',
            );
          }
          for (final String mode in <String>[
            RouteColorModeSwitch.routesMode,
            'grade',
            'surface',
            'wind',
            'difficulty',
          ]) {
            expect(
              tester.getSize(segment(mode)).width,
              greaterThanOrEqualTo(PdlMetrics.tapTarget),
              reason: '« $mode » est trop étroit pour le doigt',
            );
          }
          // Une ligne, ou le repli empilé de `PdlSegmented` (MOB-246) : relevé
          // pour la recette, sans échouer.
          final bool stacked =
              tester.getTopLeft(segment('difficulty')).dy >
              tester.getTopLeft(segment(RouteColorModeSwitch.routesMode)).dy +
                  1;
          debugPrint(
            'MOB-245 : $screen pt × $scale → '
            '${stacked ? 'empilé' : 'une ligne'}',
          );
          expect(tester.takeException(), isNull);
        },
      );
    }
  }
}
