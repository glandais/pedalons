import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/material.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_cursor_controller.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/presentation/pages/trip_detail_page.dart';
import 'package:pedalons/features/trips/presentation/widgets/stage_card.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_route_section.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_stage_bar.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_stage_selection_provider.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import '../routes/route_fixtures.dart';
import 'trip_fixtures.dart';

/// La vue d'une étape sur la page de son voyage (ledger `MOB-261`, lot 4 du
/// plan `2026-12-18-voyage-etapes-app.md`, sur le modèle de
/// `ride_detail_group_view_test`) : la barre « Tous » + une pastille par
/// étape, l'arrivée (adresse nue, lien d'étape, 13e étape, étape inconnue),
/// le changement de vue sans navigation ni nouvelle carte, le défilement, le
/// retour, `?montee=N`, l'ordre des blocs, la frise vers le réticule, le
/// « GPS », l'inscription dans l'identité, le point choisi, « Détails » et
/// l'échec de géométrie, et le routeur.
class _Trips implements TripRepository {
  _Trips(this.trip, {this.weather});

  /// Ce que le serveur rend maintenant ; une inscription le met à jour.
  TripDto trip;
  final TripWeatherDto? weather;
  int joins = 0;

  @override
  Future<TripDto> getTrip(String teamSlug, String tripSlug) async => trip;

  @override
  Future<TripWeatherDto> getTripWeather(String t, String s) async =>
      weather ??
      const TripWeatherDto(
        status: 'OUT_OF_RANGE',
        stages: <TripStageWeatherDto>[],
        attribution: WeatherAttributionDto(
          name: 'Open-Meteo.com',
          url: 'https://open-meteo.com/',
        ),
      );

  @override
  Future<TripParticipationDto> joinTrip(String t, String s) async {
    joins++;
    trip = trip.copyWith(
      registered: true,
      participantCount: trip.participantCount + 1,
    );
    return const TripParticipationDto(id: 'p', userId: 'u');
  }

