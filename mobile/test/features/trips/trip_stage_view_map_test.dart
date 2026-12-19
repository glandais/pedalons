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
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_color_mode_switch.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/domain/trip_weather_map.dart';
import 'package:pedalons/features/trips/presentation/pages/trip_detail_page.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_weather_provider.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import 'trip_fixtures.dart';

/// La carte de la vue d'une étape, sur la page de son voyage
/// (`TripDetailPage(stageSlug: …)`, ledger `MOB-261`), en mode « Météo »
/// (ledger `MOB-94`) : la carte du voyage sur l'étape (`TripMap.focusStage`),
/// comme la vue d'un groupe — l'interrupteur Pente | Revêtement | Météo sous
/// la carte (ledger `MOB-105`), sur la pente par défaut, tracé coloré,
/// légende et crédit ; pastilles encastrées qui ouvrent le plein écran, leur
/// feuille en plein écran, à l'heure de la zone de l'étape ; retombée quand
/// la prévision disparaît. Les cas de l'ancienne page d'étape
/// (`stage_map_weather_test.dart`), portés tels quels.
class _Trips implements TripRepository {
  _Trips(this.trip, this.weather);

  final TripDto trip;
  TripWeatherDto weather;
  int weatherReads = 0;

  @override
  Future<TripDto> getTrip(String teamSlug, String tripSlug) async => trip;

