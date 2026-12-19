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
import 'package:pedalons/features/rides/presentation/widgets/weather_map_layer.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';
import 'package:pedalons/features/routes/domain/shown_route.dart';
import 'package:pedalons/features/routes/domain/track_key.dart';
import 'package:pedalons/features/routes/domain/track_slope_colors.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_color_mode_switch.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_cursor_controller.dart';
import 'package:pedalons/features/routes/providers/route_climb_layer_provider.dart';
import 'package:pedalons/features/trips/domain/trip_weather_map.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_route_section.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_stage_selection_provider.dart';
import 'package:pedalons/features/trips/providers/trip_tracks_provider.dart';
import 'package:pedalons/features/trips/providers/trip_weather_provider.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import '../routes/route_fixtures.dart';
import 'trip_fixtures.dart';

/// `MOB-261`, lot 3 — la carte d'un voyage sait montrer **une étape** :
/// [TripMap.focusStage], et la section « Parcours » qui l'entoure
/// ([TripRouteSection]). La page ne s'en sert pas encore (lot 4).
///
/// Ce qui se vérifie : la pente par défaut, le revêtement et ses tirets,
/// Météo et Difficulté sur le seul leg de l'étape ; les autres étapes absentes
/// puis neutres une fois cochées ; les bornes, les points, les montées, le
/// réticule ; l'étape sans parcours ; la 13e étape chargée à la demande ; le
/// cadrage (§7, point 3) ; le plein écran (cases, tiroir) ; et la même carte
/// d'une vue à l'autre.
class _Routes implements RouteRepository {
  _Routes(this.routes);

  final Map<String, RouteDetailDto> routes;

  /// Un élément par appel `getRoutesBulk`, avec les slugs demandés.
  final List<List<String>> calls = <List<String>>[];

