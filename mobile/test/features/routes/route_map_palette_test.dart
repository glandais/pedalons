import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/domain/shown_route.dart';
import 'package:pedalons/features/routes/domain/track_slope_colors.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/presentation/pages/route_generator_page.dart';
import 'package:pedalons/features/routes/presentation/pages/route_retouch_page.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_color_mode_switch.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_map.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_section.dart';
import 'package:pedalons/features/routes/providers/route_detail_provider.dart';
import 'package:pedalons/keys.dart';

import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'route_fixtures.dart';

/// Les couleurs des tracés suivent le **fond rendu**, jamais le thème
/// (BRAND-12) : la fiche d'un parcours, la retouche et le générateur.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  const List<List<double>> a = <List<double>>[
    <double>[5, 45],
    <double>[5.01, 45.01],
  ];
  const List<List<double>> b = <List<double>>[
    <double>[5.01, 45.01],
    <double>[5.02, 45.02],
  ];

  group('retouchTracks', () {
    test('l\'origine en muted tiretée, la retenue en track, la portion '
        'modifiée en changed — dans cet ordre', () {
      final List<PdlMapTrack> tracks = retouchTracks(
        palette: MapPalette.light,
        original: a,
        retouched: b,
        changed: b,
      );
      expect(tracks.map((PdlMapTrack t) => t.id), <String>[
        'original',
        'retouched',
        'changed',
      ]);
      expect(tracks[0].stroke, PdlTrackStroke.muted);
      expect(tracks[0].dashed, isTrue);
      expect(tracks[0].color, MapPalette.light.trackMuted);
      expect(tracks[1].stroke, PdlTrackStroke.track);
      expect(tracks[1].color, MapPalette.light.track);
      expect(tracks[2].stroke, PdlTrackStroke.changed);
      expect(tracks[2].color, MapPalette.light.trackChanged);
    });

    test('sans portion de deux points, pas de changed ; le ton sombre '
        'change les couleurs', () {
      final List<PdlMapTrack> tracks = retouchTracks(
        palette: MapPalette.dark,
        original: a,
        retouched: b,
        changed: const <List<double>>[
          <double>[5, 45],
        ],
      );
      expect(tracks.map((PdlMapTrack t) => t.id), <String>[
        'original',
        'retouched',
      ]);
      expect(tracks[1].color, MapPalette.dark.track);
    });
  });

  group('generatorTracks', () {
    test('une couleur par proposition, la huitième reprend la première en '
        'tireté', () {
      final List<PdlMapTrack> tracks = generatorTracks(
        MapPalette.light,
        List<List<List<List<double>>>>.generate(
          8,
          (_) => <List<List<double>>>[a],
        ),
      );
      expect(tracks, hasLength(8));
      expect(tracks[0].id, 'candidate0');
      for (int i = 0; i < 7; i++) {
        expect(tracks[i].color, MapPalette.light.multiTrack[i]);
        expect(tracks[i].dashed, isFalse);
      }
      expect(tracks[7].color, tracks[0].color);
      expect(tracks[7].dashed, isTrue);
      // Aucun rôle particulier : la sélection est l'affaire du contrôleur.
      expect(tracks.map((PdlMapTrack t) => t.stroke).toSet(), <PdlTrackStroke>{
        PdlTrackStroke.track,
      });
    });
  });

  group('RouteMap : le ton est celui du fond, pas du thème', () {
    Future<PdlMap> pumpMap(
      WidgetTester tester, {
      required String group,
      required bool darkVariant,
      required Brightness theme,
      List<TrackDto> tracks = const <TrackDto>[fixtureTrack],
      RouteColorBy colorBy = RouteColorBy.grade,
    }) async {
      RouteMap.debugSkipNativeMap = true;
      addTearDown(() => RouteMap.debugSkipNativeMap = false);
      final ShownRoute route = fixtureRouteDetail(
        permissions: permissionsFor(member: true, role: 'ORGANIZER'),
        tracks: tracks,
      ).shown;
      SharedPreferences.setMockInitialValues(<String, Object>{});
      final SharedPreferences prefs = await SharedPreferences.getInstance();
      await tester.binding.setSurfaceSize(const Size(400, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            sharedPreferencesProvider.overrideWithValue(prefs),
            appConfigProvider.overrideWith(
              (Ref ref) => Completer<ConfigDto>().future,
            ),
            mapStyleProvider.overrideWith(
              (Ref ref, Brightness _) => AsyncValue<ResolvedMapStyle?>.data(
                ResolvedMapStyle(
                  selectedId: 's',
                  dark: darkVariant,
                  style: MapStyleDto(
                    hillshade: 'FULL',
                    id: 'fond',
                    label: 'Fond',
                    group: group,
                    url: 'https://tiles.example/fond.json',
                  ),
                  url: 'https://tiles.example/fond.json',
                ),
              ),
            ),
          ],
          child: MaterialApp(
            theme: PedalonsTheme.build(theme),
            home: RouteMap(route: route, colorBy: colorBy),
          ),
        ),
      );
      await tester.pump();
      return tester.widget<RouteMapProbe>(find.byType(RouteMapProbe)).map;
    }

    testWidgets('le mode revêtement tirete le segment inconnu', (
      WidgetTester tester,
    ) async {
      const TrackDto surfaced = TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            <double>[5, 45, 200, 0],
            <double>[5.01, 45.01, 230, 1400],
            <double>[5.02, 45.02, 230, 2800],
          ],
        ),
        climbs: <ClimbDto>[],
        surfaceState: 'READY',
        surfaces: <SurfaceSpanDto>[
          SurfaceSpanDto(from: 0, to: 1400, surface: TrackSurface.paved),
          SurfaceSpanDto(from: 1400, to: 2800, surface: TrackSurface.unknown),
        ],
      );
      final PdlMap map = await pumpMap(
        tester,
        group: 'vector',
        darkVariant: false,
        theme: Brightness.light,
        tracks: const <TrackDto>[surfaced],
        colorBy: RouteColorBy.surface,
      );
      expect(map.tracks.single.dashedSegments, <bool>[false, true]);
    });

    testWidgets('un fond clair en thème sombre : palette claire', (
      WidgetTester tester,
    ) async {
      final PdlMap map = await pumpMap(
        tester,
        group: 'vector',
        darkVariant: false,
        theme: Brightness.dark,
      );
      expect(map.tone, MapTone.light);
      expect(map.tracks.single.color, MapPalette.light.track);
      expect(map.tracks.single.stroke, PdlTrackStroke.track);
    });

    testWidgets('un satellite en thème clair : palette sombre, couleurs des '
        'segments comprises', (WidgetTester tester) async {
      final PdlMap map = await pumpMap(
        tester,
        group: 'satellite',
        darkVariant: false,
        theme: Brightness.light,
      );
      expect(map.tone, MapTone.dark);
      expect(map.tracks.single.color, MapPalette.dark.track);
      expect(
        map.tracks.single.segmentColors,
        gradeSegmentColors(const <TrackDto>[
          fixtureTrack,
        ], palette: MapPalette.dark),
      );
    });
  });

  testWidgets('la fiche d\'un parcours : son plein écran a la légende, '
      'l\'interrupteur et le profil, sur le mode de la fiche (MOB-223)', (
    WidgetTester tester,
  ) async {
    RouteMap.debugSkipNativeMap = true;
    addTearDown(() => RouteMap.debugSkipNativeMap = false);
    tester.view.physicalSize = const Size(402 * 3, 874 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    const TrackDto surfaced = TrackDto(
      line: GeoJsonLineString(
        type: GeoJsonLineStringTypeType.lineString,
        coordinates: <List<double>>[
          <double>[5, 45, 200, 0],
          <double>[5.01, 45.01, 230, 1400],
          <double>[5.02, 45.02, 230, 2800],
        ],
      ),
      climbs: <ClimbDto>[],
      surfaceState: 'READY',
      surfaces: <SurfaceSpanDto>[
        SurfaceSpanDto(from: 0, to: 2800, surface: TrackSurface.paved),
      ],
    );
    const RouteKey key = RouteKey(teamSlug: 't', routeSlug: 'r');
    final RouteDetailDto route = fixtureRouteDetail(
      permissions: permissionsFor(member: true, role: 'ORGANIZER'),
      tracks: const <TrackDto>[surfaced],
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
                  group: 'satellite',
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
            body: SingleChildScrollView(child: RouteSection(trackKey: key)),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    // L'échelle est au ton du thème, clair, sous un fond satellite.
    expect(
      tester.widget<PdlColorRamp>(find.byType(PdlColorRamp)).casing,
      MapPalette.light.casing,
    );

    // Encastrée, la toucher l'agrandit, sans poser le réticule (MOB-227).
    PdlMap map() =>
        tester.widget<RouteMapProbe>(find.byType(RouteMapProbe).last).map;
    expect(map().onMapTapped, isNull);
    map().onUnclaimedTap!();
    await tester.pumpAndSettle();
    expect(map().onMapTapped, isNotNull);
    expect(map().onUnclaimedTap, isNull);
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    expect(
      tester.widget<PdlColorRamp>(find.byType(PdlColorRamp)).casing,
      MapPalette.dark.casing,
    );

    await tester.tap(find.byKey(keys.routeDetail.colorByMode('surface')));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.legendSurfaceCredit), findsOneWidget);
    await tester.tap(find.byKey(keys.routeDetail.profileDrawerHandle));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.drawerProfile), findsOneWidget);
    // La répartition du revêtement reste sur la fiche.
    expect(find.byKey(keys.routeDetail.surfaceBar), findsNothing);

    await tester.tap(find.byIcon(PdlIcons.close));
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<RouteColorModeSwitch>(
            find.byKey(keys.routeDetail.surfaceColorBy),
          )
          .value,
      RouteColorBy.surface,
    );
    expect(find.byKey(keys.routeDetail.surfaceBar), findsOneWidget);
    expect(find.byKey(keys.routeDetail.traceScale), findsNothing);
  });
}
