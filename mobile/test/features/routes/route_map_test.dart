import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_map.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_section.dart';
import 'package:pedalons/features/routes/providers/route_climb_layer_provider.dart';
import 'package:pedalons/features/routes/providers/route_detail_provider.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'route_fixtures.dart';

/// La couche « Cols et montées » de la carte d'un parcours (docs/LEDGER_*.md
/// MOB-264) : décochée à l'arrivée, un liseré par montée **sous** le tracé et
/// une pastille au sommet une fois cochée, la montée ouverte en `climbSelected`.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  const RouteKey key = RouteKey(teamSlug: 't', routeSlug: 'r');

  ClimbDto climb(int s, int e, {String? category, String? name}) => ClimbDto(
    startDistance: s,
    endDistance: e,
    elevationGain: 60,
    averageGradient: 6,
    maxGradient: 8,
    category: category,
    name: name,
    parts: const <ClimbPartDto>[],
  );

  // Un point tous les 100 m de 0 à 3 000 m, deux montées.
  final TrackDto track = TrackDto(
    line: GeoJsonLineString(
      type: GeoJsonLineStringTypeType.lineString,
      coordinates: <List<double>>[
        for (int i = 0; i <= 30; i++)
          <double>[5 + i * 0.001, 45 + i * 0.0005, 300 + i * 3.0, i * 100.0],
      ],
    ),
    climbs: <ClimbDto>[
      climb(500, 1500, category: 'CAT3', name: 'Col du Test'),
      climb(2000, 2800),
    ],
  );

  Future<void> pumpPage(WidgetTester tester) async {
    RouteMap.debugSkipNativeMap = true;
    addTearDown(() => RouteMap.debugSkipNativeMap = false);
    tester.view.physicalSize = const Size(402 * 3, 874 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final RouteDetailDto route = fixtureRouteDetail(
      permissions: permissionsFor(member: true, role: 'ORGANIZER'),
      tracks: <TrackDto>[track],
    );
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          routeDetailProvider(key).overrideWith((Ref ref) async => route),
          appConfigProvider.overrideWith(
            (Ref ref) => Completer<ConfigDto>().future,
          ),
          mapStyleProvider.overrideWith(
            (Ref ref, Brightness _) => const AsyncValue<ResolvedMapStyle?>.data(
              ResolvedMapStyle(
                selectedId: 's',
                style: MapStyleDto(
                  hillshade: 'FULL',
                  id: 'fond',
                  label: 'Fond',
                  group: 'vector',
                  url: 'https://tiles.example/fond.json',
                ),
                url: 'https://tiles.example/fond.json',
              ),
            ),
          ),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const Scaffold(
            body: SingleChildScrollView(
              child: RouteSection(trackKey: key, climbs: true),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  PdlMap map(WidgetTester tester) =>
      tester.widget<RouteMapProbe>(find.byType(RouteMapProbe).last).map;

  List<String> trackIds(WidgetTester tester) => <String>[
    for (final PdlMapTrack t in map(tester).tracks) t.id,
  ];

  Future<void> openFullscreenLegend(WidgetTester tester) async {
    map(tester).onUnclaimedTap!();
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
  }

  testWidgets('décochée, aucune montée sur la carte', (
    WidgetTester tester,
  ) async {
    await pumpPage(tester);
    expect(trackIds(tester), <String>['r1']);
    expect(map(tester).markers, isEmpty);

    await openFullscreenLegend(tester);
    expect(find.byKey(keys.routeDetail.climbLayerToggle), findsOneWidget);
    expect(find.textContaining('Cols et montées (2)'), findsOneWidget);
    expect(trackIds(tester), <String>['r1']);
    expect(map(tester).markers, isEmpty);
  });

  testWidgets(
    'cochée : un liseré par montée avant le tracé, une pastille au sommet',
    (WidgetTester tester) async {
      await pumpPage(tester);
      await openFullscreenLegend(tester);
      await tester.tap(find.byKey(keys.routeDetail.climbLayerToggle));
      await tester.pumpAndSettle();

      final PdlMap m = map(tester);
      expect(trackIds(tester), <String>['climb-1', 'climb-2', 'r1']);
      for (final PdlMapTrack t in m.tracks.take(2)) {
        expect(t.stroke, PdlTrackStroke.climb);
        expect(t.color, MapPalette.light.climb);
        expect(t.lines.single.length, greaterThanOrEqualTo(2));
      }
      expect(m.tracks.last.stroke, PdlTrackStroke.track);
      expect(m.markers.map((PdlMapMarker k) => k.id), <String>[
        'climb:1',
        'climb:2',
      ]);
      // Le sommet de la montée 1 est le 16e point (1 500 m).
      expect(m.markers.first.lon, closeTo(5.015, 1e-9));
      expect(m.markers.first.semanticLabel, 'Col du Test, voir le détail');
      expect(m.onHighlightTapped, isNotNull);
      expect(m.onMarkerTapped, isNotNull);

      // Décochée, tout disparaît.
      await tester.tap(find.byKey(keys.routeDetail.climbLayerToggle));
      await tester.pumpAndSettle();
      expect(trackIds(tester), <String>['r1']);
    },
  );

  testWidgets(
    'toucher un liseré ouvre sa montée, en climbSelected tant que la feuille '
    'est ouverte',
    (WidgetTester tester) async {
      await pumpPage(tester);
      await openFullscreenLegend(tester);
      await tester.tap(find.byKey(keys.routeDetail.climbLayerToggle));
      await tester.pumpAndSettle();
      // Fermer le panneau : il couvre la carte.
      await tester.tap(find.byKey(PdlMapLegend.buttonKey));
      await tester.pumpAndSettle();

      map(tester).onHighlightTapped!('climb-2');
      await tester.pumpAndSettle();

      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
      final PdlMap m = map(tester);
      expect(trackIds(tester), <String>['climb-1', 'climb-2', 'r1']);
      expect(m.tracks[0].stroke, PdlTrackStroke.climb);
      expect(m.tracks[1].stroke, PdlTrackStroke.climbSelected);
      expect(m.tracks[1].color, MapPalette.light.climbSelected);

      await tester.tap(find.byKey(keys.routeDetail.climbDetailBack));
      await tester.pumpAndSettle();
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
      expect(map(tester).tracks[1].stroke, PdlTrackStroke.climb);
    },
  );

  testWidgets('la pastille ouvre le détail de sa montée', (
    WidgetTester tester,
  ) async {
    await pumpPage(tester);
    await openFullscreenLegend(tester);
    await tester.tap(find.byKey(keys.routeDetail.climbLayerToggle));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();

    map(tester).onMarkerTapped!('climb:1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
    expect(find.text('Col du Test'), findsWidgets);
    final PdlMapTrack open = map(tester).tracks
        .firstWhere((PdlMapTrack t) => t.id == 'climb-1');
    expect(open.stroke, PdlTrackStroke.climbSelected);
    final PdlMapTrack other = map(tester).tracks
        .firstWhere((PdlMapTrack t) => t.id == 'climb-2');
    expect(other.stroke, PdlTrackStroke.climb);
  });

  testWidgets('la vignette dessine la couche mais un toucher ouvre le plein '
      'écran, pas le détail', (WidgetTester tester) async {
    await pumpPage(tester);
    final ProviderContainer container = ProviderScope.containerOf(
      tester.element(find.byType(RouteSection)),
    );
    container.read(routeClimbLayerProvider(key).notifier).state = true;
    await tester.pumpAndSettle();

    expect(trackIds(tester), <String>['climb-1', 'climb-2', 'r1']);
    expect(map(tester).onHighlightTapped, isNull);
    expect(map(tester).onUnclaimedTap, isNotNull);
    // Une pastille y ouvre le plein écran, jamais le détail.
    map(tester).onMarkerTapped!('climb:1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
    expect(find.byKey(PdlMapLegend.buttonKey), findsOneWidget);
  });

  testWidgets('d\'un build à l\'autre, les liserés sont égaux : la carte ne '
      'repose pas ses couches', (WidgetTester tester) async {
    await pumpPage(tester);
    final ProviderContainer container = ProviderScope.containerOf(
      tester.element(find.byType(RouteSection)),
    );
    container.read(routeClimbLayerProvider(key).notifier).state = true;
    await tester.pumpAndSettle();
    final List<PdlMapTrack> before = map(tester).tracks.toList();

    tester.element(find.byType(RouteMap).last).markNeedsBuild();
    await tester.pump();
    final List<PdlMapTrack> after = map(tester).tracks.toList();

    expect(after.length, before.length);
    for (int i = 0; i < before.length; i++) {
      expect(after[i], before[i], reason: after[i].id);
    }
  });
}