  @override
  Future<RoutesBulkResponse> getRoutesBulk(
    String teamSlug,
    List<String> slugs, {
    bool geometry = true,
  }) async {
    calls.add(slugs);
    return RoutesBulkResponse(
      routes: <RouteDetailDto>[
        for (final String s in slugs)
          if (routes[s] != null) routes[s]!,
      ],
      extent: _extent,
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// L'emprise que le lot sert : bien plus large que chaque étape.
const BoundsDto _extent = BoundsDto(
  minLon: 0,
  minLat: 40,
  maxLon: 10,
  maxLat: 50,
);

const PdlMapBox _extentBox = PdlMapBox(
  minLon: 0,
  minLat: 40,
  maxLon: 10,
  maxLat: 50,
);

/// Un tracé plein nord depuis ([lon], [lat0]), un sommet par kilomètre, qui
/// monte de 10 m par kilomètre.
TrackDto _track(double lon, double lat0, int km) => TrackDto(
  line: GeoJsonLineString(
    type: GeoJsonLineStringTypeType.lineString,
    coordinates: <List<double>>[
      for (int i = 0; i <= km; i++)
        <double>[lon, lat0 + i * 0.009, 300.0 + i * 10, i * 1000.0],
    ],
  ),
  climbs: const <ClimbDto>[],
);

/// J1 : revêtement connu, une montée et un point de parcours.
final RouteDetailDto _r1 =
    fixtureRouteDetail(
      slug: 'gtmc-j1',
      name: 'GTMC J1',
      tracks: <TrackDto>[
        _track(5, 45, 10).copyWith(
          surfaceState: 'READY',
          surfaces: const <SurfaceSpanDto>[
            SurfaceSpanDto(from: 0, to: 4000, surface: TrackSurface.paved),
            SurfaceSpanDto(from: 4000, to: 10000, surface: TrackSurface.gravel),
          ],
          climbs: const <ClimbDto>[
            ClimbDto(
              startDistance: 2000,
              endDistance: 6000,
              elevationGain: 40,
              averageGradient: 1,
              maxGradient: 2,
              parts: <ClimbPartDto>[],
              name: 'Côte de test',
            ),
          ],
        ),
      ],
    ).copyWith(
      waypoints: <WaypointDto>[
        fixtureWaypoint(lon: 5, lat: 45.018, distance: 2000),
      ],
    );

/// J2 : un tracé nu, plus au nord-est.
final RouteDetailDto _r2 = fixtureRouteDetail(
  slug: 'gtmc-j2',
  name: 'GTMC J2',
  tracks: <TrackDto>[_track(6, 46, 10)],
);

final Map<String, RouteDetailDto> _routes = <String, RouteDetailDto>{
  'gtmc-j1': _r1,
  'gtmc-j2': _r2,
};

const TripKey _key = TripKey(teamSlug: 'n-peloton', tripSlug: 'gtmc-bromance');

/// J1 et J2 tracées, J3 sans parcours.
final TripDto _trip = fixtureTrip(
  stages: <TripStageDto>[
    fixtureStage(index: 1, route: fixtureStageRoute()),
    fixtureStage(
      index: 2,
      route: fixtureStageRoute(slug: 'gtmc-j2', name: 'GTMC J2'),
    ),
    fixtureStage(index: 3),
  ],
);

TripStageDto _stage(TripDto trip, int index) => trip.orderedStages[index - 1];

final WeatherLegDto _legJ1 = fixtureWindLeg(groupId: null);
final WeatherLegDto _legJ2 = fixtureWindLeg(groupId: null);

final TripWeatherDto _weather = TripWeatherDto(
  status: 'OK',
  attribution: const WeatherAttributionDto(
    name: 'Open-Meteo.com',
    url: 'https://open-meteo.com/',
  ),
  stages: <TripStageWeatherDto>[
    TripStageWeatherDto(
      departure: DepartureWeatherDto(status: 'OK'),
      stageId: 's1',
      leg: _legJ1,
    ),
    TripStageWeatherDto(
      departure: DepartureWeatherDto(status: 'OK'),
      stageId: 's2',
      leg: _legJ2,
    ),
  ],
);

final MapPalette _palette = MapPalette.of(MapTone.light);

void main() {
  setUpAll(loadTestTranslations);
  setUp(() => TripMap.debugSkipNativeMap = true);
  tearDown(() => TripMap.debugSkipNativeMap = false);

  late _Routes repo;
  late ProviderContainer container;
  late List<TripStageDto> tapped;

  /// La section « Parcours » de [trip], sur l'étape que tient [focus].
  Future<void> pump(
    WidgetTester tester, {
    required ValueNotifier<TripStageDto?> focus,
    TripDto? trip,
    Map<String, RouteDetailDto>? served,
    RouteColorBy? colorBy,
    RouteCursorController? cursor,
  }) async {
    final TripDto shown = trip ?? _trip;
    await tester.binding.setSurfaceSize(const Size(400, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    repo = _Routes(served ?? _routes);
    tapped = <TripStageDto>[];
    container = ProviderContainer(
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
        routeRepositoryProvider.overrideWithValue(repo),
        tripDetailProvider.overrideWith((Ref ref, TripKey k) async => shown),
        tripWeatherProvider.overrideWith(
          (Ref ref, TripKey k) async => _weather,
        ),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
        if (colorBy != null)
          tripMapColorModeProvider.overrideWith(
            (Ref ref, TripKey k) => colorBy,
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
                ValueListenableBuilder<TripStageDto?>(
                  valueListenable: focus,
                  builder: (BuildContext context, TripStageDto? stage, _) =>
                      TripRouteSection(
                        tripKey: _key,
                        trip: shown,
                        focusStage: stage,
                        selectedStageId: null,
                        onSelect: (String _) {},
                        onStageTapped: tapped.add,
                        cursor: cursor,
                      ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await settle(tester);
  }

  PdlMap map(WidgetTester tester) =>
      tester.widget<TripMapProbe>(find.byType(TripMapProbe).last).map;

  List<String> ids(WidgetTester tester) =>
      map(tester).tracks.map((PdlMapTrack t) => t.id).toList();

  PdlMapTrack track(WidgetTester tester, String id) =>
      map(tester).tracks.singleWhere((PdlMapTrack t) => t.id == id);

  RouteColorModeSwitch modeSwitch(WidgetTester tester, Key key) =>
      tester.widget<RouteColorModeSwitch>(find.byKey(key));

  group('le tracé de l’étape', () {
    testWidgets('Pente par défaut, seule sur la carte, sans pilule', (
      WidgetTester tester,
    ) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 2)));

      expect(ids(tester), <String>['s2']);
      final PdlMapTrack own = track(tester, 's2');
      expect(
        own.segmentColors,
        gradeSegmentColors(_r2.tracks, palette: _palette),
      );
      expect(own.dashedSegments, isNull);
      expect(map(tester).selectedTrackId, 's2');
      expect(find.byType(PdlMapPill), findsNothing);
      // L'interrupteur de l'étape, sur la pente ; pas celui de « Tous ».
      expect(
        modeSwitch(tester, keys.trip.stageMapColorBy).value,
        RouteColorBy.grade,
      );
      expect(find.byKey(keys.trip.mapColorBy), findsNothing);
    });

    testWidgets('Revêtement : ses couleurs et ses tirets', (
      WidgetTester tester,
    ) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 1)));
      expect(
        modeSwitch(tester, keys.trip.stageMapColorBy).modes,
        <RouteColorBy>[
          RouteColorBy.grade,
          RouteColorBy.surface,
          RouteColorBy.wind,
          RouteColorBy.difficulty,
        ],
      );

      await tester.tap(
        find.descendant(
          of: find.byKey(keys.trip.stageMapColorBy),
          matching: find.byKey(keys.routeDetail.colorByMode('surface')),
        ),
      );
      await tester.pump();

      expect(
        container.read(tripMapColorModeProvider(_key)),
        RouteColorBy.surface,
      );
      final PdlMapTrack own = track(tester, 's1');
      expect(own.segmentColors, surfaceSegmentColors(_r1.tracks, _palette));
      expect(own.dashedSegments, surfaceSegmentDashes(_r1.tracks));
    });

    testWidgets('Météo puis Difficulté : le seul leg de l’étape, ses pastilles '
        'à la place des bornes', (WidgetTester tester) async {
      await pump(
        tester,
        focus: ValueNotifier<TripStageDto?>(_stage(_trip, 2)),
        colorBy: RouteColorBy.wind,
      );

      expect(ids(tester), <String>['s2']);
      expect(
        track(tester, 's2').segmentColors,
        weatherTrackColors(_r2.shown, _legJ2, palette: _palette),
      );
      expect(map(tester).kmMarkers, isEmpty);
      expect(map(tester).markers, isNotEmpty);
      expect(
        map(tester).markers
            .every((PdlMapMarker m) => m.id.startsWith('stage.s2/')),
        isTrue,
      );

      container.read(tripMapColorModeProvider(_key).notifier).state =
          RouteColorBy.difficulty;
      await tester.pump();
      expect(
        track(tester, 's2').segmentColors,
        weatherTrackColors(
          _r2.shown,
          _legJ2,
          palette: _palette,
          coloring: WindColoring.difficulty,
        ),
      );
    });

    testWidgets('les autres étapes, absentes, reviennent en bleu neutre une '
        'fois cochées ; l’étape reste devant', (WidgetTester tester) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 2)));
      expect(ids(tester), <String>['s2']);

      container.read(shownTripStagesProvider(_key).notifier).state = <String>{
        's1',
      };
      await tester.pump();

      expect(ids(tester), <String>['s1', 's2']);
      final PdlMapTrack other = track(tester, 's1');
      expect(other.color, _palette.slopeNeutral);
      expect(other.segmentColors, isNull);
      expect(other.dashed, isFalse);
    });

    testWidgets('toucher un autre tracé ouvre son étape ; le sien, rien', (
      WidgetTester tester,
    ) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 2)));
      container.read(shownTripStagesProvider(_key).notifier).state = <String>{
        's1',
      };
      await tester.pump();

      map(tester).onTrackSelected!('s1');
      expect(tapped.map((TripStageDto s) => s.id), <String>['s1']);
      map(tester).onTrackSelected!('s2');
      expect(tapped, hasLength(1));
    });

    testWidgets('un liseré de montée touché sur la vignette ouvre le plein '
        'écran sans rien choisir (MOB-266)', (WidgetTester tester) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 1)));
      container
              .read(
                routeClimbLayerProvider(
                  const TripRouteKey(
                    teamSlug: 'n-peloton',
                    tripSlug: 'gtmc-bromance',
                    routeSlug: 'gtmc-j1',
                  ),
                ).notifier,
              )
              .state =
          true;
      await tester.pump();
      expect(find.byKey(keys.routeDetail.fullscreenColorBy), findsNothing);

      map(tester).onTrackSelected!('climb-1');
      await tester.pumpAndSettle();
      expect(tapped, isEmpty);
      expect(find.byKey(keys.routeDetail.fullscreenColorBy), findsOneWidget);
    });

    testWidgets('ses bornes et ses points ; le point choisi s’allume', (
      WidgetTester tester,
    ) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 1)));

      expect(map(tester).kmMarkers, isNotEmpty);
      expect(map(tester).waypoints.map((PdlMapWaypoint w) => w.key), <String>[
        'w1',
      ]);
      expect(map(tester).focusedWaypoint, isNull);

      container.read(tripWaypointSelectionProvider(_key)).select('w1');
      await tester.pump();
      expect(map(tester).focusedWaypoint?.key, 'w1');
    });

    testWidgets('ses montées : liserés sous son tracé et pastilles, case '
        'cochée', (WidgetTester tester) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 1)));
      expect(ids(tester), <String>['s1']);

      container
              .read(
                routeClimbLayerProvider(
                  const TripRouteKey(
                    teamSlug: 'n-peloton',
                    tripSlug: 'gtmc-bromance',
                    routeSlug: 'gtmc-j1',
                  ),
                ).notifier,
              )
              .state =
          true;
      await tester.pump();

      expect(ids(tester), <String>['climb-1', 's1']);
      expect(
        map(tester).markers.map((PdlMapMarker m) => m.id),
        contains('climb:1'),
      );
    });

    testWidgets('le réticule de la page se pose sur la carte, et s’efface sur '
        '« Tous »', (WidgetTester tester) async {
      final RouteCursorController cursor = RouteCursorController(
        lines: routeLinesOf(_r2),
      );
      addTearDown(cursor.dispose);
      final ValueNotifier<TripStageDto?> focus = ValueNotifier<TripStageDto?>(
        _stage(_trip, 2),
      );
      await pump(tester, focus: focus, cursor: cursor);
      final PdlMapController controller = map(tester).controller!;
      expect(controller.cursor, isNull);

      cursor.moveTo(5000);
      expect(controller.cursor?.lon, 6);
      expect(controller.cursor?.lat, closeTo(46 + 5 * 0.009, 1e-6));

      focus.value = null;
      await tester.pump();
      expect(map(tester).controller, same(controller));
      expect(controller.cursor, isNull);
    });
  });

  group('la section', () {
    testWidgets('l’étape : son profil, son revêtement, « Détails », ses points '
        'et ses montées repliés ; « Tous » : le profil du voyage', (
      WidgetTester tester,
    ) async {
      final ValueNotifier<TripStageDto?> focus = ValueNotifier<TripStageDto?>(
        _stage(_trip, 1),
      );
      await pump(tester, focus: focus);

      expect(find.byKey(keys.routeDetail.elevationProfile), findsOneWidget);
      expect(find.byKey(keys.routeDetail.surfaceSource), findsOneWidget);
      expect(find.byKey(keys.routeDetail.details), findsOneWidget);
      expect(find.byKey(keys.trip.stageWaypoints), findsOneWidget);
      expect(find.byKey(keys.trip.stageClimbs), findsOneWidget);
      expect(find.byKey(keys.trip.profileSource), findsNothing);
      expect(find.text('Côte de test'), findsNothing);

      focus.value = null;
      await settle(tester);
      expect(find.byKey(keys.trip.profileSource), findsOneWidget);
      expect(find.byKey(keys.routeDetail.elevationProfile), findsNothing);
      expect(find.byKey(keys.routeDetail.details), findsNothing);
      expect(find.byKey(keys.trip.stageMapColorBy), findsNothing);
    });

    testWidgets('une étape sans parcours : toutes les étapes en bleu neutre, '
        'ni interrupteur, ni profil, ni état vide', (
      WidgetTester tester,
    ) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 3)));

      expect(ids(tester), unorderedEquals(<String>['s1', 's2']));
      for (final PdlMapTrack t in map(tester).tracks) {
        expect(t.color, _palette.slopeNeutral);
        expect(t.segmentColors, isNull);
        expect(t.dashed, isFalse);
      }
      expect(map(tester).selectedTrackId, isNull);
      expect(map(tester).fitBox, _extentBox);
      expect(find.byKey(keys.trip.stageMapColorBy), findsNothing);
      expect(find.byKey(keys.trip.mapColorBy), findsNothing);
      expect(find.byKey(keys.routeDetail.elevationProfile), findsNothing);
      expect(find.byKey(keys.trip.profileSource), findsNothing);
      expect(find.byType(PdlEmptyState), findsNothing);
    });

    testWidgets('cadrage (§7, point 3) : une étape sur son tracé, « Tous » et '
        'une étape sans parcours sur l’emprise du voyage — la même carte', (
      WidgetTester tester,
    ) async {
      final ValueNotifier<TripStageDto?> focus = ValueNotifier<TripStageDto?>(
        null,
      );
      await pump(tester, focus: focus);
      expect(map(tester).fitBox, _extentBox);
      final Element element = tester.element(find.byType(TripMapProbe));

      Future<void> show(int? index) async {
        focus.value = index == null ? null : _stage(_trip, index);
        await settle(tester);
        expect(tester.element(find.byType(TripMapProbe)), same(element));
      }

      await show(2);
      expect(
        map(tester).fitBox,
        PdlMapBox.ofTracks(<PdlMapTrack>[track(tester, 's2')]),
      );
      expect(map(tester).fitBox, isNot(_extentBox));

      await show(1);
      expect(
        map(tester).fitBox,
        PdlMapBox.ofTracks(<PdlMapTrack>[track(tester, 's1')]),
      );

      await show(3);
      expect(map(tester).fitBox, _extentBox);

      await show(null);
      expect(map(tester).fitBox, _extentBox);
    });

    testWidgets('la 13e étape : rien avant la demande de la page, puis son '
        'parcours en un appel, sa carte cadrée sur lui et son profil', (
      WidgetTester tester,
    ) async {
      final Map<String, RouteDetailDto> served = <String, RouteDetailDto>{
        for (int i = 1; i <= 14; i++)
          'etape-$i': fixtureRouteDetail(
            slug: 'etape-$i',
            name: 'Étape $i',
            tracks: <TrackDto>[_track(5 + i * 0.1, 45, 3)],
          ),
      };
      final TripDto trip = fixtureTrip(
        stages: <TripStageDto>[
          for (int i = 1; i <= 14; i++)
            fixtureStage(
              index: i,
              stageCount: 14,
              route: fixtureStageRoute(slug: 'etape-$i', name: 'Étape $i'),
            ),
        ],
      );
      await pump(
        tester,
        trip: trip,
        served: served,
        focus: ValueNotifier<TripStageDto?>(_stage(trip, 13)),
      );

      // Hors du lot, et la section ne demande rien d'elle-même.
      expect(repo.calls, hasLength(1));
      expect(repo.calls.single, isNot(contains('etape-13')));
      expect(ids(tester), isEmpty);
      expect(map(tester).fitBox, _extentBox);
      expect(find.byKey(keys.routeDetail.elevationProfile), findsNothing);

      container.read(tripTracksProvider(_key).notifier).ensure('etape-13');
      await settle(tester);

      expect(repo.calls.last, <String>['etape-13']);
      expect(ids(tester), <String>['s13']);
      expect(
        map(tester).fitBox,
        PdlMapBox.ofTracks(<PdlMapTrack>[track(tester, 's13')]),
      );
      expect(find.byKey(keys.routeDetail.elevationProfile), findsOneWidget);
      // « Tous » garde son plafond.
      final TripTracksState state = container.read(tripTracksProvider(_key));
      expect(state.geometries.containsKey('etape-13'), isFalse);
      expect(state.truncated, isTrue);
    });
  });

  group('plein écran', () {
    Future<void> enlarge(WidgetTester tester) async {
      await tester.tap(find.byIcon(PdlIcons.fullscreen));
      await tester.pumpAndSettle();
    }

    testWidgets('le tiroir déroule le profil de l’étape, sous l’interrupteur '
        'de ses calques', (WidgetTester tester) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 1)));
      await enlarge(tester);

      expect(find.byKey(keys.routeDetail.fullscreenColorBy), findsOneWidget);
      expect(find.byKey(keys.routeDetail.drawerProfile), findsNothing);
      await tester.tap(find.byKey(keys.routeDetail.profileDrawerHandle));
      await tester.pumpAndSettle();
      expect(find.byKey(keys.routeDetail.drawerProfile), findsOneWidget);
      // Le plein écran garde l'étape seule, figée au push.
      expect(ids(tester), <String>['s1']);
    });

    testWidgets('la légende : les autres étapes décochées, la case des '
        'montées ; cocher une étape la dessine en bleu neutre', (
      WidgetTester tester,
    ) async {
      await pump(tester, focus: ValueNotifier<TripStageDto?>(_stage(_trip, 1)));
      await enlarge(tester);
      await tester.tap(find.byKey(PdlMapLegend.buttonKey));
      await tester.pumpAndSettle();

      // J2 seule : ni l'étape montrée, ni J3, sans parcours.
      expect(find.byKey(keys.routeDetail.traceListItem('s2')), findsOneWidget);
      expect(find.byKey(keys.routeDetail.traceListItem('s1')), findsNothing);
      expect(find.byKey(keys.routeDetail.traceListItem('s3')), findsNothing);
      expect(find.byKey(keys.routeDetail.climbLayerToggle), findsOneWidget);
      expect(
        tester
            .widget<Checkbox>(
              find.descendant(
                of: find.byKey(keys.routeDetail.traceListItem('s2')),
                matching: find.byType(Checkbox),
              ),
            )
            .value,
        isFalse,
      );

      await tester.tap(find.byKey(keys.routeDetail.traceListItem('s2')));
      await tester.pumpAndSettle();
      expect(container.read(shownTripStagesProvider(_key)), <String>{'s2'});
      expect(ids(tester), <String>['s2', 's1']);
      expect(track(tester, 's2').color, _palette.slopeNeutral);
    });
  });
}

/// Laisse le lot de géométries et la météo arriver.
Future<void> settle(WidgetTester tester) async {
  for (int i = 0; i < 4; i++) {
    await tester.pump(const Duration(milliseconds: 10));
  }
}
