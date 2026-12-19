import 'package:pedalons/core/theme/map_colors.generated.dart';

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/presentation/widgets/weather_map_layer.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';
import 'package:pedalons/features/routes/domain/shown_route.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_color_mode_switch.dart';
import 'package:pedalons/features/trips/domain/trip_weather_map.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_weather_provider.dart';
import 'package:pedalons/features/trips/providers/trip_stage_selection_provider.dart';
import 'package:pedalons/keys.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import 'trip_fixtures.dart';

/// La carte d'ensemble d'un voyage en mode « Météo » (ledger `MOB-94`) :
/// chaque étape colorée par **son** vent, les pastilles de **toutes** les
/// étapes en plein écran (à l'heure de la zone de chacune), une légende qui
/// additionne les parts et dit lesquelles, et des distances chaînées **par
/// étape**, saut nul entre les traces d'un même parcours.
class _Routes implements RouteRepository {
  _Routes(this.routes);

  final Map<String, RouteDetailDto> routes;

  @override
  Future<RoutesBulkResponse> getRoutesBulk(
    String teamSlug,
    List<String> slugs, {
    bool geometry = true,
  }) async => RoutesBulkResponse(
    routes: <RouteDetailDto>[
      for (final String s in slugs)
        if (routes[s] != null) routes[s]!,
    ],
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Un tracé plein nord depuis [lat0], un sommet par kilomètre, la distance
/// repartant de 0 (4ᵉ composante).
TrackDto _track(double lat0, int km) => TrackDto(
  line: GeoJsonLineString(
    type: GeoJsonLineStringTypeType.lineString,
    coordinates: <List<double>>[
      for (int i = 0; i <= km; i++)
        <double>[5, lat0 + i * 0.009, 300, i * 1000],
    ],
  ),
  climbs: const <ClimbDto>[],
);

RouteDetailDto _route(String slug, List<TrackDto> tracks) => RouteDetailDto(
  permissions: kNoPermissions,
  elevationState: 'HD',
  tags: const [],
  id: 'r-$slug',
  slug: slug,
  team: kFixtureTeam,
  name: slug,
  media: kEmptyMedia,
  distance: 30000,
  elevationGain: 0,
  elevationLoss: 0,
  surfaceType: 'ROAD',
  visibility: 'PUBLIC',
  createdBy: const PublicUserDto(id: 'u9', displayName: 'Créatrice'),
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  tracks: tracks,
  waypoints: const <WaypointDto>[],
  deleted: false,
);

/// Le leg de J2 : 0 → 10 km dos, 10 → 20 km face, un point de passage à
/// 15 km — sur la **seconde** trace de son parcours.
WeatherLegDto _legJ2({String status = 'OK', bool windy = false}) {
  final WeatherLegDto leg = _legJ2Base(status: status);
  if (!windy) return leg;
  // Un vent franc de 30 km/h (ledger `WEB-245`) : dos jusqu'à 10 km, face
  // ensuite.
  return leg.copyWith(
    checkpoints: <WeatherCheckpointDto>[
      for (final (int, String, double, double) c
          in <(int, String, double, double)>[
            (0, 'START', 0, 180),
            (1, 'EN_ROUTE', 9999, 180),
            (2, 'EN_ROUTE', 10000, 0),
            (3, 'FINISH', 20000, 0),
          ])
        WeatherCheckpointDto(
          indexField: c.$1,
          kind: c.$2,
          distance: c.$3,
          time: '2099-08-13T07:00:00Z',
          weather: fixtureConditions(windSpeed: 30, windDirection: c.$4),
        ),
    ],
  );
}

WeatherLegDto _legJ2Base({String status = 'OK'}) => WeatherLegDto(
  status: status,
  startTime: '2099-08-13T07:00:00Z',
  averageSpeed: 25,
  speedIsDefault: false,
  distance: 20000,
  arrivalTime: '2099-08-13T08:00:00Z',
  checkpoints: <WeatherCheckpointDto>[
    WeatherCheckpointDto(
      indexField: 0,
      kind: 'START',
      distance: 0,
      time: '2099-08-13T07:00:00Z',
      weather: fixtureConditions(),
      relativeWind: 'TAIL',
      headwind: -8,
      relativeWindAngle: 10,
    ),
    WeatherCheckpointDto(
      indexField: 1,
      kind: 'EN_ROUTE',
      distance: 15000,
      time: '2099-08-13T07:36:00Z',
      weather: fixtureConditions(),
      relativeWind: 'HEAD',
      headwind: 9,
      relativeWindAngle: 170,
    ),
  ],
  segments: const <WindSegmentDto>[
    WindSegmentDto(
      fromDistance: 0,
      toDistance: 10000,
      relativeWind: 'TAIL',
      headwind: -8,
    ),
    WindSegmentDto(
      fromDistance: 10000,
      toDistance: 20000,
      relativeWind: 'HEAD',
      headwind: 9,
    ),
  ],
  windExposure: const WindExposureDto(head: 10000, cross: 0, tail: 10000),
  prevailingWind: const WindDto(speed: 17, direction: 300, compass: 'NW'),
);

void main() {
  setUpAll(loadTestTranslations);
  setUp(() => TripMap.debugSkipNativeMap = true);
  tearDown(() => TripMap.debugSkipNativeMap = false);

  const TripKey key = TripKey(teamSlug: 'n-peloton', tripSlug: 'gtmc-bromance');

  // J1 : 30 km sur une trace. J2 : deux traces de 10 km, la seconde loin au
  // nord de la première — un saut que les distances météo ne comptent pas.
  final Map<String, RouteDetailDto> routes = <String, RouteDetailDto>{
    'gtmc-j1': _route('gtmc-j1', <TrackDto>[_track(45, 30)]),
    'gtmc-j2': _route('gtmc-j2', <TrackDto>[_track(46, 10), _track(47, 10)]),
  };

  TripDto trip({String status = 'PUBLISHED', String? endDate}) => fixtureTrip(
    status: status,
    endDate: endDate ?? '2099-08-18T07:00:00Z',
    stages: <TripStageDto>[
      fixtureStage(index: 1, route: fixtureStageRoute()),
      fixtureStage(
        index: 2,
        dateTime: '2099-08-13T07:00:00Z',
        timezone: 'Asia/Tokyo',
        route: fixtureStageRoute(slug: 'gtmc-j2', name: 'GTMC J2'),
      ),
      // Sans parcours : pas de tracé, pas de part.
      fixtureStage(index: 3),
    ],
  );

  const WeatherAttributionDto openMeteo = WeatherAttributionDto(
    name: 'Open-Meteo.com',
    url: 'https://open-meteo.com/',
  );

  TripWeatherDto weather({String j2Status = 'OK', bool windy = false}) =>
      TripWeatherDto(
        status: 'OK',
        attribution: openMeteo,
        stages: <TripStageWeatherDto>[
          TripStageWeatherDto(
            departure: DepartureWeatherDto(status: 'OK'),
            stageId: 's1',
            leg: windy
                ? fixtureWindLeg(groupId: null)
                : fixtureLeg(groupId: null),
          ),
          TripStageWeatherDto(
            departure: DepartureWeatherDto(status: 'OK'),
            stageId: 's2',
            leg: _legJ2(status: j2Status, windy: windy),
          ),
        ],
      );

  Future<(ProviderContainer, List<int>)> pump(
    WidgetTester tester, {
    required TripDto trip,
    TripWeatherDto? dto,
    bool? windMode,
    RouteColorBy? colorBy,
    Map<String, RouteDetailDto>? served,
    String? selected,
    void Function(TripStageDto stage, RouteColorBy mode)? onOpenLayer,
  }) async {
    await tester.binding.setSurfaceSize(const Size(400, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final List<int> weatherCalls = <int>[0];
    final ProviderContainer container = ProviderContainer(
      overrides: [
        appConfigProvider.overrideWith(
          (Ref ref) => Completer<ConfigDto>().future,
        ),
        mapStyleProvider.overrideWith(
          (Ref ref, Brightness b) => const AsyncValue<ResolvedMapStyle?>.data(
            ResolvedMapStyle(
              selectedId: 's',
              style: MapStyleDto(
                hillshade: 'FULL',
                id: 'plan',
                label: 'Plan',
                group: 'vector',
                url: 'https://tiles.example/plan.json',
              ),
              url: 'https://tiles.example/plan.json',
            ),
          ),
        ),
        routeRepositoryProvider.overrideWithValue(_Routes(served ?? routes)),
        tripDetailProvider.overrideWith((Ref ref, TripKey k) async => trip),
        tripWeatherProvider.overrideWith((Ref ref, TripKey k) async {
          weatherCalls[0]++;
          return dto ?? weather();
        }),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
        if (windMode != null || colorBy != null)
          tripMapColorModeProvider.overrideWith(
            (Ref ref, TripKey k) =>
                colorBy ?? (windMode! ? RouteColorBy.wind : RouteColorBy.grade),
          ),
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
                TripMap(
                  tripKey: key,
                  trip: trip,
                  selectedStageId: selected,
                  onSelect: (String _) {},
                  onOpenLayer: onOpenLayer,
                ),
              ],
            ),
          ),
        ),
      ),
    );
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    return (container, weatherCalls);
  }

