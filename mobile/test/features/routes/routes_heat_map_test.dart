import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:maplibre_platform_interface/maplibre_platform_interface.dart'
    show MapLibreMapState, MapLibrePlatform;
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/data/tile_token_repository.dart';
import 'package:pedalons/features/routes/domain/route_filters.dart';
import 'package:pedalons/features/routes/presentation/pages/routes_page.dart';
import 'package:pedalons/features/routes/providers/route_editor_providers.dart';
import 'package:pedalons/features/routes/providers/route_list_provider.dart';
import 'package:pedalons/features/routes/providers/routes_map_style_provider.dart';
import 'package:pedalons/features/teams/providers/team_permission_providers.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../dev/support/gallery_fonts.dart';
import '../../support/localization.dart';

class _FakePlatform extends MapLibrePlatform {
  @override
  MapLibreMapState createWidgetState() => _FakeMapState();
}

class _FakeMapState extends MapLibreMapState {
  @override
  Widget build(BuildContext context) => const SizedBox.expand();

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeTilesClient implements TilesClient {
  int calls = 0;
  int expiresIn = 900;

  @override
  Future<TileTokenDto> mint() async => TileTokenDto(
    token: 'token-${++calls}',
    expiresAt: '',
    expiresIn: expiresIn,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

ResolvedMapStyle _basemap(String id) => ResolvedMapStyle(
  selectedId: id,
  style: MapStyleDto(
    hillshade: 'FULL',
    id: id,
    label: id,
    // Le ton se lit du fond : un satellite est sombre.
    group: id == 'sat' ? 'satellite' : 'vector',
    url: 'https://tiles.example/$id.json',
  ),
  url: 'https://tiles.example/$id.json',
);

/// La carte de chaleur d'une équipe (docs/LEDGER_*.md API-216).
void main() {
  setUpAll(loadTestTranslations);
  setUpAll(loadGalleryFonts);

  final MapLibrePlatform platform = MapLibrePlatform.instance;
  late SharedPreferences prefs;
  late _FakeTilesClient client;

  setUp(() async {
    setCurrentLocale('fr');
    MapLibrePlatform.instance = _FakePlatform();
    client = _FakeTilesClient();
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });
  tearDown(() => MapLibrePlatform.instance = platform);

  PdlMap map(WidgetTester tester) => tester.widget(find.byType(PdlMap));
  final Finder traces = find.byKey(keys.routes.mapModeTracesSegment);
  final Finder heat = find.byKey(keys.routes.mapModeHeatSegment);
  final Finder legend = find.byKey(keys.routes.heatLegend);

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  final StateProvider<String> basemap = StateProvider<String>(
    (Ref ref) => 'plan',
  );
  final StateProvider<bool?> allowed = StateProvider<bool?>((Ref ref) => null);

  /// [canSee] : le droit rendu par la fiche de l'équipe, `null` non lue.
  Future<ProviderContainer> open(
    WidgetTester tester, {
    bool? canSee = true,
    String? teamSlug = 'equipe',
    bool link = false,
    Size size = const Size(390, 844),
    double textScale = 1,
    RouteFilters? filters,
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final GoRouter router = GoRouter(
      initialLocation: link ? '/?color=heat' : '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (_, GoRouterState s) => RoutesPage(
            teamSlug: teamSlug,
            initialView: link ? null : RouteViewMode.map,
            initialMapStyle: routesMapStyleFromQuery(s.uri.queryParameters),
          ),
        ),
        GoRoute(
          path: '/equipes/:team/parcours/:route',
          builder: (_, GoRouterState s) => Text(
            'fiche ${s.pathParameters['team']}/${s.pathParameters['route']}',
          ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          unitSystemProvider.overrideWithValue(UnitSystem.metric),
          appConfigProvider.overrideWith(
            (Ref ref) => Completer<ConfigDto>().future,
          ),
          tileTokenRepositoryProvider.overrideWithValue(
            TileTokenRepository(client),
          ),
          if (filters != null)
            routeFiltersProvider(teamSlug).overrideWith((ref) => filters),
          routeBoundsProvider.overrideWith((Ref ref, RouteFilters f) => null),
          canManageRoutesProvider.overrideWith((ref, slug) => false),
          allowed.overrideWith((Ref ref) => canSee),
          canSeeRoutesHeatProvider.overrideWith(
            (ref, slug) => ref.watch(allowed),
          ),
          mapStyleProvider.overrideWith(
            (Ref ref, Brightness b) => AsyncValue<ResolvedMapStyle?>.data(
              _basemap(ref.watch(basemap)),
            ),
          ),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          builder: (BuildContext context, Widget? child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
          routerConfig: router,
        ),
      ),
    );
    await settle(tester);
    return ProviderScope.containerOf(tester.element(find.byType(RoutesPage)));
  }

  testWidgets('un membre : « Tracés » d’abord, puis « Chaleur » et sa légende, '
      'la caméra en place', (WidgetTester tester) async {
    await open(
      tester,
      filters: const RouteFilters(teamSlug: 'equipe', search: 'cols'),
    );
    expect(traces, findsOneWidget);
    expect(legend, findsNothing);
    expect(map(tester).massStyle, PdlMassStyle.traces);
    expect(map(tester).massTileUrl, isNot(contains('/heat/')));
    final PdlMap before = map(tester);

    await tester.tap(heat);
    await settle(tester);
    expect(
      map(tester).massTileUrl,
      contains('/api/teams/equipe/routes/tiles/heat/{z}/{x}/{y}.mvt?'),
    );
    expect(map(tester).massTileUrl, contains('search=cols'));
    expect(map(tester).massTileUrl, contains('t=token-1'));
    expect(map(tester).massStyle, PdlMassStyle.heat);
    expect(map(tester).fitBox, before.fitBox);
    expect(map(tester).controller, same(before.controller));
    expect(legend, findsOneWidget);
    expect(find.text('Sorties et voyages par parcours'), findsOneWidget);
    expect(find.text('20+'), findsOneWidget);

    await tester.tap(traces);
    await settle(tester);
    expect(legend, findsNothing);
    expect(map(tester).massStyle, PdlMassStyle.traces);
    expect(map(tester).massTileUrl, before.massTileUrl);
  });

  testWidgets('un parcours touché dit son nombre de sorties et voyages, mène à '
      'sa fiche, et se ferme au changement de mode', (
    WidgetTester tester,
  ) async {
    await open(tester);
    await tester.tap(heat);
    await settle(tester);
    // La tuile de chaleur ne nomme pas l'équipe.
    const Map<String, Object?> feature = <String, Object?>{
      'slug': 'boucle',
      'name': 'Boucle des cols',
      'rides': 3,
    };
    map(tester).onMassFeatureTapped!(feature);
    await settle(tester);
    expect(find.text('Boucle des cols'), findsOneWidget);
    expect(find.text('3 sorties et voyages'), findsOneWidget);

    await tester.tap(traces);
    await settle(tester);
    expect(find.text('Boucle des cols'), findsNothing);

    await tester.tap(heat);
    await settle(tester);
    map(tester).onMassFeatureTapped!(feature);
    await settle(tester);
    await tester.tap(find.text('Ouvrir'));
    await settle(tester);
    expect(find.text('fiche equipe/boucle'), findsOneWidget);
  });

  testWidgets('le mode tient en plein écran, au retour, par la liste et au '
      'renouvellement du jeton', (WidgetTester tester) async {
    client.expiresIn = 0;
    await open(tester);
    await tester.tap(heat);
    await settle(tester);

    client.expiresIn = 900;
    map(tester).onCameraIdle!(
      const PdlMapBox(minLon: 1, minLat: 48, maxLon: 2, maxLat: 49),
    );
    await settle(tester);
    expect(map(tester).massTileUrl, contains('token-2'));
    expect(map(tester).massTileUrl, contains('/tiles/heat/'));

    await tester.tap(find.bySemanticsLabel('Plein écran'));
    await settle(tester);
    expect(map(tester).massStyle, PdlMassStyle.heat);
    expect(legend, findsNothing);
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await settle(tester);
    expect(legend, findsOneWidget);

    await tester.tap(traces);
    await settle(tester);
    expect(map(tester).massStyle, PdlMassStyle.traces);
    expect(find.byKey(PdlMapLegend.buttonKey), findsNothing);
    await tester.tap(heat);
    await settle(tester);

    await tester.tap(find.bySemanticsLabel('Quitter le plein écran'));
    await settle(tester);
    expect(map(tester).massStyle, PdlMassStyle.heat);
    expect(legend, findsOneWidget);
  });

  testWidgets('« Chaleur » survit à un passage par la liste', (
    WidgetTester tester,
  ) async {
    final ProviderContainer container = await open(tester);
    await tester.tap(heat);
    await settle(tester);
    final RouteViewModeNotifier view = container.read(
      routeViewModeProvider(routeListKindOf('equipe')).notifier,
    );
    await view.select(RouteViewMode.list);
    await settle(tester);
    expect(find.byType(PdlMap), findsNothing);
    expect(container.read(routesMapStyleProvider('equipe')), PdlMassStyle.heat);
    await view.select(RouteViewMode.map);
    await settle(tester);
    expect(map(tester).massStyle, PdlMassStyle.heat);
  });

  testWidgets('un lien `?color=heat` ouvre la carte en chaleur', (
    WidgetTester tester,
  ) async {
    await open(tester, link: true);
    expect(map(tester).massStyle, PdlMassStyle.heat);
    expect(legend, findsOneWidget);
  });

  testWidgets('le lien suivi quand la section est déjà ouverte', (
    WidgetTester tester,
  ) async {
    await open(tester);
    expect(map(tester).massStyle, PdlMassStyle.traces);
    GoRouter.of(tester.element(find.byType(RoutesPage))).go('/?color=heat');
    await settle(tester);
    expect(map(tester).massStyle, PdlMassStyle.heat);
  });

  testWidgets('le même lien attend la fiche de l’équipe', (
    WidgetTester tester,
  ) async {
    final ProviderContainer container = await open(
      tester,
      link: true,
      canSee: null,
    );
    expect(heat, findsNothing);
    expect(map(tester).massStyle, PdlMassStyle.traces);
    expect(map(tester).massTileUrl, isNot(contains('/heat/')));

    container.read(allowed.notifier).state = true;
    await settle(tester);
    expect(map(tester).massStyle, PdlMassStyle.heat);
  });

  testWidgets('hors de l’équipe : ni bascule ni tuile de chaleur, même par le '
      'lien', (WidgetTester tester) async {
    await open(tester, link: true, canSee: false);
    expect(find.byType(PdlMap), findsOneWidget);
    expect(heat, findsNothing);
    expect(legend, findsNothing);
    expect(map(tester).massStyle, PdlMassStyle.traces);
    expect(
      map(tester).massTileUrl,
      contains('/api/teams/equipe/routes/tiles/{z}'),
    );
  });

  testWidgets('Explorer n’a pas la bascule', (WidgetTester tester) async {
    await open(tester, teamSlug: null);
    expect(find.byType(PdlMap), findsOneWidget);
    expect(heat, findsNothing);
  });

  testWidgets('la légende suit le ton du fond, pas du thème', (
    WidgetTester tester,
  ) async {
    final ProviderContainer container = await open(tester, link: true);
    List<Color> ramp() =>
        tester.widget<PdlColorRamp>(find.byType(PdlColorRamp)).colors;
    expect(ramp(), <Color>[
      for (final (_, Color c) in MapPalette.light.heatStops) c,
    ]);

    container.read(basemap.notifier).state = 'sat';
    await settle(tester);
    expect(map(tester).tone, MapTone.dark);
    expect(ramp(), <Color>[
      for (final (_, Color c) in MapPalette.dark.heatStops) c,
    ]);
  });

  for (final String language in <String>['fr', 'en']) {
    group('$language, 320 pt', () {
      // Hors de `testWidgets` : son horloge simulée n'attend pas le disque.
      setUp(() => loadTestTranslations(languageCode: language));
      tearDown(loadTestTranslations);

      for (final double scale in <double>[1, 1.3, 2]) {
        testWidgets('texte × $scale : rien ne déborde', (
          WidgetTester tester,
        ) async {
          await open(
            tester,
            link: true,
            size: const Size(320, 640),
            textScale: scale,
          );
          expect(legend, findsOneWidget);
          expect(tester.takeException(), isNull);
        });
      }
    });
  }

  for (final double scale in <double>[1, 1.3]) {
    testWidgets('à l’horizontale, texte × $scale : la légende à côté de la '
        'bascule, la carte garde sa hauteur', (WidgetTester tester) async {
      await open(tester, size: const Size(800, 360), textScale: scale);
      final double before = tester.getSize(find.byType(PdlMap)).height;
      await tester.tap(heat);
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(
        tester.getTopLeft(legend).dx,
        greaterThan(tester.getTopRight(heat).dx),
      );
      final double after = tester.getSize(find.byType(PdlMap)).height;
      expect(before - after, lessThan(40));
    });
  }

  test('l’adresse : `color=heat`, sinon les tracés', () {
    expect(
      routesMapStyleFromQuery(<String, String>{'color': 'heat'}),
      PdlMassStyle.heat,
    );
    expect(
      routesMapStyleFromQuery(<String, String>{'color': 'x'}),
      PdlMassStyle.traces,
    );
    expect(routesMapStyleFromQuery(<String, String>{}), PdlMassStyle.traces);
  });
}