  @override
  Future<TripWeatherDto> getTripWeather(String t, String s) async {
    weatherReads++;
    return weather;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Teams implements TeamRepository {
  @override
  Future<List<TeamDetailDto>> getMyTeams() async => <TeamDetailDto>[];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Comments implements CommentRepository {
  @override
  Future<CommentListResponse> list(
    CommentTarget target, {
    int page = 0,
    int size = 20,
    String? parentId,
    SortDirection? sort,
  }) async => CommentListResponse(
    items: const <CommentDto>[],
    total: 0,
    itemTotal: 0,
    page: page,
    size: size,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le lot des tracés du voyage : la géométrie de l'étape vient de lui, sans
/// appel par parcours.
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
    extent: const BoundsDto(minLon: 0, minLat: 40, maxLon: 10, maxLat: 50),
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);
  setUp(() => TripMap.debugSkipNativeMap = true);
  tearDown(() => TripMap.debugSkipNativeMap = false);

  late SharedPreferences prefs;
  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });

  // J1 à Tokyo, sur un parcours de 30 km plein nord, un sommet par km.
  TripDto trip({String status = 'PUBLISHED', String? endDate}) => fixtureTrip(
    status: status,
    endDate: endDate ?? '2099-08-18T07:00:00Z',
    stages: <TripStageDto>[
      fixtureStage(
        index: 1,
        timezone: 'Asia/Tokyo',
        route: fixtureStageRoute(),
      ),
      fixtureStage(
        index: 2,
        route: fixtureStageRoute(slug: 'gtmc-j2', name: 'GTMC J2'),
      ),
    ],
  );

  final RouteDetailDto route = RouteDetailDto(
    permissions: kNoPermissions,
    elevationState: 'HD',
    tags: const [],
    id: 'route-gtmc-j1',
    slug: 'gtmc-j1',
    team: kFixtureTeam,
    name: 'GTMC J1',
    media: kEmptyMedia,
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

  TripWeatherDto weather({String status = 'OK', bool windy = false}) =>
      TripWeatherDto(
        status: 'OK',
        attribution: const WeatherAttributionDto(
          name: 'Open-Meteo.com',
          url: 'https://open-meteo.com/',
        ),
        stages: <TripStageWeatherDto>[
          TripStageWeatherDto(
            departure: DepartureWeatherDto(status: 'OK'),
            stageId: 's1',
            leg: windy
                ? fixtureWindLeg(groupId: null, status: status)
                : fixtureLeg(groupId: null, status: status),
          ),
        ],
      );

  Future<(_Trips, ProviderContainer)> pump(
    WidgetTester tester, {
    TripDto? t,
    TripWeatherDto? dto,
  }) async {
    tester.view.physicalSize = const Size(402 * 3, 3000 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final TripDto theTrip = t ?? trip();
    final _Trips trips = _Trips(theTrip, dto ?? weather());
    final ProviderContainer container = ProviderContainer(
      retry: (int _, Object _) => null,
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
        tripRepositoryProvider.overrideWithValue(trips),
        teamRepositoryProvider.overrideWithValue(_Teams()),
        commentRepositoryProvider.overrideWithValue(_Comments()),
        routeRepositoryProvider.overrideWithValue(
          _Routes(<String, RouteDetailDto>{'gtmc-j1': route}),
        ),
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
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: TripDetailPage(
            teamSlug: theTrip.team.slug,
            tripSlug: theTrip.slug,
            stageSlug: 'j1',
            now: DateTime.utc(2026, 1, 1),
          ),
        ),
      ),
    );
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    return (trips, container);
  }

  const TripKey key = TripKey(teamSlug: 'n-peloton', tripSlug: 'gtmc-bromance');

  /// Le segment « Météo » de l'interrupteur unique.
  Finder windSegment() => find.byKey(keys.routeDetail.colorByMode('wind'));

  PdlMap map(WidgetTester tester) =>
      tester.widget<TripMapProbe>(find.byType(TripMapProbe).last).map;

  testWidgets('une prévision : l\'interrupteur, sur la pente par défaut ; en '
      'Météo, le tracé coloré, l\'échelle du vent et les pastilles', (
    WidgetTester tester,
  ) async {
    final (_, ProviderContainer container) = await pump(
      tester,
      dto: weather(windy: true),
    );

    final Finder toggle = find.byKey(keys.trip.stageMapColorBy);
    expect(toggle, findsOneWidget);
    expect(tester.widget<RouteColorModeSwitch>(toggle).modes, <RouteColorBy>[
      RouteColorBy.grade,
      RouteColorBy.wind,
      RouteColorBy.difficulty,
    ]);
    expect(
      tester.widget<RouteColorModeSwitch>(toggle).value,
      RouteColorBy.grade,
    );
    final Finder chip = windSegment();
    expect(map(tester).kmMarkers, isNotEmpty);
    final List<Color>? slope = map(tester).tracks.single.segmentColors;

    // Un parcours plat : tout à la teinte de 0 %.
    expect(slope, everyElement(MapPalette.light.slopeColor(0)));

    await tester.tap(chip);
    await tester.pump();
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.wind);

    final List<Color> colors = map(tester).tracks.single.segmentColors!;
    expect(colors, isNot(slope));
    expect(
      colors.sublist(0, 15),
      everyElement(MapPalette.light.wind(RelativeWind.head)),
    );
    expect(
      colors.sublist(15),
      everyElement(MapPalette.light.wind(RelativeWind.tail)),
    );
    // Les bornes km s'effacent en mode « Météo ».
    expect(map(tester).kmMarkers, isEmpty);
    // La vignette n'a pas de légende ; l'échelle du vent est au-dessus du
    // profil (ledger `MOB-223`).
    expect(
      find.descendant(
        of: find.byKey(keys.routeDetail.traceScale),
        matching: find.text('Vent'),
      ),
      findsOneWidget,
    );
    // Les pastilles, encastrée aussi (ledger `MOB-107`) : un toucher y ouvre
    // le plein écran, jamais leur feuille.
    final PdlMap embedded = map(tester);
    // Les quatre points du leg à vent franc : départ, deux autour de 15 km,
    // arrivée — préfixés par l'étape, sur la carte du voyage.
    expect(embedded.markers.map((PdlMapMarker m) => m.id), <String>[
      'stage.s1/weather.checkpoint.0',
      'stage.s1/weather.checkpoint.1',
      'stage.s1/weather.checkpoint.2',
      'stage.s1/weather.checkpoint.3',
    ]);
    embedded.onMarkerTapped!('stage.s1/weather.checkpoint.1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsNothing);
    expect(find.byType(PdlSheet), findsNothing);
    expect(find.byIcon(PdlIcons.close), findsOneWidget);
    expect(map(tester).kmMarkers, isEmpty);
  });

  testWidgets('plein écran : les pastilles, à l\'heure de la zone de l\'étape, '
      'sans bascule dans la feuille', (WidgetTester tester) async {
    final (_, ProviderContainer container) = await pump(tester);
    container.read(tripMapColorModeProvider(key).notifier).state =
        RouteColorBy.wind;
    await tester.pump();

    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final PdlMap full = map(tester);
    expect(full.markers.map((PdlMapMarker m) => m.id), <String>[
      'stage.s1/weather.checkpoint.0',
      'stage.s1/weather.checkpoint.1',
    ]);
    expect(full.markers[1].lat, closeTo(45 + 15 * 0.009, 1e-9));

    // L'étape roule à Tokyo : 20:05 UTC se lit 05:05.
    full.onMarkerTapped!('stage.s1/weather.checkpoint.1');
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideGroup.weatherMapSheet), findsOneWidget);
    expect(find.text('Passage vers 05:05'), findsOneWidget);
    Navigator.of(tester.element(find.byKey(keys.rideGroup.weatherMapSheet)))
        .pop();
    await tester.pumpAndSettle();

    // Le mode se choisit par l'interrupteur posé sur la carte (ledger
    // `MOB-105`), pas dans la feuille des couches.
    expect(
      find.byKey(const ValueKey<String>('pdlMapHeroSwitch_wind')),
      findsNothing,
    );
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.wind);
  });

  testWidgets('plein écran : le même interrupteur, sur le même état, aller et '
      'retour', (WidgetTester tester) async {
    final (_, ProviderContainer container) = await pump(
      tester,
      dto: weather(windy: true),
    );
    container.read(tripMapColorModeProvider(key).notifier).state =
        RouteColorBy.wind;
    await tester.pump();

    await tester.tap(find.byIcon(PdlIcons.fullscreen));
    await tester.pumpAndSettle();

    final Finder full = find.byKey(keys.routeDetail.fullscreenColorBy);
    expect(full, findsOneWidget);
    expect(tester.widget<RouteColorModeSwitch>(full).modes, <RouteColorBy>[
      RouteColorBy.grade,
      RouteColorBy.wind,
      RouteColorBy.difficulty,
    ]);
    expect(tester.widget<RouteColorModeSwitch>(full).value, RouteColorBy.wind);

    // La légende, derrière son bouton, avec le crédit des prévisions.
    await tester.tap(find.byKey(PdlMapLegend.buttonKey));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.legendWeatherCredit), findsOneWidget);

    // Pente, choisie en plein écran : la carte du plein écran suit tout de
    // suite — plus de vent, plus de pastilles, et la légende dit
    // la pente.
    await tester.tap(
      find.descendant(
        of: full,
        matching: find.byKey(keys.routeDetail.colorByMode('grade')),
      ),
    );
    await tester.pumpAndSettle();
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);
    expect(tester.widget<RouteColorModeSwitch>(full).value, RouteColorBy.grade);
    expect(map(tester).markers, isEmpty);
    expect(
      map(tester).tracks.single.segmentColors,
      everyElement(MapPalette.light.slopeColor(0)),
    );

    expect(find.byKey(keys.routeDetail.legendWeatherCredit), findsNothing);
    expect(find.text('≥ 18 %'), findsOneWidget);

    // Retour : la carte encastrée et son interrupteur ont suivi.
    await tester.tap(find.byIcon(PdlIcons.close));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeDetail.fullscreenColorBy), findsNothing);
    expect(
      tester
          .widget<RouteColorModeSwitch>(find.byKey(keys.trip.stageMapColorBy))
          .value,
      RouteColorBy.grade,
    );
    expect(
      map(tester).tracks.single.segmentColors,
      everyElement(MapPalette.light.slopeColor(0)),
    );
  });

  testWidgets('une prévision perdue au refetch ramène le mode sur la pente', (
    WidgetTester tester,
  ) async {
    final (_Trips trips, ProviderContainer container) = await pump(tester);
    container.read(tripMapColorModeProvider(key).notifier).state =
        RouteColorBy.wind;
    await tester.pump();

    trips.weather = weather(status: 'UNAVAILABLE');
    container.invalidate(tripWeatherProvider(key));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);
    expect(windSegment(), findsNothing);
    expect(map(tester).tracks.single.segmentColors, isNot(isEmpty));
  });

  testWidgets('Difficulté : choisie sur l\'étape, l\'échelle au-dessus du '
      'profil (ledger `WEB-247`)', (WidgetTester tester) async {
    final (_, ProviderContainer container) = await pump(
      tester,
      dto: weather(windy: true),
    );

    final Finder segment = find.byKey(
      keys.routeDetail.colorByMode('difficulty'),
    );
    expect(
      find.descendant(of: segment, matching: find.text('Difficulté')),
      findsOneWidget,
    );
    await tester.ensureVisible(segment);
    await tester.tap(segment);
    await tester.pump();

    expect(
      container.read(tripMapColorModeProvider(key)),
      RouteColorBy.difficulty,
    );
    expect(
      find.descendant(
        of: find.byKey(keys.routeDetail.traceScale),
        matching: find.text('Difficulté'),
      ),
      findsOneWidget,
    );
    // Le vent est plein nord, de face puis dans le dos : deux couleurs.
    final List<Color> colors = map(tester).tracks.single.segmentColors!;
    expect(colors.toSet().length, greaterThan(1));
    expect(colors, isNot(everyElement(MapPalette.light.slopeNeutral)));
    // La carte d'ensemble du voyage ne propose pas Difficulté : elle lit
    // « Étapes ».
    expect(
      container.read(tripMapColorModeProvider(key)),
      isNot(RouteColorBy.wind),
    );
  });

  testWidgets('une prévision perdue au refetch ramène aussi Difficulté sur '
      'la pente', (WidgetTester tester) async {
    final (_Trips trips, ProviderContainer container) = await pump(tester);
    container.read(tripMapColorModeProvider(key).notifier).state =
        RouteColorBy.difficulty;
    await tester.pump();

    trips.weather = weather(status: 'UNAVAILABLE');
    container.invalidate(tripWeatherProvider(key));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);
  });

  testWidgets('une prévision perdue au refetch laisse un Revêtement choisi', (
    WidgetTester tester,
  ) async {
    final (_Trips trips, ProviderContainer container) = await pump(tester);
    container.read(tripMapColorModeProvider(key).notifier).state =
        RouteColorBy.surface;
    await tester.pump();

    trips.weather = weather(status: 'UNAVAILABLE');
    container.invalidate(tripWeatherProvider(key));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.surface);
  });

  testWidgets('éteindre « Météo » ne ramène sur la pente que depuis Météo', (
    WidgetTester tester,
  ) async {
    final ProviderContainer container = ProviderContainer();
    addTearDown(container.dispose);
    late WidgetRef widgetRef;
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: Consumer(
          builder: (BuildContext context, WidgetRef ref, Widget? _) {
            widgetRef = ref;
            ref.watch(tripMapColorModeProvider(key));
            return const SizedBox.shrink();
          },
        ),
      ),
    );

    container.read(tripMapColorModeProvider(key).notifier).state =
        RouteColorBy.surface;
    setTripMapColorBy(widgetRef, key, TripMapColorBy.stages);
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.surface);

    setTripMapColorBy(widgetRef, key, TripMapColorBy.wind);
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.wind);
    setTripMapColorBy(widgetRef, key, TripMapColorBy.stages);
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);

    // Difficulté vient de la même famille : « Étapes » ramène sur la pente.
    setTripMapColorBy(widgetRef, key, TripMapColorBy.difficulty);
    expect(
      container.read(tripMapColorModeProvider(key)),
      RouteColorBy.difficulty,
    );
    setTripMapColorBy(widgetRef, key, TripMapColorBy.stages);
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.grade);
  });

  testWidgets('une étape sans prévision qu\'on rafraîchit n\'éteint pas le '
      'mode des autres étapes du voyage', (WidgetTester tester) async {
    // J1 déjà partie (OUT_OF_RANGE), J2 prévue : le mode, allumé depuis la
    // carte d'ensemble, est partagé par tout le voyage.
    TripWeatherDto mixed() => TripWeatherDto(
      status: 'OK',
      attribution: weather().attribution,
      stages: <TripStageWeatherDto>[
        TripStageWeatherDto(
          departure: DepartureWeatherDto(status: 'OK'),
          stageId: 's1',
          leg: fixtureLeg(groupId: null, status: 'OUT_OF_RANGE'),
        ),
        TripStageWeatherDto(
          departure: DepartureWeatherDto(status: 'OK'),
          stageId: 's2',
          leg: fixtureLeg(groupId: null),
        ),
      ],
    );
    final (_, ProviderContainer container) = await pump(tester, dto: mixed());
    container.read(tripMapColorModeProvider(key).notifier).state =
        RouteColorBy.wind;
    await tester.pump();
    expect(windSegment(), findsNothing);

    container.invalidate(tripWeatherProvider(key));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(container.read(tripMapColorModeProvider(key)), RouteColorBy.wind);
  });

  for (final String status in <String>['OUT_OF_RANGE', 'NOT_YET_AVAILABLE']) {
    testWidgets('$status : pas de « Météo », même choisie', (
      WidgetTester tester,
    ) async {
      final (_, ProviderContainer container) = await pump(
        tester,
        dto: weather(status: status),
      );
      container.read(tripMapColorModeProvider(key).notifier).state =
          RouteColorBy.wind;
      await tester.pump();

      expect(windSegment(), findsNothing);
      expect(map(tester).kmMarkers, isNotEmpty);
    });
  }

  testWidgets('voyage annulé : pas de « Météo », et la météo n\'est pas '
      'demandée', (WidgetTester tester) async {
    final (_Trips trips, _) = await pump(tester, t: trip(status: 'CANCELLED'));
    expect(windSegment(), findsNothing);
    expect(trips.weatherReads, 0);
  });
}
