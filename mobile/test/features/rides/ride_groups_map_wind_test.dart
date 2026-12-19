import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_groups_map.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_weather_map_markers.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_group_selection_provider.dart';
import 'package:pedalons/features/routes/domain/route_difficulty.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/keys.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// Le vent sur la carte d'un groupe (ledger `MOB-91`) : la légende selon le
/// statut du leg et le mode, les couleurs posées sur le tracé, et le leg
/// transmis au plein écran. Hors Météo, le tracé se colore comme un parcours
/// — pente des montées, revêtement (ledger `MOB-105`).
void main() {
  setUpAll(loadTestTranslations);
  setUp(() => RideGroupsMap.debugSkipNativeMap = true);
  tearDown(() => RideGroupsMap.debugSkipNativeMap = false);

  const RideKey key = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-665');
  final RideGroupDto group = fixtureGroup(routeSlug: 'court');
  final RideDto ride = fixtureRide(groups: <RideGroupDto>[group]);

  // 30 km plein nord, un sommet par kilomètre : les deux tronçons du leg
  // (0 → 15 face, 15 → 30 dos) se partagent les 30 intervalles.
  final RouteDetailDto route = RouteDetailDto(
    permissions: kNoPermissions,
    elevationState: 'HD',
    tags: const [],
    id: 'r-court',
    slug: 'court',
    team: ride.team,
    name: 'Court',
    media: ride.media,
    distance: 30000,
    elevationGain: 0,
    elevationLoss: 0,
    surfaceType: 'ROAD',
    visibility: 'PUBLIC',
    createdBy: const PublicUserDto(id: 'u9', displayName: 'Créatrice'),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    tracks: <TrackDto>[
      TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            for (int i = 0; i <= 30; i++)
              <double>[5, 45 + i * 0.009, 300, i * 1000.0],
          ],
        ),
        climbs: const <ClimbDto>[],
      ),
    ],
    waypoints: const <WaypointDto>[],
    deleted: false,
  );

  Future<ProviderContainer> pump(
    WidgetTester tester, {
    required WeatherLegDto? leg,
    RouteColorBy mode = RouteColorBy.wind,
    WeatherAttributionDto? attribution,
    double? cursorDistance,
    RouteDetailDto? geometry,
    String styleGroup = 'vector',
  }) async {
    await tester.binding.setSurfaceSize(const Size(400, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final ProviderContainer container = ProviderContainer(
      overrides: [
        // La configuration ne revient jamais : ni fonds à choisir, ni ombrage,
        // ni centre par défaut — rien de ce que ce test regarde.
        appConfigProvider.overrideWith(
          (Ref ref) => Completer<ConfigDto>().future,
        ),
        mapStyleProvider.overrideWith(
          (Ref ref, Brightness b) => AsyncValue<ResolvedMapStyle?>.data(
            ResolvedMapStyle(
              selectedId: 's',
              style: MapStyleDto(
                hillshade: 'FULL',
                id: 'plan',
                label: 'Plan',
                group: styleGroup,
                url: 'https://tiles.example/plan.json',
              ),
              url: 'https://tiles.example/plan.json',
            ),
          ),
        ),
        rideRouteGeometryProvider.overrideWith(
          (Ref ref, RouteRef r) =>
              AsyncValue<RouteDetailDto>.data(geometry ?? route),
        ),
        // Pas de lot à charger : la carte cadre sur l'emprise de la sortie,
        // absente ici (ledger `MOB-244`).
        rideRouteGeometriesProvider.overrideWith(
          (Ref ref, RideKey k) => RideRouteGeometriesController(ref, k),
        ),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
        rideMapColorModeProvider.overrideWith((Ref ref, RideKey k) => mode),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: ListView(
              children: <Widget>[
                RideGroupsMap(
                  rideKey: key,
                  ride: ride,
                  focusGroup: group,
                  weatherLeg: leg,
                  weatherAttribution: attribution,
                  cursorDistance: cursorDistance,
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    return container;
  }

  PdlMap map(WidgetTester tester) => tester
      .widget<RideGroupsMapProbe>(find.byType(RideGroupsMapProbe).last)
      .map;

  /// Ouvre le plein écran, puis son panneau « Légende », fermé à l'arrivée.
  Future<void> openLegend(WidgetTester tester) async {
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.traceLegend), findsOneWidget);
  }

  PdlMapTrack track(WidgetTester tester) => tester
      .widget<RideGroupsMapProbe>(find.byType(RideGroupsMapProbe).first)
      .map
      .tracks
      .single;

  testWidgets('prévision et mode « Météo » : tracé coloré, légende en mots en '
      'plein écran', (WidgetTester tester) async {
    await pump(tester, leg: fixtureWindLeg());

    final List<Color> colors = track(tester).segmentColors!;
    expect(colors.length, 30);
    expect(
      colors.sublist(0, 15),
      everyElement(MapPalette.light.wind(RelativeWind.head)),
    );
    expect(
      colors.sublist(15),
      everyElement(MapPalette.light.wind(RelativeWind.tail)),
    );

    // Encastrée, « Agrandir » seul : ni bouton, ni légende (ledger `MOB-223`).
    expect(find.byKey(PdlMapLegend.buttonKey), findsNothing);
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);

    await openLegend(tester);
    expect(find.textContaining(RegExp(r'^Dos 15')), findsOneWidget);
    expect(find.textContaining(RegExp(r'^Face 15')), findsOneWidget);
    // Une part nulle garde son mot, sans longueur.
    expect(find.text('Travers'), findsOneWidget);
    expect(find.text('Prévision ancienne'), findsNothing);
    expect(find.text('Vent inconnu'), findsNothing);
    expect(
      find.textContaining('Plus la couleur est franche, plus le vent est fort'),
      findsOneWidget,
    );

    // Le même bouton le referme.
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);
  });

  testWidgets('sur un satellite, le hero et le tracé prennent le ton sombre '
      '(BRAND-12)', (WidgetTester tester) async {
    await pump(tester, leg: fixtureWindLeg(), styleGroup: 'satellite');

    expect(
      tester
          .widget<RideGroupsMapProbe>(find.byType(RideGroupsMapProbe))
          .map
          .tone,
      MapTone.dark,
    );
    final List<Color> colors = track(tester).segmentColors!;
    expect(
      colors.sublist(0, 15),
      everyElement(MapPalette.dark.wind(RelativeWind.head)),
    );
    expect(
      colors.sublist(15),
      everyElement(MapPalette.dark.wind(RelativeWind.tail)),
    );
    expect(
      MapPalette.dark.wind(RelativeWind.head),
      isNot(MapPalette.light.wind(RelativeWind.head)),
    );
  });

  testWidgets('mode Difficulté : la pente équivalente sur le tracé, '
      'l\'échelle en légende, les pastilles de Météo (ledger `WEB-247`)', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      leg: fixtureWindLeg(),
      mode: RouteColorBy.difficulty,
      attribution: const WeatherAttributionDto(
        name: 'Open-Meteo.com',
        url: 'https://open-meteo.com/',
      ),
    );

    // Le tracé est plat (300 m) : seul le vent compte, 30 km/h de face puis
    // 30 km/h dans le dos.
    final List<Color> colors = track(tester).segmentColors!;
    expect(colors.length, 30);
    final Color face = MapPalette.light.difficultyColor(
      difficultyOf(0, const PointWind(alignment: -1, speed: 30)),
    );
    final Color back = MapPalette.light.difficultyColor(
      difficultyOf(0, const PointWind(alignment: 1, speed: 30)),
    );
    expect(face, isNot(back));
    expect(colors.sublist(0, 15), everyElement(face));
    expect(colors.sublist(15), everyElement(back));

    // Tout ce que Météo montre reste : les pastilles, plus de bornes km.
    expect(map(tester).markers, isNotEmpty);
    expect(map(tester).kmMarkers, isEmpty);
    // Le tracé du groupe n'est plus tireté.
    expect(track(tester).dashed, isFalse);

    await openLegend(tester);
    expect(find.text('Comme une pente de'), findsOneWidget);
    expect(find.text('≤ −3'), findsOneWidget);
    expect(find.text('≥ 18 %'), findsOneWidget);
    expect(find.textContaining(RegExp(r'^Dos 15')), findsNothing);
    expect(find.textContaining('La pente et le vent ensemble'), findsOneWidget);
    expect(find.byKey(keys.routeDetail.legendWeatherCredit), findsOneWidget);
  });

  testWidgets('mode Difficulté sur un satellite : la palette du ton sombre', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      leg: fixtureWindLeg(),
      mode: RouteColorBy.difficulty,
      styleGroup: 'satellite',
    );

    final List<Color> colors = track(tester).segmentColors!;
    expect(
      colors.sublist(0, 15),
      everyElement(
        MapPalette.dark.difficultyColor(
          difficultyOf(0, const PointWind(alignment: -1, speed: 30)),
        ),
      ),
    );
  });

  testWidgets('Difficulté sans prévision : la pente', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      leg: fixtureWindLeg(status: 'UNAVAILABLE'),
      mode: RouteColorBy.difficulty,
    );

    expect(
      track(tester).segmentColors,
      everyElement(MapPalette.light.slopeColor(0)),
    );
  });

  testWidgets('STALE et vitesse par défaut : la légende le dit', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg(status: 'STALE', speedIsDefault: true));
    await openLegend(tester);

    expect(find.text('Prévision ancienne'), findsOneWidget);
    expect(find.text('Heures estimées à 25\u00a0km/h'), findsOneWidget);
  });

  testWidgets('mode Pente : la pente, et sa rampe en légende', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg(), mode: RouteColorBy.grade);

    // Un tracé plat : la teinte de 0 %, plus jamais la couleur unie du groupe.
    final List<Color> colors = track(tester).segmentColors!;
    expect(colors, hasLength(30));
    expect(colors, everyElement(MapPalette.light.slopeColor(0)));

    await openLegend(tester);
    expect(find.text('≤ −3'), findsOneWidget);
    expect(find.text('≥ 18 %'), findsOneWidget);
    expect(find.text('Comme une pente de'), findsNothing);
  });

  testWidgets('mode Pente : chaque segment à la teinte de sa pente, descente '
      'comprise', (WidgetTester tester) async {
    final TrackDto flat = route.tracks.single;
    // 6 % sur les quinze premiers segments, −6 % ensuite.
    double elevation = 300;
    final List<List<double>> coordinates = <List<double>>[
      for (int i = 0; i < flat.line.coordinates.length; i++)
        <double>[
          flat.line.coordinates[i][0],
          flat.line.coordinates[i][1],
          if (i == 0)
            elevation
          else
            elevation +=
                (i <= 15 ? 0.06 : -0.06) *
                (flat.line.coordinates[i][3] - flat.line.coordinates[i - 1][3]),
          flat.line.coordinates[i][3],
        ],
    ];
    await pump(
      tester,
      leg: fixtureLeg(),
      mode: RouteColorBy.grade,
      geometry: route.copyWith(
        tracks: <TrackDto>[
          flat.copyWith(line: flat.line.copyWith(coordinates: coordinates)),
        ],
      ),
    );

    final List<Color> colors = track(tester).segmentColors!;
    expect(colors.sublist(0, 15), everyElement(MapPalette.light.slopeColor(6)));
    expect(colors.sublist(15), everyElement(MapPalette.light.slopeColor(-6)));
  });

  testWidgets('mode Revêtement sans revêtement connu : la pente', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg(), mode: RouteColorBy.surface);

    expect(
      track(tester).segmentColors,
      everyElement(MapPalette.light.slopeColor(0)),
    );
  });

  testWidgets('un tronçon sans vent connu prend le bleu neutre', (
    WidgetTester tester,
  ) async {
    final WeatherLegDto leg = fixtureWindLeg();
    // Plus de prévision au-delà de 15 km : le vent s'y perd.
    await pump(
      tester,
      leg: leg.copyWith(
        checkpoints: <WeatherCheckpointDto>[
          leg.checkpoints[0],
          leg.checkpoints[1],
          leg.checkpoints[2].copyWith(weather: null),
          leg.checkpoints[3].copyWith(weather: null),
        ],
      ),
    );

    final List<Color> colors = track(tester).segmentColors!;
    expect(
      colors.sublist(0, 15),
      everyElement(MapPalette.light.wind(RelativeWind.head)),
    );
    expect(colors.sublist(15), everyElement(MapPalette.light.slopeNeutral));

    await openLegend(tester);
    expect(find.text('Vent inconnu'), findsOneWidget);
  });

  testWidgets('Difficulté : un tronçon sans vent connu prend le bleu neutre, '
      'jamais la couleur de sa seule pente (ledger `WEB-247`)', (
    WidgetTester tester,
  ) async {
    final WeatherLegDto leg = fixtureWindLeg();
    await pump(
      tester,
      mode: RouteColorBy.difficulty,
      leg: leg.copyWith(
        checkpoints: <WeatherCheckpointDto>[
          leg.checkpoints[0],
          leg.checkpoints[1],
          leg.checkpoints[2].copyWith(weather: null),
          leg.checkpoints[3].copyWith(weather: null),
        ],
      ),
    );

    final List<Color> colors = track(tester).segmentColors!;
    // Avant 15 km, face au vent sur le plat : une montée équivalente.
    expect(
      colors.sublist(0, 15),
      everyElement(isNot(MapPalette.light.slopeNeutral)),
    );
    expect(colors.sublist(15), everyElement(MapPalette.light.slopeNeutral));

    await openLegend(tester);
    expect(find.text('Vent inconnu'), findsOneWidget);
  });

  for (final String status in <String>[
    'NOT_YET_AVAILABLE',
    'NO_LOCATION',
    'OUT_OF_RANGE',
    'UNAVAILABLE',
  ]) {
    testWidgets('$status : pas de Météo, même choisie — la pente', (
      WidgetTester tester,
    ) async {
      await pump(tester, leg: fixtureLeg(status: status));

      expect(
        track(tester).segmentColors,
        everyElement(MapPalette.light.slopeColor(0)),
      );
    });
  }

  testWidgets('le plein écran reçoit le leg et l\'interrupteur, sur le même '
      'état, aller et retour', (WidgetTester tester) async {
    final WeatherLegDto leg = fixtureWindLeg();
    final ProviderContainer container = await pump(tester, leg: leg);
    // Encastrée, la carte n'a pas d'interrupteur sur elle : il est sous elle,
    // dans l'onglet.
    expect(find.byKey(keys.routeDetail.fullscreenColorBy), findsNothing);

    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final RideGroupsMap full = tester.widget<RideGroupsMap>(
      find.byWidgetPredicate((Widget w) => w is RideGroupsMap && w.fullscreen),
    );
    expect(identical(full.weatherLeg, leg), isTrue);
    // L'interrupteur du plein écran (ledger `MOB-105`), pas une bascule de la
    // feuille des couches — ici, sans fonds ni ombrage, pas de feuille.
    expect(find.byIcon(PdlIcons.layers), findsNothing);
    expect(
      find.byKey(const ValueKey<String>('pdlMapHeroSwitch_wind')),
      findsNothing,
    );
    final Finder toggle = find.byKey(keys.routeDetail.fullscreenColorBy);
    expect(toggle, findsOneWidget);
    expect(
      find.descendant(of: find.byWidget(full), matching: toggle),
      findsOneWidget,
    );
    expect(tester.widget<RideMapColorSwitch>(toggle).modes, <RouteColorBy>[
      RouteColorBy.grade,
      RouteColorBy.wind,
      RouteColorBy.difficulty,
    ]);
    expect(tester.widget<RideMapColorSwitch>(toggle).value, RouteColorBy.wind);

    // Pente, choisie en plein écran : l'état partagé change, la carte du
    // plein écran suit.
    await tester.tap(
      find.descendant(
        of: toggle,
        matching: find.byKey(keys.routeDetail.colorByMode('grade')),
      ),
    );
    await tester.pumpAndSettle();
    expect(container.read(rideMapColorModeProvider(key)), RouteColorBy.grade);
    expect(map(tester).markers, isEmpty);
    expect(
      map(tester).tracks.single.segmentColors,
      everyElement(MapPalette.light.slopeColor(0)),
    );

    // Retour : la carte encastrée aussi.
    await tester.tap(find.byIcon(PdlIcons.close));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.fullscreenColorBy), findsNothing);
    expect(
      track(tester).segmentColors,
      everyElement(MapPalette.light.slopeColor(0)),
    );
  });

  testWidgets('plein écran sans prévision ni revêtement : rien à choisir, pas '
      'd\'interrupteur', (WidgetTester tester) async {
    await pump(tester, leg: null, mode: RouteColorBy.grade);
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    expect(find.byKey(keys.routeDetail.fullscreenColorBy), findsNothing);
  });

  // ── Palier 2 (ledger `MOB-92`) ─────────────────────────────────────────
  const WeatherAttributionDto openMeteo = WeatherAttributionDto(
    name: 'Open-Meteo.com',
    url: 'https://open-meteo.com/',
  );

  testWidgets('le crédit des prévisions est dans la légende du plein écran', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg(), attribution: openMeteo);

    await openLegend(tester);
    expect(find.byKey(keys.routeDetail.legendWeatherCredit), findsOneWidget);
    expect(find.text('Prévisions : Open-Meteo.com'), findsOneWidget);
  });

  testWidgets('encastrée en mode « Météo » : les pastilles, et un toucher '
      'ouvre le plein écran, pas leur feuille (ledger `MOB-107`)', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg());

    final PdlMap embedded = map(tester);
    expect(embedded.markers.map((PdlMapMarker m) => m.id), <String>[
      'weather.checkpoint.0',
      'weather.checkpoint.1',
    ]);
    expect(embedded.onMarkerTapped, isNotNull);

    embedded.onMarkerTapped!('weather.checkpoint.1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsNothing);
    expect(find.byType(PdlSheet), findsNothing);
    expect(
      find.byWidgetPredicate((Widget w) => w is RideGroupsMap && w.fullscreen),
      findsOneWidget,
    );
    // Le plein écran, lui, n'a pas changé : la pastille ouvre sa feuille.
    map(tester).onMarkerTapped!('weather.checkpoint.1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsOneWidget);
  });

  testWidgets(
    'hors mode « Météo », les bornes kilométriques du groupe (MOB-120)',
    (WidgetTester tester) async {
      await pump(tester, leg: fixtureLeg(), mode: RouteColorBy.grade);
      expect(map(tester).kmMarkers, isNotEmpty);
    },
  );

  testWidgets('en mode « Météo », pas de bornes kilométriques (MOB-120)', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg());
    expect(map(tester).kmMarkers, isEmpty);
  });

  RideGroupDto g(String id, String? slug) =>
      fixtureGroup(id: id, routeSlug: slug);

  test('bornes (MOB-121), plusieurs groupes sur le même parcours : oui', () {
    expect(
      rideMapShowsKmMarkers(
        fixtureRide(groups: <RideGroupDto>[g('a', 'court'), g('b', 'court')]),
        null,
      ),
      isTrue,
    );
  });

  test('bornes (MOB-121), des parcours différents : non', () {
    expect(
      rideMapShowsKmMarkers(
        fixtureRide(groups: <RideGroupDto>[g('a', 'court'), g('b', 'long')]),
        null,
      ),
      isFalse,
    );
  });

  test('bornes (MOB-121), la page d\'un groupe : toujours', () {
    final RideGroupDto only = g('a', 'court');
    expect(
      rideMapShowsKmMarkers(
        fixtureRide(groups: <RideGroupDto>[only, g('b', 'long')]),
        only,
      ),
      isTrue,
    );
  });

  testWidgets('encastrée hors mode « Météo » : aucune pastille', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg(), mode: RouteColorBy.grade);

    expect(map(tester).markers, isEmpty);
    expect(map(tester).onMarkerTapped, isNull);
  });

  testWidgets('plein écran en mode « Météo » : les pastilles, et le détail au '
      'toucher', (WidgetTester tester) async {
    await pump(tester, leg: fixtureLeg());
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final PdlMap full = map(tester);
    // Départ et point en route : l'arrivée du fixture n'a pas de météo.
    expect(full.markers.map((PdlMapMarker m) => m.id), <String>[
      'weather.checkpoint.0',
      'weather.checkpoint.1',
    ]);
    // 15 km chaînés : le 15ᵉ sommet du tracé.
    expect(full.markers[1].lat, closeTo(45 + 15 * 0.009, 1e-9));

    full.onMarkerTapped!('weather.checkpoint.1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsOneWidget);
    expect(find.text('Rafales 32\u00a0km/h'), findsOneWidget);
  });

  testWidgets('plein écran : la goutte ouvre l\'alerte pluie', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      leg: fixtureLeg(
        rainAlert: const WeatherRainAlertDto(
          probability: 70,
          time: '2026-07-29T20:05:00Z',
          condition: 'RAIN',
          distance: 15000,
        ),
      ),
    );
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final PdlMap full = map(tester);
    expect(
      full.markers.map((PdlMapMarker m) => m.id),
      contains(weatherRainMarkerId),
    );

    full.onMarkerTapped!(weatherRainMarkerId);
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsOneWidget);
    expect(find.text('Pluie probable'), findsOneWidget);
  });

  testWidgets('les libellés des pastilles suivent la langue : seules les '
      'positions sont mémorisées', (WidgetTester tester) async {
    addTearDown(loadTestTranslations);
    await pump(tester, leg: fixtureLeg());
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
    expect(map(tester).markers.first.semanticLabel, startsWith('Départ'));

    // Même parcours, même leg : la mémoire des positions sert, mais la
    // langue a changé entre-temps.
    await tester.runAsync(() => loadTestTranslations(languageCode: 'en'));
    for (final Element e in find.byType(RideGroupsMap).evaluate()) {
      e.markNeedsBuild();
    }
    await tester.pumpAndSettle();
    expect(map(tester).markers.first.semanticLabel, startsWith('Start'));
  });

  testWidgets('plein écran, mode éteint : aucune pastille', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg(), mode: RouteColorBy.grade);
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    expect(map(tester).markers, isEmpty);
  });

  // ── Le réticule de la frise (ledger `MOB-93`) ───────────────────────────

  testWidgets('sans point de frise touché : pas de réticule', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureLeg());

    expect(map(tester).cursor, isNull);
  });

  testWidgets('le réticule tombe à la distance chaînée, sur deux traces', (
    WidgetTester tester,
  ) async {
    // Deux traces : 10 km plein nord, puis un saut de ~8 km vers l'est, et
    // 20 km dont la distance repart de 0. 15 km chaînés (saut nul) tombent au
    // 5ᵉ kilomètre de la seconde ; `PolylineIndex`, qui compte le saut,
    // tomberait ailleurs.
    final RouteDetailDto twoTracks = route.copyWith(
      tracks: <TrackDto>[
        TrackDto(
          line: GeoJsonLineString(
            type: GeoJsonLineStringTypeType.lineString,
            coordinates: <List<double>>[
              for (int i = 0; i <= 10; i++)
                <double>[5, 45 + i * 0.009, 300, i * 1000.0],
            ],
          ),
          climbs: const <ClimbDto>[],
        ),
        TrackDto(
          line: GeoJsonLineString(
            type: GeoJsonLineStringTypeType.lineString,
            coordinates: <List<double>>[
              for (int j = 0; j <= 20; j++)
                <double>[5.1, 45 + (10 + j) * 0.009, 300, j * 1000.0],
            ],
          ),
          climbs: const <ClimbDto>[],
        ),
      ],
    );
    await pump(
      tester,
      leg: fixtureLeg(),
      cursorDistance: 15000,
      geometry: twoTracks,
    );

    final PdlMapPoint cursor = map(tester).cursor!;
    expect(cursor.lon, 5.1);
    expect(cursor.lat, closeTo(45 + 15 * 0.009, 1e-9));
  });

  // ── La carte du bas (ledger `MOB-129`) ─────────────────────────────────
  /// La carte de surface qui porte [of].
  Finder cardOf(Finder of) =>
      find.ancestor(of: of, matching: find.byType(PdlMapFloatingCard));

  /// La place publiée par le hero à la carte qu'il encadre.
  double insetOf(WidgetTester tester) => PdlMapBottomInset.of(
    tester.element(find.byType(RideGroupsMapProbe).last),
  );

  testWidgets('plein écran : le tiroir « Profil », replié à l\'arrivée, '
      'que le hero mesure (ledger `MOB-223`)', (WidgetTester tester) async {
    await pump(tester, leg: fixtureWindLeg());
    expect(find.byKey(keys.routeDetail.profileDrawer), findsNothing);
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final Finder toggle = find.byKey(keys.routeDetail.fullscreenColorBy);
    final Finder handle = find.byKey(keys.routeDetail.profileDrawerHandle);
    final Finder profile = find.byKey(keys.routeDetail.drawerProfile);
    expect(cardOf(toggle), findsOneWidget);
    expect(handle, findsOneWidget);
    expect(profile, findsNothing);
    final Rect folded = tester.getRect(cardOf(toggle));
    // La ligne du bas (échelle, crédit ⓘ) se pose au-dessus.
    expect(insetOf(tester), folded.height + PdlSpacing.sectionTightV);

    await tester.tap(handle);
    await tester.pumpAndSettle();
    expect(profile, findsOneWidget);
    expect(find.byKey(keys.routeDetail.traceScale), findsOneWidget);
    // Les barres à la pente, la bande du vent dessous (`MOB-106`).
    final PdlElevationProfile chart = tester.widget(profile);
    expect(chart.bandColors, isNotEmpty);
    expect(chart.barColors, everyElement(MapPalette.light.slopeColor(0)));
    final Rect open = tester.getRect(cardOf(toggle));
    expect(open.height, greaterThan(folded.height));
    expect(insetOf(tester), open.height + PdlSpacing.sectionTightV);
    // Les boutons de la carte restent au-dessus du tiroir.
    expect(
      tester.getRect(find.byKey(PdlMapLegend.buttonKey)).bottom,
      lessThan(open.top),
    );

    // Le curseur de l'échelle suit le point survolé : de face, à droite.
    expect(find.byKey(PdlColorRamp.cursorKey), findsNothing);
    chart.cursorDistance!.value = 5000;
    await tester.pump();
    final Rect ramp = tester.getRect(find.byType(PdlColorRamp));
    expect(
      tester.getCenter(find.byKey(PdlColorRamp.cursorKey)).dx,
      closeTo(ramp.right, 0.01),
    );

    // Ouvrir puis refermer la légende laisse le tiroir ouvert.
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    expect(profile, findsOneWidget);
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    expect(profile, findsOneWidget);

    // Glisser la poignée vers le bas le replie ; un geste court ne fait rien.
    await tester.drag(handle, const Offset(0, 200));
    await tester.pumpAndSettle();
    expect(profile, findsNothing);
    // Replié, plus de réticule.
    expect(chart.cursorDistance!.value, isNull);
    await tester.drag(handle, const Offset(0, -200));
    await tester.pumpAndSettle();
    expect(profile, findsOneWidget);
  });

  testWidgets('à l\'horizontale, tiroir ouvert : la légende et les boutons '
      'tiennent', (WidgetTester tester) async {
    await pump(tester, leg: fixtureWindLeg());
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
    await tester.binding.setSurfaceSize(const Size(800, 360));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.routeDetail.profileDrawerHandle));
    await tester.pumpAndSettle();

    expect(find.byKey(keys.routeDetail.drawerProfile), findsOneWidget);
    expect(
      tester.getRect(find.byKey(PdlMapLegend.buttonKey)).top,
      greaterThanOrEqualTo(0),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('vignette : rien en bas de la carte', (
    WidgetTester tester,
  ) async {
    await pump(tester, leg: fixtureWindLeg());
    await tester.pump();
    expect(find.byType(PdlMapFloatingCard), findsNothing);
    expect(insetOf(tester), 0);
  });
}