  PdlMap map(WidgetTester tester) =>
      tester.widget<TripMapProbe>(find.byType(TripMapProbe).last).map;

  PdlMapTrack track(WidgetTester tester, String stageId) =>
      map(tester).tracks.singleWhere((PdlMapTrack t) => t.id == stageId);

  TripMapColorBy shown(WidgetTester tester, Key switchKey) => tester
      .widget<MapColorModeSwitch<TripMapColorBy>>(find.byKey(switchKey))
      .value;

  Finder segment(Key switchKey, TripMapColorBy mode) => find.descendant(
    of: find.byKey(switchKey),
    matching: find.byKey(keys.trip.mapColorByMode(mode.name)),
  );

  Future<void> openLegend(WidgetTester tester) async {
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
  }

  testWidgets('une étape décochée emporte ses bornes (MOB-275)', (
    WidgetTester tester,
  ) async {
    PlaceDetailDto place(String name, double lon) => PlaceDetailDto(
      id: name,
      name: name,
      startPlace: true,
      endPlace: true,
      geometry: GeoJsonPoint(
        type: GeoJsonPointTypeType.point,
        coordinates: <double>[lon, 45],
      ),
    );
    final TripDto base = trip();
    final TripDto placed = base.copyWith(
      stages: <TripStageDto>[
        for (final (int i, TripStageDto s) in base.orderedStages.indexed)
          s.copyWith(
            startPlace: place('d${i + 1}', i.toDouble()),
            endPlace: place('a${i + 1}', i + 0.5),
          ),
      ],
    );
    final (ProviderContainer container, _) = await pump(tester, trip: placed);
    expect(map(tester).start?.label, 'd1');
    expect(map(tester).end?.label, 'a3');

    Future<void> hide(Set<String> ids) async {
      container.read(hiddenTripStagesProvider(key).notifier).state = ids;
      await tester.pump();
    }

    await hide(<String>{'s1', 's3'});
    expect(map(tester).start?.label, 'd2');
    expect(map(tester).end?.label, 'a2');

    await hide(<String>{'s1', 's2', 's3'});
    expect(map(tester).start, isNull);
    expect(map(tester).end, isNull);
  });