  @override
  Future<void> leaveTrip(String t, String s) async {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le lot des tracés : un appel par `getRoutesBulk`, avec ses slugs ; un
/// échec à la demande ([failNext]).
class _Routes implements RouteRepository {
  _Routes(this.routes);

  final Map<String, RouteDetailDto> routes;
  final List<List<String>> calls = <List<String>>[];
  bool failNext = false;

  @override
  Future<RoutesBulkResponse> getRoutesBulk(
    String teamSlug,
    List<String> slugs, {
    bool geometry = true,
  }) async {
    calls.add(slugs);
    if (failNext) {
      failNext = false;
      throw Exception('réseau');
    }
    return RoutesBulkResponse(
      routes: <RouteDetailDto>[
        for (final String s in slugs)
          if (routes[s] != null) routes[s]!,
      ],
      extent: const BoundsDto(minLon: 0, minLat: 40, maxLon: 10, maxLat: 50),
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Comments implements CommentRepository {
  final List<CommentTarget> targets = <CommentTarget>[];

  @override
  Future<CommentListResponse> list(
    CommentTarget target, {
    int page = 0,
    int size = 20,
    String? parentId,
    SortDirection? sort,
  }) async {
    targets.add(target);
    return CommentListResponse(
      items: const <CommentDto>[],
      total: 0,
      itemTotal: 0,
      page: page,
      size: size,
    );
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

/// Les paliers asynchrones : détail, lot des tracés, cadre d'après, défilement.
Future<void> settle(WidgetTester tester) async {
  for (int i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

/// L'instant des tests : avant les étapes des jeux d'essai (2099).
final DateTime _now = DateTime.utc(2026, 1, 1);

const TripKey _key = TripKey(teamSlug: 'n-peloton', tripSlug: 'gtmc-bromance');

const AssetDto _gpx = AssetDto(
  id: 'a-gpx',
  fileName: 'gtmc.gpx',
  contentType: 'application/gpx+xml',
  url: '/api/download/public/gtmc.gpx',
);

/// Un tracé plein nord depuis ([lon], [lat0]), un sommet par kilomètre.
TrackDto _track(double lon, double lat0, int km, {List<ClimbDto>? climbs}) =>
    TrackDto(
      line: GeoJsonLineString(
        type: GeoJsonLineStringTypeType.lineString,
        coordinates: <List<double>>[
          for (int i = 0; i <= km; i++)
            <double>[lon, lat0 + i * 0.009, 300.0 + i * 10, i * 1000.0],
        ],
      ),
      climbs: climbs ?? const <ClimbDto>[],
    );

ClimbDto _climb(int from) => ClimbDto(
  startDistance: from,
  endDistance: from + 4000,
  elevationGain: 40,
  averageGradient: 1,
  maxGradient: 2,
  parts: const <ClimbPartDto>[],
);

/// Un parcours de 30 km, deux montées, un point, un GPX.
RouteDetailDto _route(String slug, {double lon = 5}) =>
    fixtureRouteDetail(
      slug: slug,
      name: 'Parcours $slug',
      tracks: <TrackDto>[
        _track(lon, 45, 30, climbs: <ClimbDto>[_climb(2000), _climb(12000)]),
      ],
    ).copyWith(
      waypoints: <WaypointDto>[
        fixtureWaypoint(lon: lon, lat: 45.018, distance: 2000),
      ],
      media: const MediaDto(
        markdown: '',
        assets: AssetsDto(
          images: <AssetDto>[],
          attachments: <AssetDto>[],
          gpx: _gpx,
        ),
      ),
    );

const MediaDto _described = MediaDto(
  markdown: 'Par les crêtes.',
  assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
);

/// J1 et J2 tracées, J3 sans parcours ; un jour chacune.
TripDto _trip({bool registered = false}) => fixtureTrip(
  registered: registered,
  stages: <TripStageDto>[
    fixtureStage(
      index: 1,
      dateTime: '2099-08-12T07:00:00Z',
      route: fixtureStageRoute(),
      commentCount: 0,
    ).copyWith(media: _described),
    fixtureStage(
      index: 2,
      dateTime: '2099-08-13T07:00:00Z',
      route: fixtureStageRoute(slug: 'gtmc-j2', name: 'GTMC J2'),
      commentCount: 0,
    ),
    fixtureStage(index: 3, dateTime: '2099-08-14T07:00:00Z'),
  ],
);

/// Quatorze étapes tracées : la 13e et la 14e au-delà du plafond du lot.
TripDto _fourteen() => fixtureTrip(
  stages: <TripStageDto>[
    for (int i = 1; i <= 14; i++)
      fixtureStage(
        index: i,
        stageCount: 14,
        slug: 'etape-$i',
        name: 'Étape $i',
        route: fixtureStageRoute(slug: 'etape-$i', name: 'Étape $i'),
      ),
  ],
);

Map<String, RouteDetailDto> _routesOf(TripDto trip) => <String, RouteDetailDto>{
  for (final TripStageDto s in trip.stages)
    if (s.route case final RouteDto r)
      r.slug: _route(r.slug, lon: 5 + s.stageIndex * 0.1),
};

TripWeatherDto _weatherFor(List<String> stageIds) => TripWeatherDto(
  status: 'OK',
  attribution: const WeatherAttributionDto(
    name: 'Open-Meteo.com',
    url: 'https://open-meteo.com/',
  ),
  fetchedAt: '2099-08-10T17:00:00Z',
  stages: <TripStageWeatherDto>[
    for (final String id in stageIds)
      TripStageWeatherDto(
        departure: const DepartureWeatherDto(status: 'OK'),
        stageId: id,
        leg: fixtureLeg(groupId: null),
      ),
  ],
);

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

  late ProviderContainer container;
  late _Trips trips;
  late _Routes routes;
  late _Comments comments;

  ProviderContainer containerFor(
    TripDto trip, {
    bool member = true,
    TripWeatherDto? weather,
    Map<String, RouteDetailDto>? served,
  }) {
    trips = _Trips(
      trip.copyWith(permissions: permissionsFor(member: member)),
      weather: weather,
    );
    routes = _Routes(served ?? _routesOf(trip));
    comments = _Comments();
    final ProviderContainer c = ProviderContainer(
      retry: (int _, Object _) => null,
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
        tripRepositoryProvider.overrideWithValue(trips),
        routeRepositoryProvider.overrideWithValue(routes),
        teamRepositoryProvider.overrideWithValue(_Teams()),
        commentRepositoryProvider.overrideWithValue(comments),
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
    addTearDown(c.dispose);
    return c;
  }

  Future<void> open(
    WidgetTester tester, {
    TripDto? trip,
    String? stageSlug,
    int? initialClimb,
    bool member = true,
    TripWeatherDto? weather,
    Map<String, RouteDetailDto>? served,
    double height = 6000,
    bool failFirstLot = false,
  }) async {
    tester.view.physicalSize = Size(402 * 3, height * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    container = containerFor(
      trip ?? _trip(),
      member: member,
      weather: weather,
      served: served,
    );
    routes.failNext = failFirstLot;
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: TripDetailPage(
            teamSlug: _key.teamSlug,
            tripSlug: _key.tripSlug,
            stageSlug: stageSlug,
            initialClimb: initialClimb,
            now: _now,
          ),
        ),
      ),
    );
    await settle(tester);
  }

  bool selected(WidgetTester tester, Key chip) =>
      tester.widget<PdlChip>(find.byKey(chip)).selected;

  /// Touche une pastille de la barre, amenée d'abord à l'écran : la rangée
  /// défile.
  Future<void> tapChip(WidgetTester tester, Key chip) async {
    await tester.ensureVisible(find.byKey(chip));
    await tester.pump();
    await tester.tap(find.byKey(chip));
    await settle(tester);
  }

  PdlMap map(WidgetTester tester) =>
      tester.widget<TripMapProbe>(find.byType(TripMapProbe)).map;

  List<String> trackIds(WidgetTester tester) =>
      map(tester).tracks.map((PdlMapTrack t) => t.id).toList();

  void expectOrder(WidgetTester tester, List<Key> order) {
    final List<double> tops = <double>[
      for (final Key k in order) tester.getTopLeft(find.byKey(k)).dy,
    ];
    for (int i = 1; i < tops.length; i++) {
      expect(
        tops[i],
        greaterThan(tops[i - 1]),
        reason: '${order[i]} doit suivre ${order[i - 1]}',
      );
    }
  }

  int callsFor(String slug) =>
      routes.calls.where((List<String> c) => c.contains(slug)).length;

  // ────────────────────────────────────────────────────────────── l'arrivée

  group('l\'arrivée', () {
    for (final bool registered in <bool>[false, true]) {
      testWidgets('adresse nue, ${registered ? '' : 'non '}inscrite : '
          '« Tous », l\'inscription dans le bloc de départ du voyage', (
        WidgetTester tester,
      ) async {
        await open(tester, trip: _trip(registered: registered));

        expect(selected(tester, keys.trip.allChip), isTrue);
        expect(find.byKey(keys.trip.departureBlock), findsOneWidget);
        expect(find.byKey(keys.trip.stageTitle), findsNothing);
        expect(
          find.descendant(
            of: find.byKey(keys.trip.departureBlock),
            matching: find.byKey(
              registered ? keys.trip.goingBadge : keys.trip.joinButton,
            ),
          ),
          findsOneWidget,
        );
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('le lien d\'une étape : sa vue, sa pastille cochée', (
      WidgetTester tester,
    ) async {
      await open(tester, stageSlug: 'j2');

      expect(selected(tester, keys.trip.stageChip('j2')), isTrue);
      expect(selected(tester, keys.trip.allChip), isFalse);
      expect(tester.widget<Text>(find.byKey(keys.trip.stageTitle)).data, 'J2');
      expect(find.byKey(keys.trip.stageDepartureBlock), findsOneWidget);
      expect(find.byKey(keys.trip.stageRouteSection), findsOneWidget);
      expect(find.byKey(keys.trip.departureBlock), findsNothing);
      expect(find.byKey(keys.trip.stagesSection), findsNothing);
      // La sélection de la carte suit la vue, sans l'être.
      expect(container.read(selectedStageProvider(_key)), 's2');
      expect(trackIds(tester), <String>['s2']);
      expect(tester.takeException(), isNull);
    });

    testWidgets('le lien vers la 13e étape d\'un voyage de quatorze : son '
        'parcours en un appel ; tracé, profil, montées et « GPS »', (
      WidgetTester tester,
    ) async {
      await open(tester, trip: _fourteen(), stageSlug: 'etape-13');

      // Le lot, plafonné, puis l'étape seule.
      expect(routes.calls.first, isNot(contains('etape-13')));
      expect(routes.calls.last, <String>['etape-13']);
      expect(callsFor('etape-13'), 1);
      expect(trackIds(tester), <String>['s13']);
      expect(find.byKey(keys.routeDetail.elevationProfile), findsOneWidget);
      expect(find.byKey(keys.trip.stageClimbs), findsOneWidget);
      expect(find.byKey(keys.trip.gps), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('une étape inconnue : « Tous » sous un bandeau, retiré au '
        'premier choix', (WidgetTester tester) async {
      await open(tester, stageSlug: 'disparue');

      expect(find.byKey(keys.trip.stageNotFound), findsOneWidget);
      expect(
        find.textContaining('Cette étape n\'existe plus', findRichText: true),
        findsOneWidget,
      );
      expect(selected(tester, keys.trip.allChip), isTrue);
      expect(find.byKey(keys.trip.departureBlock), findsOneWidget);
      expect(
        tester.getTopLeft(find.byKey(keys.trip.stageNotFound)).dy,
        lessThan(tester.getTopLeft(find.byKey(keys.trip.stageBar)).dy),
      );

      await tapChip(tester, keys.trip.stageChip('j1'));
      expect(find.byKey(keys.trip.stageNotFound), findsNothing);
      expect(tester.takeException(), isNull);
    });
  });

  // ─────────────────────────────────────────────────────────────── la barre

  group('la barre', () {
    testWidgets('« Tous » puis les étapes dans l\'ordre, « 2 · jeu. 13 », '
        'l\'échantillon de leur tracé, rien sans parcours', (
      WidgetTester tester,
    ) async {
      await open(tester);

      final List<double> xs = <double>[
        tester.getTopLeft(find.byKey(keys.trip.allChip)).dx,
        for (final String slug in <String>['j1', 'j2', 'j3'])
          tester.getTopLeft(find.byKey(keys.trip.stageChip(slug))).dx,
      ];
      for (int i = 1; i < xs.length; i++) {
        expect(xs[i], greaterThan(xs[i - 1]));
      }
      expect(
        tester.widget<PdlChip>(find.byKey(keys.trip.allChip)).label,
        'Tous',
      );
      expect(
        <String>[
          for (final String slug in <String>['j1', 'j2', 'j3'])
            tester.widget<PdlChip>(find.byKey(keys.trip.stageChip(slug))).label,
        ],
        <String>['1 · mer. 12', '2 · jeu. 13', '3 · ven. 14'],
      );
      expect(
        tester
            .widget<PdlChip>(find.byKey(keys.trip.stageChip('j2')))
            .semanticLabel,
        startsWith('Étape 2, J2, '),
      );
      expect(find.byKey(keys.trip.stageChipSwatch('j1')), findsOneWidget);
      expect(find.byKey(keys.trip.stageChipSwatch('j2')), findsOneWidget);
      expect(find.byKey(keys.trip.stageChipSwatch('j3')), findsNothing);
      expect(TripStageBar.chipLabel(_trip().orderedStages[1]), '2 · jeu. 13');
    });

    testWidgets('une pastille change la vue sur place, « Tous » y revient ; '
        'la 13e étape choisie : un seul appel', (WidgetTester tester) async {
      await open(tester, trip: _fourteen());
      expect(callsFor('etape-13'), 0);

      await tapChip(tester, keys.trip.stageChip('etape-13'));
      expect(find.byType(TripDetailPage), findsOneWidget);
      expect(selected(tester, keys.trip.stageChip('etape-13')), isTrue);
      expect(routes.calls.last, <String>['etape-13']);
      expect(trackIds(tester), <String>['s13']);

      await tapChip(tester, keys.trip.allChip);
      expect(find.byKey(keys.trip.departureBlock), findsOneWidget);
      await tapChip(tester, keys.trip.stageChip('etape-13'));
      expect(callsFor('etape-13'), 1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('la carte survit au changement de vue : le même élément, de '
        '« Tous » à une étape, à une autre, à « Tous »', (
      WidgetTester tester,
    ) async {
      await open(tester);
      final Element element = tester.element(find.byType(TripMapProbe));

      for (final Key chip in <Key>[
        keys.trip.stageChip('j1'),
        keys.trip.stageChip('j2'),
        keys.trip.stageChip('j3'),
        keys.trip.allChip,
      ]) {
        await tapChip(tester, chip);
        expect(tester.element(find.byType(TripMapProbe)), same(element));
      }
      expect(find.byKey(keys.trip.routeSection), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('défilement : au-dessus de la barre on la rejoint ; en '
        'dessous, d\'une étape à l\'autre rien ne bouge, « Tous » y ramène', (
      WidgetTester tester,
    ) async {
      await open(tester, height: 800);
      final ScrollPosition position = tester
          .state<ScrollableState>(
            find.byWidgetPredicate(
              (Widget w) =>
                  w is Scrollable && w.axisDirection == AxisDirection.down,
            ),
          )
          .position;
      expect(position.pixels, 0);

      final double pinned = tester.getBottomLeft(find.byType(PdlAppBar)).dy;
      Finder bar() => find.byKey(keys.trip.stageBar);
      void expectAtBar(Key block) {
        expect(tester.getTopLeft(bar()).dy, closeTo(pinned, 12));
        final double below =
            tester.getTopLeft(find.byKey(block)).dy -
            tester.getBottomLeft(bar()).dy;
        expect(below, inInclusiveRange(0, 40));
      }

      await tapChip(tester, keys.trip.stageChip('j2'));
      expect(position.pixels, greaterThan(0));
      expectAtBar(keys.trip.stageTitle);

      final double deep = position.pixels + 300;
      position.jumpTo(deep);
      await tester.pump();
      await tapChip(tester, keys.trip.stageChip('j1'));
      expect(position.pixels, deep);

      await tapChip(tester, keys.trip.allChip);
      expectAtBar(keys.trip.departureBlock);
      expect(tester.takeException(), isNull);
    });
  });

  // ───────────────────────────────────────────────────── la vue d'une étape

  group('la vue d\'une étape', () {
    testWidgets('l\'ordre des blocs : identité et inscription, barre, nom, '
        'départ, tuiles, « Parcours », description, personnes, Météo, son '
        'fil titré', (WidgetTester tester) async {
      await open(tester, stageSlug: 'j1', weather: _weatherFor(<String>['s1']));

      expectOrder(tester, <Key>[
        keys.trip.title,
        keys.trip.joinButton,
        keys.trip.stageBar,
        keys.trip.stageTitle,
        keys.trip.stageDepartureBlock,
        keys.trip.stageStatTiles,
        keys.trip.stageRouteSection,
        keys.trip.stageDescriptionSection,
        keys.trip.participants,
        keys.trip.stageWeatherSection,
        keys.trip.stageCommentsSection,
      ]);
      expect(find.text('Commentaires de l\'étape'), findsOneWidget);
      expect(
        comments.targets.map((CommentTarget t) => t.entity),
        everyElement(CommentEntity.stage),
      );
      expect(find.byKey(keys.trip.commentsSection), findsNothing);
      expect(find.byKey(keys.trip.stagesSection), findsNothing);
      expect(find.byKey(keys.trip.climbsOverview), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('une carte d\'étape ouvre sa vue, sur place', (
      WidgetTester tester,
    ) async {
      await open(tester);
      final Finder card = find.byKey(keys.trip.stageCard('j2'));
      await tester.ensureVisible(card);
      await tester.pump();
      await tester.tap(
        find.descendant(of: card, matching: find.text('J2')).first,
      );
      await settle(tester);

      expect(find.byType(TripDetailPage), findsOneWidget);
      expect(selected(tester, keys.trip.stageChip('j2')), isTrue);
      expect(find.byKey(keys.trip.stageTitle), findsOneWidget);
      expect(find.byType(StageCard), findsNothing);
    });

    testWidgets('une ligne de « Cols et montées du voyage » ouvre la vue de '
        'son étape, puis la feuille de la montée', (WidgetTester tester) async {
      await open(tester);
      final Finder row = find.byKey(keys.trip.climbsRow('s2', 2));
      await tester.ensureVisible(row);
      await tester.pump();
      await tester.tap(row);
      await settle(tester);

      expect(selected(tester, keys.trip.stageChip('j2')), isTrue);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
      // Le réticule au pied de la montée : 12 km.
      final RouteCursorController cursor = tester
          .widget<TripRouteSection>(find.byType(TripRouteSection))
          .cursor!;
      expect(cursor.distance.value, 12000);
    });

    testWidgets('?montee=N : le lien d\'une étape ouvre la feuille ; hors '
        'liste, rien', (WidgetTester tester) async {
      await open(tester, stageSlug: 'j1', initialClimb: 2);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
    });

    testWidgets('?montee=N hors de la liste n\'ouvre rien', (
      WidgetTester tester,
    ) async {
      await open(tester, stageSlug: 'j1', initialClimb: 7);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
    });

    testWidgets('?montee=N est ignoré sur l\'adresse nue d\'un voyage à '
        'plusieurs étapes', (WidgetTester tester) async {
      await open(tester, initialClimb: 1);
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
      expect(selected(tester, keys.trip.allChip), isTrue);
    });

    testWidgets('toucher un point de la frise pose le réticule sur la carte ; '
        'le retoucher l\'ôte', (WidgetTester tester) async {
      await open(tester, stageSlug: 'j1', weather: _weatherFor(<String>['s1']));
      final RouteCursorController cursor = tester
          .widget<TripRouteSection>(find.byType(TripRouteSection))
          .cursor!;
      expect(cursor.distance.value, isNull);

      final Finder along = find.byKey(keys.ride.weatherAlongRoute);
      await tester.ensureVisible(along);
      await tester.pump();
      await tester.tap(along);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      final Finder enRoute = find.byKey(keys.ride.weatherCheckpoint(1));
      await tester.ensureVisible(enRoute);
      await tester.tap(enRoute);
      await settle(tester);
      expect(cursor.distance.value, 15000);
      expect(map(tester).controller?.cursor, isNotNull);

      await tester.ensureVisible(enRoute);
      await tester.tap(enRoute);
      await settle(tester);
      expect(cursor.distance.value, isNull);
    });

    testWidgets('« GPS » de l\'étape, sans inscription ; rien sur « Tous » '
        'ni sur une étape sans parcours', (WidgetTester tester) async {
      await open(tester, stageSlug: 'j1');
      expect(find.byKey(keys.trip.gps), findsOneWidget);

      await tapChip(tester, keys.trip.allChip);
      expect(find.byKey(keys.trip.gps), findsNothing);

      await tapChip(tester, keys.trip.stageChip('j3'));
      expect(find.byKey(keys.trip.gps), findsNothing);
    });

    testWidgets('l\'inscription dans l\'identité : « Rejoindre » puis « J\'y '
        'vais », une seule fois, rien dans le bloc de départ de l\'étape', (
      WidgetTester tester,
    ) async {
      await open(tester, stageSlug: 'j1');
      Finder inStageBlock(Key key) => find.descendant(
        of: find.byKey(keys.trip.stageDepartureBlock),
        matching: find.byKey(key),
      );

      expect(find.byKey(keys.trip.joinButton), findsOneWidget);
      expect(inStageBlock(keys.trip.joinButton), findsNothing);
      expect(
        tester.getTopLeft(find.byKey(keys.trip.joinButton)).dy,
        lessThan(tester.getTopLeft(find.byKey(keys.trip.stageBar)).dy),
      );

      await tester.tap(find.byKey(keys.trip.joinButton));
      await settle(tester);
      expect(trips.joins, 1);
      expect(find.byKey(keys.trip.joinButton), findsNothing);
      expect(find.byKey(keys.trip.goingBadge), findsOneWidget);
      expect(inStageBlock(keys.trip.goingBadge), findsNothing);
      expect(
        tester.getTopLeft(find.byKey(keys.trip.goingBadge)).dy,
        lessThan(tester.getTopLeft(find.byKey(keys.trip.stageBar)).dy),
      );
      // La vue n'a pas bougé.
      expect(selected(tester, keys.trip.stageChip('j1')), isTrue);
    });

    testWidgets('non-membre : ni « Rejoindre » ni « J\'y vais »', (
      WidgetTester tester,
    ) async {
      await open(tester, stageSlug: 'j1', member: false);
      expect(find.byKey(keys.trip.joinButton), findsNothing);
      expect(find.byKey(keys.trip.goingBadge), findsNothing);
    });

    testWidgets('voyage terminé : ni « Rejoindre » ni « J\'y vais »', (
      WidgetTester tester,
    ) async {
      final TripDto past = fixtureTrip(
        dateTime: '2020-08-12T07:00:00Z',
        endDate: '2020-08-13T07:00:00Z',
        stages: <TripStageDto>[
          fixtureStage(
            index: 1,
            stageCount: 2,
            dateTime: '2020-08-12T07:00:00Z',
            route: fixtureStageRoute(),
          ),
          fixtureStage(
            index: 2,
            stageCount: 2,
            dateTime: '2020-08-13T07:00:00Z',
          ),
        ],
      );
      await open(tester, trip: past, stageSlug: 'j1');
      expect(find.byKey(keys.trip.stageTitle), findsOneWidget);
      expect(find.byKey(keys.trip.joinButton), findsNothing);
      expect(find.byKey(keys.trip.goingBadge), findsNothing);
    });

    testWidgets('un point choisi sur une étape, puis une autre étape : la '
        'sélection est vide, rien n\'est surligné', (
      WidgetTester tester,
    ) async {
      await open(tester, stageSlug: 'j1');
      container.read(tripWaypointSelectionProvider(_key)).select('w1');
      await tester.pump();
      expect(map(tester).focusedWaypoint?.key, 'w1');

      await tapChip(tester, keys.trip.stageChip('j2'));
      expect(container.read(tripWaypointSelectionProvider(_key)).value, isNull);
      expect(map(tester).focusedWaypoint, isNull);
      expect(map(tester).waypoints, isNotEmpty);
    });

    testWidgets('une étape sans parcours : la carte reste, « Parcours à '
        'venir », pas d\'état vide', (WidgetTester tester) async {
      await open(tester, stageSlug: 'j3');

      expect(find.byType(TripMapProbe), findsOneWidget);
      expect(find.byKey(keys.trip.stageRoutePending), findsOneWidget);
      expect(find.text('Parcours à venir'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byKey(keys.trip.stageRouteSection),
          matching: find.byType(PdlEmptyState),
        ),
        findsNothing,
      );
      expect(find.byKey(keys.trip.stageMapColorBy), findsNothing);
    });

    testWidgets('la géométrie de l\'étape en échec : « Réessayer » la relit', (
      WidgetTester tester,
    ) async {
      await open(tester, stageSlug: 'j1', failFirstLot: true);
      // « Réessayer » du profil de l'étape (la carte a le sien).
      final Finder retry = find.descendant(
        of: find.byType(PdlElevationProfile),
        matching: find.text('Réessayer'),
      );
      expect(retry, findsOneWidget);
      expect(find.byKey(keys.routeDetail.elevationProfile), findsNothing);
      final int before = routes.calls.length;

      await tester.ensureVisible(retry);
      await tester.tap(retry);
      await settle(tester);

      expect(routes.calls.length, before + 1);
      expect(retry, findsNothing);
      expect(trackIds(tester), <String>['s1']);
      expect(find.byKey(keys.routeDetail.elevationProfile), findsOneWidget);
    });
  });

  // ──────────────────────────────────────────────────────────── le routeur

  group('par le routeur', () {
    const Key home = Key('home');
    const Key routePage = Key('routePage');
    final String tripPath = Paths.trip(_key.teamSlug, _key.tripSlug);
    String stagePath(String slug) =>
        Paths.stage(_key.teamSlug, _key.tripSlug, slug);

    late GoRouter router;

    Future<void> mount(
      WidgetTester tester, {
      String initialLocation = '/',
    }) async {
      tester.view.physicalSize = const Size(402 * 3, 6000 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      container = containerFor(_trip());
      // Comme `router.dart` : le lien d'une étape est une route fille du
      // voyage, qui monte la même page, ouverte sur elle.
      router = GoRouter(
        initialLocation: initialLocation,
        routes: <RouteBase>[
          GoRoute(
            path: '/',
            builder: (BuildContext _, GoRouterState _) =>
                const Scaffold(body: Text('Accueil', key: home)),
          ),
          GoRoute(
            path: Paths.route(_key.teamSlug, 'gtmc-j1'),
            builder: (BuildContext _, GoRouterState _) =>
                const Scaffold(body: Text('Parcours', key: routePage)),
          ),
          GoRoute(
            path: tripPath,
            builder: (BuildContext _, GoRouterState state) => TripDetailPage(
              teamSlug: _key.teamSlug,
              tripSlug: _key.tripSlug,
              now: _now,
            ),
            routes: <RouteBase>[
              GoRoute(
                path: stagePath(':stageSlug').substring(tripPath.length + 1),
                builder: (BuildContext _, GoRouterState state) =>
                    TripDetailPage(
                      teamSlug: _key.teamSlug,
                      tripSlug: _key.tripSlug,
                      stageSlug: state.pathParameters['stageSlug'],
                      initialClimb: int.tryParse(
                        state.uri.queryParameters['montee'] ?? '',
                      ),
                      now: _now,
                    ),
              ),
            ],
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(
            theme: PedalonsTheme.build(Brightness.light),
            routerConfig: router,
          ),
        ),
      );
      await settle(tester);
    }

    testWidgets('le lien d\'une étape ouvre le voyage sur elle, le voyage '
        'reconstruit dessous ; le retour y ramène, sur « Tous »', (
      WidgetTester tester,
    ) async {
      await mount(tester, initialLocation: stagePath('j2'));

      expect(selected(tester, keys.trip.stageChip('j2')), isTrue);
      expect(find.byKey(keys.trip.stageTitle), findsOneWidget);
      expect(router.canPop(), isTrue);

      await tester.tap(find.byIcon(PdlIcons.back));
      await settle(tester);
      expect(router.routerDelegate.currentConfiguration.uri.path, tripPath);
      expect(selected(tester, keys.trip.allChip), isTrue);
      expect(tester.takeException(), isNull);
    });

    testWidgets('le retour quitte la page depuis la vue d\'une étape', (
      WidgetTester tester,
    ) async {
      await mount(tester);
      unawaited(router.push(tripPath));
      await settle(tester);
      await tapChip(tester, keys.trip.stageChip('j1'));
      expect(find.byKey(keys.trip.stageTitle), findsOneWidget);

      await tester.tap(find.byIcon(PdlIcons.back));
      await settle(tester);
      expect(find.byKey(home), findsOneWidget);
      expect(find.byType(TripDetailPage), findsNothing);
    });

    testWidgets('« Détails » pousse la fiche du parcours de l\'étape', (
      WidgetTester tester,
    ) async {
      await mount(tester, initialLocation: stagePath('j1'));
      final Finder details = find.descendant(
        of: find.byKey(keys.trip.stageRouteSection),
        matching: find.byKey(keys.routeDetail.details),
      );
      await tester.ensureVisible(details);
      await tester.pump();
      await tester.tap(details);
      await settle(tester);

      expect(find.byKey(routePage), findsOneWidget);
      expect(
        router.routerDelegate.currentConfiguration.last.matchedLocation,
        Paths.route(_key.teamSlug, 'gtmc-j1'),
      );
    });

    testWidgets('?montee=N sur le lien d\'une étape ouvre la feuille', (
      WidgetTester tester,
    ) async {
      await mount(tester, initialLocation: '${stagePath('j1')}?montee=1');
      expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
    });
  });
}
