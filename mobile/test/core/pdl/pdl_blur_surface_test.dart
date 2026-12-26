import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/adaptive/adaptive.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

/// Ledger `MOB-20` — les trois variantes du flou (`PDL_BLUR`).
void main() {
  tearDown(() => PdlBlurVariant.debugOverride = null);

  Widget app(Widget child) => MaterialApp(
    theme: PedalonsTheme.build(Brightness.light),
    home: Material(child: child),
  );

  Widget surface(String id, {double sigma = PdlMotion.blurToolbar}) =>
      PdlBlurSurface(
        key: ValueKey<String>(id),
        color: const Color(0x8C242424),
        sigma: sigma,
        child: const SizedBox(width: 40, height: 40),
      );

  Finder filters(String id) => find.descendant(
    of: find.byKey(ValueKey<String>(id)),
    matching: find.byType(BackdropFilter),
  );

  BackdropKey? keyOf(WidgetTester tester, Finder filter) =>
      tester.renderObject<RenderBackdropFilter>(filter).backdropKey;

  Color veilOf(WidgetTester tester, String id) =>
      (tester
                  .widget<DecoratedBox>(
                    find.descendant(
                      of: find.byKey(ValueKey<String>(id)),
                      matching: find.byType(DecoratedBox),
                    ),
                  )
                  .decoration
              as BoxDecoration)
          .color!;

  Widget hero({Widget? foreground}) => SizedBox(
    height: 300,
    child: PdlMapHero(
      mapBuilder: (_) => const SizedBox.expand(),
      labels: const PdlMapHeroLabels(
        enterFullscreen: 'Agrandir',
        exitFullscreen: 'Fermer',
        chooseBackground: 'Calques',
        backgroundSheetTitle: 'Fond',
      ),
      showFullscreenButton: false,
      extraButtons: <Widget>[
        for (final String label in <String>['un', 'deux'])
          PdlMapButton(
            icon: PdlIcons.layers,
            semanticLabel: label,
            onPressed: () {},
          ),
      ],
      foreground: foreground,
      tone: MapTone.light,
    ),
  );

  test('les noms admis, et une valeur inconnue refusée', () {
    expect(PdlBlurVariant.parse('blur'), PdlBlurVariant.blur);
    expect(PdlBlurVariant.parse('opaque'), PdlBlurVariant.opaque);
    expect(PdlBlurVariant.parse('grouped'), PdlBlurVariant.grouped);
    for (final String unknown in <String>['', 'A', 'Blur', 'group']) {
      expect(() => PdlBlurVariant.parse(unknown), throwsArgumentError);
    }
  });

  group('sans option', () {
    testWidgets('un filtre par surface, sans clé, le voile inchangé', (
      WidgetTester tester,
    ) async {
      expect(PdlBlurVariant.current, PdlBlurVariant.blur);
      await tester.pumpWidget(
        app(
          PdlBlurGroup(
            sigma: PdlMotion.blurToolbar,
            child: Column(children: <Widget>[surface('a'), surface('b')]),
          ),
        ),
      );
      for (final String id in <String>['a', 'b']) {
        expect(filters(id), findsOneWidget);
        expect(keyOf(tester, filters(id)), isNull);
        expect(veilOf(tester, id), const Color(0x8C242424));
      }
      expect(find.byType(BackdropGroup), findsNothing);
    });

    testWidgets('le groupe rend son enfant lui-même', (
      WidgetTester tester,
    ) async {
      const Widget child = SizedBox(key: ValueKey<String>('enfant'));
      await tester.pumpWidget(const PdlBlurGroup(sigma: 6, child: child));
      Element? only;
      tester
          .element(find.byType(PdlBlurGroup))
          .visitChildren((Element e) => only = e);
      expect(only!.widget, same(child));
    });

    testWidgets('ni la coquille ni la carte ne posent de groupe', (
      WidgetTester tester,
    ) async {
      // Sous 600 points, la coquille a ses onglets.
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(400, 800);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        app(
          AdaptiveScaffold(
            selectedIndex: 0,
            onDestinationSelected: (_) {},
            child: hero(),
          ),
        ),
      );
      expect(find.byType(PdlBottomTabs), findsOneWidget);
      expect(find.byType(BackdropGroup), findsNothing);
      // Les onglets et les deux boutons de la carte.
      final List<Element> all = find.byType(BackdropFilter).evaluate().toList();
      expect(all, hasLength(3));
      for (final Element e in all) {
        expect((e.renderObject! as RenderBackdropFilter).backdropKey, isNull);
      }
    });
  });

  testWidgets('opaque : aucun filtre, voile plein, découpe conservée', (
    WidgetTester tester,
  ) async {
    PdlBlurVariant.debugOverride = PdlBlurVariant.opaque;
    await tester.pumpWidget(
      app(
        PdlBlurGroup(
          sigma: PdlMotion.blurToolbar,
          child: Column(children: <Widget>[surface('a')]),
        ),
      ),
    );
    expect(find.byType(BackdropFilter), findsNothing);
    expect(find.byType(BackdropGroup), findsNothing);
    expect(veilOf(tester, 'a'), const Color(0xFF242424));
    expect(
      find.descendant(
        of: find.byKey(const ValueKey<String>('a')),
        matching: find.byType(ClipRRect),
      ),
      findsOneWidget,
    );
  });

  group('grouped', () {
    setUp(() => PdlBlurVariant.debugOverride = PdlBlurVariant.grouped);

    testWidgets('même groupe et même σ : même clé ; les autres, chacune la '
        'sienne ou aucune', (WidgetTester tester) async {
      await tester.pumpWidget(
        app(
          Column(
            children: <Widget>[
              PdlBlurGroup(
                sigma: 12,
                child: Column(
                  children: <Widget>[
                    surface('a'),
                    surface('b'),
                    surface('autre σ', sigma: 6),
                    PdlBlurGroup(
                      sigma: 6,
                      child: Column(
                        children: <Widget>[
                          surface('carte', sigma: 6),
                          // Ne remonte pas au groupe σ 12 du dessus.
                          surface('panneau'),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              surface('dehors'),
            ],
          ),
        ),
      );
      final BackdropKey? a = keyOf(tester, filters('a'));
      expect(a, isNotNull);
      expect(keyOf(tester, filters('b')), same(a));
      expect(keyOf(tester, filters('autre σ')), isNull);
      expect(keyOf(tester, filters('carte')), isNotNull);
      expect(keyOf(tester, filters('carte')), isNot(same(a)));
      expect(keyOf(tester, filters('panneau')), isNull);
      expect(keyOf(tester, filters('dehors')), isNull);
      expect(veilOf(tester, 'a'), const Color(0x8C242424));
    });

    testWidgets('la clé survit à une reconstruction du groupe', (
      WidgetTester tester,
    ) async {
      Widget build(double height) => app(
        PdlBlurGroup(
          sigma: 12,
          child: Column(
            children: <Widget>[
              surface('a'),
              SizedBox(height: height),
            ],
          ),
        ),
      );
      await tester.pumpWidget(build(1));
      final BackdropKey? before = keyOf(tester, filters('a'));
      await tester.pumpWidget(build(2));
      expect(before, isNotNull);
      expect(keyOf(tester, filters('a')), same(before));
    });

    testWidgets('la coquille groupe la barre épinglée et les onglets ; la '
        'carte, ses boutons et sa pastille', (WidgetTester tester) async {
      // Sous 600 points, la coquille a ses onglets.
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(400, 800);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        app(
          AdaptiveScaffold(
            selectedIndex: 0,
            onDestinationSelected: (_) {},
            child: Column(
              children: <Widget>[
                surface('barre'),
                hero(
                  foreground: Align(
                    alignment: Alignment.topCenter,
                    child: PdlAppBar(
                      variant: PdlAppBarVariant.overlay,
                      onBack: () {},
                      backSemanticLabel: 'Retour',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
      Set<BackdropKey?> keysIn(Finder parent) => <BackdropKey?>{
        for (final Element e
            in find
                .descendant(of: parent, matching: find.byType(BackdropFilter))
                .evaluate())
          (e.renderObject! as RenderBackdropFilter).backdropKey,
      };

      final BackdropKey? shell = keyOf(tester, filters('barre'));
      expect(shell, isNotNull);
      expect(keysIn(find.byType(PdlBottomTabs)), <BackdropKey?>{shell});

      expect(
        find.descendant(
          of: find.byType(PdlMapHero),
          matching: find.byType(BackdropFilter),
        ),
        findsNWidgets(3),
      );
      final Set<BackdropKey?> map = keysIn(find.byType(PdlMapHero));
      expect(map, hasLength(1));
      expect(map.single, isNotNull);
      expect(map.single, isNot(same(shell)));
    });
  });
}