  testWidgets('des tracés en échec se comptent au pluriel (MOB-275)', (
    WidgetTester tester,
  ) async {
    await pump(tester, trip: trip(), served: const <String, RouteDetailDto>{});
    expect(find.text("2 tracés n'ont pas pu être chargés."), findsOneWidget);
    await pump(
      tester,
      trip: trip(),
      served: <String, RouteDetailDto>{'gtmc-j2': routes['gtmc-j2']!},
    );
    expect(find.text("1 tracé n'a pas pu être chargé."), findsOneWidget);
  });

  testWidgets('encastrée, un toucher que rien ne prend ouvre le plein écran '
      '(MOB-227)', (WidgetTester tester) async {
    await pump(tester, trip: trip(), windMode: false);
    map(tester).onUnclaimedTap!();
    await tester.pumpAndSettle();
    expect(map(tester).interactive, isTrue);
    expect(map(tester).onUnclaimedTap, isNull);
  });

  testWidgets('plein écran : les étapes à cocher, sans leurs bornes ni leur '
      'tracé une fois masquées (MOB-224)', (WidgetTester tester) async {
    await pump(tester, trip: trip(), windMode: false);
    await openLegend(tester);

    // J3 n'a pas de parcours : pas de tracé à masquer.
    expect(find.byType(Checkbox), findsNWidgets(2));
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);
    await tester.tap(find.byKey(keys.routeDetail.traceListItem('s1')));
    await tester.pumpAndSettle();
    expect(map(tester).tracks.map((PdlMapTrack t) => t.id), <String>['s2']);
    expect(
      map(tester).kmMarkers.where((PdlKmMarker m) => m.lat < 45.5),
      isEmpty,
    );
  });

  testWidgets('plein écran, Météo : les pastilles et les parts sans les étapes '
      'masquées', (WidgetTester tester) async {
    await pump(tester, trip: trip(), windMode: true);
    await openLegend(tester);
    await tester.tap(find.byKey(keys.routeDetail.traceListItem('s1')));
    await tester.pumpAndSettle();

    expect(map(tester).markers.map((PdlMapMarker m) => m.id), <String>[
      'stage.s2/weather.checkpoint.0',
      'stage.s2/weather.checkpoint.1',
    ]);
    expect(find.textContaining(RegExp(r'^Dos 10')), findsOneWidget);
  });

  testWidgets('plein écran : le tiroir déroule tout le voyage, chaque étape '
      'avec son vent, et pointe la carte', (WidgetTester tester) async {
    await pump(tester, trip: trip(), dto: weather(windy: true), windMode: true);
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.drawerProfile), findsNothing);
    await tester.tap(find.byKey(keys.routeDetail.profileDrawerHandle));
    await tester.pumpAndSettle();

    final PdlElevationProfile profile = tester.widget<PdlElevationProfile>(
      find.byKey(keys.routeDetail.drawerProfile),
    );
    // Un voyage plat, sauf le saut entre les deux traces de J2, sans pente.
    expect(profile.barColors!.first, MapPalette.light.slopeColor(0));
    expect(profile.barColors!.last, MapPalette.light.slopeColor(0));
    Color band(double km) {
      final ElevationBar bar = profile.samples!.barAt(km * 1000)!;
      return profile.bandColors![profile.samples!.bars.indexOf(bar)];
    }

    // J1, 30 km : face puis dos. J2 commence à 30 km, de dos.
    expect(band(5), MapPalette.light.wind(RelativeWind.head));
    expect(band(25), MapPalette.light.wind(RelativeWind.tail));
    expect(band(35), MapPalette.light.wind(RelativeWind.tail));

    // 35 km : 5 km après le départ de J2, à 46° de latitude.
    profile.cursorDistance!.value = 35000;
    expect(map(tester).controller!.cursor!.lat, closeTo(46 + 5 * 0.009, 1e-3));
    profile.cursorDistance!.value = null;
    expect(map(tester).controller!.cursor, isNull);
  });

  testWidgets('deux étapes sur le même parcours : à chacune son vent sur le '
      'profil', (WidgetTester tester) async {
    final TripDto twice = fixtureTrip(
      status: 'PUBLISHED',
      endDate: '2099-08-18T07:00:00Z',
      stages: <TripStageDto>[
        fixtureStage(index: 1, route: fixtureStageRoute()),
        fixtureStage(index: 2, route: fixtureStageRoute()),
      ],
    );
    final TripWeatherDto base = weather(windy: true);
    await pump(
      tester,
      trip: twice,
      dto: base.copyWith(
        stages: <TripStageWeatherDto>[
          base.stages.first,
          base.stages.last.copyWith(
            leg: fixtureLeg(groupId: null, status: 'OUT_OF_RANGE'),
          ),
        ],
      ),
      windMode: true,
    );
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.routeDetail.profileDrawerHandle));
    await tester.pumpAndSettle();

    final List<Color?> bands = tester
        .widget<PdlElevationProfile>(find.byKey(keys.routeDetail.drawerProfile))
        .bandColors!;
    expect(bands.first, MapPalette.light.wind(RelativeWind.head));
    expect(bands.last, MapPalette.light.slopeNeutral);
  });

  testWidgets('l\'interrupteur Étapes | Météo est là, sur « Étapes » par '
      'défaut : le trait habituel', (WidgetTester tester) async {
    final (ProviderContainer container, _) = await pump(tester, trip: trip());

    expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.stages);
    expect(
      find.descendant(
        of: find.byKey(keys.trip.mapColorBy),
        matching: find.text('Étapes'),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: find.byKey(keys.trip.mapColorBy),
        matching: find.text('Météo'),
      ),
      findsOneWidget,
    );
    expect(track(tester, 's1').segmentColors, isNull);
    expect(track(tester, 's2').segmentColors, isNull);
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);

    await tester.tap(segment(keys.trip.mapColorBy, TripMapColorBy.wind));
    await tester.pump();
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.wind);
    expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.wind);
    expect(track(tester, 's1').segmentColors, isNotNull);
    // Sous la carte encastrée, la note et le crédit ; la légende est en plein
    // écran (ledger `MOB-224`).
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);
    expect(find.byKey(keys.routeDetail.legendWeatherCredit), findsOneWidget);

    // « Étapes » éteint la Météo : retour sur la pente pour la page d'une
    // étape, qui partage le choix.
    await tester.tap(segment(keys.trip.mapColorBy, TripMapColorBy.stages));
    await tester.pump();
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);
    expect(track(tester, 's1').segmentColors, isNull);
    expect(find.byKey(keys.routeDetail.legendWeatherCredit), findsNothing);
  });

  testWidgets('un Revêtement choisi sur une étape se lit « Étapes » ici, et '
      'reste tant qu\'on ne passe pas par la Météo', (
    WidgetTester tester,
  ) async {
    final (ProviderContainer container, _) = await pump(
      tester,
      trip: trip(),
      colorBy: RouteColorBy.surface,
    );

    expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.stages);
    expect(track(tester, 's1').segmentColors, isNull);
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.surface);
  });

  testWidgets('Difficulté choisie sur une étape se lit « Difficulté » ici : '
      'chaque étape à sa pente équivalente (ledger `WEB-247`)', (
    WidgetTester tester,
  ) async {
    // Le choix est partagé avec le détail d'une étape (ledger `MOB-105`) :
    // la vue d'ensemble l'offre désormais, comme le site.
    await pump(
      tester,
      trip: trip(),
      dto: weather(windy: true),
      colorBy: RouteColorBy.difficulty,
    );

    expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.difficulty);
    final List<Color> j1 = track(tester, 's1').segmentColors!;
    expect(
      j1,
      weatherTrackColors(
        routes['gtmc-j1']!.shown,
        fixtureWindLeg(groupId: null),
        palette: MapPalette.light,
        coloring: WindColoring.difficulty,
      ),
    );
    // Pas les couleurs du vent : celles de la pente équivalente.
    expect(
      j1,
      isNot(
        weatherTrackColors(
          routes['gtmc-j1']!.shown,
          fixtureWindLeg(groupId: null),
          palette: MapPalette.light,
        ),
      ),
    );
    expect(track(tester, 's2').segmentColors, isNotNull);
    // Le trait sous le dégradé : le bleu neutre, jamais une couleur d'étape.
    expect(track(tester, 's1').color, MapPalette.light.slopeNeutral);
    // Les pastilles prennent la place des bornes, comme en Météo.
    expect(map(tester).kmMarkers, isEmpty);
  });

  testWidgets('« Étapes | Météo | Difficulté » : choisir Difficulté, puis '
      'revenir sur « Étapes »', (WidgetTester tester) async {
    final (ProviderContainer container, _) = await pump(
      tester,
      trip: trip(),
      dto: weather(windy: true),
    );
    expect(
      find.descendant(
        of: find.byKey(keys.trip.mapColorBy),
        matching: find.text('Difficulté'),
      ),
      findsOneWidget,
    );

    await tester.tap(segment(keys.trip.mapColorBy, TripMapColorBy.difficulty));
    await tester.pump();
    expect(
      container.read(tripMapColorModeProvider(key)),
      RouteColorBy.difficulty,
    );
    expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.difficulty);
    expect(track(tester, 's1').segmentColors, isNotNull);
    expect(find.byKey(keys.routeDetail.legendWeatherCredit), findsOneWidget);

    await tester.tap(segment(keys.trip.mapColorBy, TripMapColorBy.stages));
    await tester.pump();
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);
    expect(track(tester, 's1').segmentColors, isNull);
  });

  testWidgets('Difficulté : une étape sans prévision reste au bleu neutre, '
      'sans couleur de pente', (WidgetTester tester) async {
    await pump(
      tester,
      trip: trip(),
      dto: weather(windy: true, j2Status: 'OUT_OF_RANGE'),
      colorBy: RouteColorBy.difficulty,
    );

    expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.difficulty);
    expect(track(tester, 's1').segmentColors, isNotNull);
    final PdlMapTrack j2 = track(tester, 's2');
    expect(j2.segmentColors, isNull);
    expect(j2.color, MapPalette.light.slopeNeutral);
  });

  testWidgets('mode « Météo » : chaque étape colorée par son propre vent, '
      'distances chaînées par étape', (WidgetTester tester) async {
    await pump(tester, trip: trip(), dto: weather(windy: true), windMode: true);

    // J1 : 0 → 15 km face, 15 → 30 km dos (le leg du fixture).
    final List<Color> j1 = track(tester, 's1').segmentColors!;
    expect(j1.length, 30);
    expect(
      j1.sublist(0, 15),
      everyElement(MapPalette.light.wind(RelativeWind.head)),
    );
    expect(
      j1.sublist(15),
      everyElement(MapPalette.light.wind(RelativeWind.tail)),
    );

    // J2 : deux traces de 10 intervalles. La seconde repart de 0 et commence
    // loin de la première : chaînée **sans saut**, elle couvre 10 → 20 km,
    // face. Compter le saut l'aurait poussée au-delà des tronçons.
    final List<Color> j2 = track(tester, 's2').segmentColors!;
    expect(j2.length, 20);
    expect(
      j2.sublist(0, 10),
      everyElement(MapPalette.light.wind(RelativeWind.tail)),
    );
    expect(
      j2.sublist(10),
      everyElement(MapPalette.light.wind(RelativeWind.head)),
    );

    // La légende additionne les parts des deux étapes tracées, et le dit.
    expect(find.text('Parts additionnées des 2 étapes'), findsOneWidget);
    expect(find.text('Prévisions : Open-Meteo.com'), findsOneWidget);
    // Encastrée : aucune pastille. Le toucher y choisit l'étape — `MOB-107`
    // ne vaut que pour le groupe, la sortie solo et l'étape.
    expect(map(tester).markers, isEmpty);
    await openLegend(tester);
    expect(find.byKey(keys.routeDetail.traceLegend), findsOneWidget);
    expect(find.textContaining(RegExp(r'^Dos 25')), findsOneWidget);
    expect(find.textContaining(RegExp(r'^Face 25')), findsOneWidget);
  });

  testWidgets('plein écran : les pastilles de toutes les étapes, chacune à '
      'l\'heure de sa zone', (WidgetTester tester) async {
    await pump(tester, trip: trip(), windMode: true);
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final PdlMap full = map(tester);
    expect(full.markers.map((PdlMapMarker m) => m.id), <String>[
      'stage.s1/weather.checkpoint.0',
      'stage.s1/weather.checkpoint.1',
      'stage.s2/weather.checkpoint.0',
      'stage.s2/weather.checkpoint.1',
    ]);
    // J2 à 15 km chaînés : le 5ᵉ sommet de sa **seconde** trace.
    expect(full.markers[3].lat, closeTo(47 + 5 * 0.009, 1e-9));
    // J1 à 15 km : le 15ᵉ sommet de sa trace unique.
    expect(full.markers[1].lat, closeTo(45 + 15 * 0.009, 1e-9));

    // J2 roule à Tokyo : 07:36 UTC se lit 16:36.
    full.onMarkerTapped!('stage.s2/weather.checkpoint.1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsOneWidget);
    expect(find.text('Passage vers 16:36'), findsOneWidget);
  });

  testWidgets('plein écran : le même interrupteur en bas de la carte, sur le '
      'même état, et rien dans la feuille des couches', (
    WidgetTester tester,
  ) async {
    final (ProviderContainer container, _) = await pump(
      tester,
      trip: trip(),
      windMode: true,
    );
    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final Key full = keys.trip.fullscreenMapColorBy;
    expect(find.byKey(full), findsOneWidget);
    expect(shown(tester, full), TripMapColorBy.wind);
    expect(
      tester
          .widget<MapColorModeSwitch<TripMapColorBy>>(find.byKey(full))
          .overMap,
      isTrue,
    );
    // La légende est derrière son bouton (ledger `MOB-223`).
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.traceLegend), findsOneWidget);
    expect(
      tester.widget<PdlMapHero>(find.byType(PdlMapHero).last).switches,
      isEmpty,
    );
    expect(
      find.byKey(const ValueKey<String>('pdlMapHeroSwitch_wind')),
      findsNothing,
    );

    // « Étapes », en plein écran : plus de vent, plus de pastilles.
    await tester.tap(segment(full, TripMapColorBy.stages));
    await tester.pumpAndSettle();
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);
    expect(map(tester).markers, isEmpty);
    expect(track(tester, 's1').segmentColors, isNull);
  });

  testWidgets('une étape sans prévision prend le bleu neutre, et la légende '
      'dit la seule étape comptée', (WidgetTester tester) async {
    await pump(
      tester,
      trip: trip(),
      dto: weather(j2Status: 'OUT_OF_RANGE'),
      windMode: true,
    );

    expect(track(tester, 's1').segmentColors, isNotNull);
    expect(track(tester, 's2').segmentColors, isNull);
    // Sa couleur d'étape se lirait comme un vent (ledger `MOB-105`).
    expect(track(tester, 's2').color, MapPalette.light.slopeNeutral);
    // Aucune étape n'est sélectionnée : le vent garde pourtant l'opacité et
    // la largeur d'un tracé sélectionné, l'étape sans prévision non.
    expect(
      find.text('Parts de la seule étape avec prévision : J1'),
      findsOneWidget,
    );
    await openLegend(tester);
    expect(find.textContaining(RegExp(r'^Dos 15')), findsOneWidget);
  });

  testWidgets('aucune étape colorée encore dessinée : pas de légende vide', (
    WidgetTester tester,
  ) async {
    // Seule J1 a une prévision, et sa géométrie n'est pas servie : J2 est
    // tracée, sans couleur ni part.
    await pump(
      tester,
      trip: trip(),
      dto: weather(j2Status: 'OUT_OF_RANGE'),
      windMode: true,
      served: <String, RouteDetailDto>{'gtmc-j2': routes['gtmc-j2']!},
    );

    expect(map(tester).tracks.map((PdlMapTrack t) => t.id), <String>['s2']);
    expect(find.byKey(keys.trip.mapColorBy), findsOneWidget);
    expect(find.byKey(keys.routeDetail.traceLegend), findsNothing);
  });

  group('une étape sans parcours au milieu (MOB-267)', () {
    TripDto gap() => fixtureTrip(
      stages: <TripStageDto>[
        fixtureStage(index: 1, route: fixtureStageRoute()),
        fixtureStage(index: 2),
        fixtureStage(index: 3, route: fixtureStageRoute(slug: 'gtmc-j2')),
      ],
    );
    final Color first = MapPalette.light.multiTrackStroke(0).color;
    final Color second = MapPalette.light.multiTrackStroke(1).color;

    testWidgets('tracés et légende comptent les seuls parcours ; une étape '
        'décochée ne décale rien', (WidgetTester tester) async {
      await pump(tester, trip: gap(), windMode: false);
      expect(track(tester, 's1').color, first);
      expect(track(tester, 's3').color, second);

      await openLegend(tester);
      final List<Color> legend = tester
          .widgetList<PdlColorTrack>(
            find.descendant(
              of: find.byKey(keys.routeDetail.traceListItem('s3')),
              matching: find.byType(PdlColorTrack),
            ),
          )
          .map((PdlColorTrack t) => t.color)
          .toList();
      expect(legend, <Color>[second]);
      await tester.tap(find.byKey(keys.routeDetail.traceListItem('s1')));
      await tester.pumpAndSettle();
      expect(map(tester).tracks.single.color, second);
    });

    testWidgets('une géométrie non chargée ne décale rien', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        trip: gap(),
        windMode: false,
        served: <String, RouteDetailDto>{'gtmc-j2': routes['gtmc-j2']!},
      );
      expect(map(tester).tracks.single.color, second);
    });

    for (final bool wind in <bool>[false, true]) {
      testWidgets('la pastille : le nom sans trait pour l\'étape sans parcours '
          '(météo : $wind)', (WidgetTester tester) async {
        await pump(tester, trip: gap(), windMode: wind, selected: 's2');
        final PdlMapPill pill = tester.widget<PdlMapPill>(
          find.byType(PdlMapPill),
        );
        expect(pill.label, 'J2');
        expect(pill.leading, isNull);
      });
    }

    testWidgets('la pastille d\'une étape avec parcours porte la couleur de '
        'son tracé', (WidgetTester tester) async {
      await pump(tester, trip: gap(), windMode: false, selected: 's3');
      final PdlMapPill pill = tester.widget<PdlMapPill>(
        find.byType(PdlMapPill),
      );
      expect((pill.leading! as PdlColorTrack).color, second);
    });
  });

  testWidgets('les bornes de chaque étape (MOB-122)', (
    WidgetTester tester,
  ) async {
    await pump(tester, trip: trip(), windMode: false);
    // Chaque étape compte depuis son propre départ, à 45° et à 46° de latitude.
    final List<PdlKmMarker> markers = map(tester).kmMarkers;
    expect(markers.where((PdlKmMarker m) => m.lat < 45.5), isNotEmpty);
    expect(markers.where((PdlKmMarker m) => m.lat >= 46), isNotEmpty);
    expect(markers.where((PdlKmMarker m) => m.label == '5').length, 2);
  });

  testWidgets('en mode « Météo », pas de bornes (MOB-122)', (
    WidgetTester tester,
  ) async {
    await pump(tester, trip: trip(), windMode: true);
    expect(map(tester).kmMarkers, isEmpty);
  });

  testWidgets('aucune étape avec prévision : ni interrupteur ni couleur', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      trip: trip(),
      dto: TripWeatherDto(
        status: 'NOT_YET_AVAILABLE',
        attribution: openMeteo,
        stages: <TripStageWeatherDto>[
          TripStageWeatherDto(
            departure: DepartureWeatherDto(status: 'OK'),
            stageId: 's1',
            leg: fixtureLeg(groupId: null, status: 'NOT_YET_AVAILABLE'),
          ),
        ],
      ),
      windMode: true,
    );

    expect(find.byKey(keys.trip.mapColorBy), findsNothing);
    expect(track(tester, 's1').segmentColors, isNull);
  });

  for (final (String label, TripDto t) in <(String, TripDto)>[
    ('annulé', trip(status: 'CANCELLED')),
    ('terminé', trip(endDate: '2020-08-18T07:00:00Z')),
  ]) {
    testWidgets('voyage $label : pas de mode, sans même demander la météo', (
      WidgetTester tester,
    ) async {
      final (_, List<int> calls) = await pump(tester, trip: t, windMode: true);

      expect(find.byKey(keys.trip.mapColorBy), findsNothing);
      expect(track(tester, 's1').segmentColors, isNull);
      expect(calls.single, 0);
    });
  }

  // ── Pente et Revêtement sur « Tous » (ledger `MOB-261`) ─────────────────

  group('Pente et Revêtement ouvrent l\'étape du calque', () {
    final List<(TripStageDto, RouteColorBy)> opened =
        <(TripStageDto, RouteColorBy)>[];
    setUp(opened.clear);
    void open(TripStageDto stage, RouteColorBy mode) =>
        opened.add((stage, mode));

    List<TripMapColorBy> offered(
      WidgetTester tester,
      Key switchKey,
    ) => <TripMapColorBy>[
      for (final MapColorModeOption<TripMapColorBy> o
          in tester
              .widget<MapColorModeSwitch<TripMapColorBy>>(find.byKey(switchKey))
              .options)
        o.value,
    ];

    TripWeatherDto notYet() => TripWeatherDto(
      status: 'NOT_YET_AVAILABLE',
      attribution: openMeteo,
      stages: <TripStageWeatherDto>[
        TripStageWeatherDto(
          departure: DepartureWeatherDto(status: 'OK'),
          stageId: 's1',
          leg: fixtureLeg(groupId: null, status: 'NOT_YET_AVAILABLE'),
        ),
      ],
    );

    testWidgets('sans prévision : « Étapes | Pente » ; Pente écrit son mode '
        'et ouvre la première étape tracée, sans se montrer choisie', (
      WidgetTester tester,
    ) async {
      final (ProviderContainer container, _) = await pump(
        tester,
        trip: trip(),
        dto: notYet(),
        colorBy: RouteColorBy.surface,
        onOpenLayer: open,
      );

      expect(offered(tester, keys.trip.mapColorBy), <TripMapColorBy>[
        TripMapColorBy.stages,
        TripMapColorBy.grade,
      ]);
      expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.stages);
      // La page garde le mode en vie (`listenTripMapWindMode`) ; sans
      // prévision, la carte de « Tous » ne le lit pas.
      container.listen(
        tripMapColorModeProvider(key),
        (RouteColorBy? _, RouteColorBy _) {},
      );

      await tester.tap(segment(keys.trip.mapColorBy, TripMapColorBy.grade));
      await tester.pump();
      expect(opened.single.$1.id, 's1');
      expect(opened.single.$2, RouteColorBy.grade);
      expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);
      expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.stages);
      // Rien ne change sur « Tous » : chaque étape garde sa couleur.
      expect(track(tester, 's1').segmentColors, isNull);
    });

    testWidgets('Revêtement quand la géométrie de l\'étape du calque en a un, '
        'puis Météo et Difficulté avec une prévision', (
      WidgetTester tester,
    ) async {
      final RouteDetailDto j1 = routes['gtmc-j1']!;
      final (ProviderContainer container, _) = await pump(
        tester,
        trip: trip(),
        onOpenLayer: open,
        served: <String, RouteDetailDto>{
          ...routes,
          'gtmc-j1': j1.copyWith(
            tracks: <TrackDto>[
              j1.tracks.single.copyWith(
                surfaceState: 'READY',
                surfaces: const <SurfaceSpanDto>[
                  SurfaceSpanDto(
                    from: 0,
                    to: 30000,
                    surface: TrackSurface.gravel,
                  ),
                ],
              ),
            ],
          ),
        },
      );

      expect(offered(tester, keys.trip.mapColorBy), <TripMapColorBy>[
        TripMapColorBy.stages,
        TripMapColorBy.grade,
        TripMapColorBy.surface,
        TripMapColorBy.wind,
        TripMapColorBy.difficulty,
      ]);
      await tester.tap(segment(keys.trip.mapColorBy, TripMapColorBy.surface));
      await tester.pump();
      expect(opened.single.$1.id, 's1');
      expect(opened.single.$2, RouteColorBy.surface);
      expect(
        container.read(tripMapColorModeProvider(key)),
        RouteColorBy.surface,
      );
      // Météo colore toujours « Tous », sans rien ouvrir.
      await tester.tap(segment(keys.trip.mapColorBy, TripMapColorBy.wind));
      await tester.pump();
      expect(opened, hasLength(1));
      expect(shown(tester, keys.trip.mapColorBy), TripMapColorBy.wind);
    });

    testWidgets('voyage terminé : « Étapes | Pente », sans demander la météo', (
      WidgetTester tester,
    ) async {
      final (_, List<int> calls) = await pump(
        tester,
        trip: trip(endDate: '2020-08-18T07:00:00Z'),
        onOpenLayer: open,
      );
      expect(offered(tester, keys.trip.mapColorBy), <TripMapColorBy>[
        TripMapColorBy.stages,
        TripMapColorBy.grade,
      ]);
      expect(calls.single, 0);
    });

    testWidgets('en plein écran, figé au push : ni Pente ni Revêtement', (
      WidgetTester tester,
    ) async {
      await pump(tester, trip: trip(), onOpenLayer: open);
      await tester.tap(find.byIcon(PdlIcons.fullscreen));
      await tester.pumpAndSettle();
      expect(offered(tester, keys.trip.fullscreenMapColorBy), <TripMapColorBy>[
        TripMapColorBy.stages,
        TripMapColorBy.wind,
        TripMapColorBy.difficulty,
      ]);
    });

    testWidgets(
      'sans [onOpenLayer] : ni Pente ni interrupteur sans prévision',
      (WidgetTester tester) async {
        await pump(tester, trip: trip(), dto: notYet());
        expect(find.byKey(keys.trip.mapColorBy), findsNothing);
      },
    );
  });

  test('tripMapWindLegs : seulement les étapes qui montrent le vent', () {
    final Map<String, WeatherLegDto> legs = tripMapWindLegs(
      trip(),
      weather(j2Status: 'STALE'),
    );
    expect(legs.keys, <String>['s1', 's2']);
    expect(
      tripMapWindLegs(trip(), weather(j2Status: 'UNAVAILABLE')).keys,
      <String>['s1'],
    );
    expect(tripMapWindLegs(trip(), null), isEmpty);
  });
}
