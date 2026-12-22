import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/presentation/pages/trip_detail_page.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../rides/ride_fixtures.dart';
import '../routes/route_fixtures.dart';
import 'trip_fixtures.dart';

/// La page d'un voyage à cinq étapes, toutes ses sections remplies : celle que
/// `MOB-20` mesure sur le Pixel. Partagée par le compteur de repeintures et
/// par la capture. L'appelant pose `TripMap.debugSkipNativeMap`.
class _Trips implements TripRepository {
  @override
  Future<TripDto> getTrip(String teamSlug, String tripSlug) async => _trip;

  @override
  Future<TripWeatherDto> getTripWeather(String t, String s) async => _weather;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Routes implements RouteRepository {
  @override
  Future<RoutesBulkResponse> getRoutesBulk(
    String teamSlug,
    List<String> slugs, {
    bool geometry = true,
  }) async => RoutesBulkResponse(
    routes: <RouteDetailDto>[for (final String s in slugs) _route(s)],
    extent: const BoundsDto(minLon: 0, minLat: 40, maxLon: 10, maxLat: 50),
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Comments implements CommentRepository {
  _Comments({required this.empty});

  final bool empty;

  @override
  Future<CommentListResponse> list(
    CommentTarget target, {
    int page = 0,
    int size = 20,
    String? parentId,
    SortDirection? sort,
  }) async {
    final List<CommentDto> items = <CommentDto>[
      if (!empty)
        for (int i = 1; i <= 3; i++)
          CommentDto(
            id: 'c$i',
            content: 'Commentaire $i',
            author: PublicUserDto(id: 'u$i', displayName: 'Personne $i'),
            createdAt: '2025-12-0${i}T10:00:00Z',
            replies: const <CommentDto>[],
            replyCount: 0,
            deleted: false,
          ),
    ];
    return CommentListResponse(
      items: items,
      total: items.length,
      itemTotal: items.length,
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

const MediaDto _described = MediaDto(
  markdown: 'Par les crêtes, puis la vallée.\n\nPrévoir de quoi réparer.',
  assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
);

final TripDto _trip = fixtureTrip(
  stages: <TripStageDto>[
    for (int i = 1; i <= 5; i++)
      fixtureStage(
        index: i,
        stageCount: 5,
        slug: 'etape-$i',
        name: 'Étape $i',
        dateTime: '2099-08-${11 + i}T07:00:00Z',
        startPlaceName: 'Départ $i',
        endPlaceName: 'Arrivée $i',
        route: fixtureStageRoute(slug: 'etape-$i', name: 'Étape $i'),
        commentCount: 0,
      ).copyWith(media: _described),
  ],
).copyWith(media: _described, permissions: permissionsFor(member: true));

RouteDetailDto _route(String slug) {
  final double lon = 5 + int.parse(slug.split('-').last) * 0.1;
  return fixtureRouteDetail(
    slug: slug,
    name: 'Parcours $slug',
    tracks: <TrackDto>[
      TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            for (int i = 0; i <= 30; i++)
              <double>[lon, 45 + i * 0.009, 300.0 + i * 10, i * 1000.0],
          ],
        ),
        climbs: const <ClimbDto>[
          ClimbDto(
            startDistance: 2000,
            endDistance: 6000,
            elevationGain: 40,
            averageGradient: 1,
            maxGradient: 2,
            parts: <ClimbPartDto>[],
          ),
        ],
      ),
    ],
  );
}

final TripWeatherDto _weather = TripWeatherDto(
  status: 'OK',
  attribution: const WeatherAttributionDto(
    name: 'Open-Meteo.com',
    url: 'https://open-meteo.com/',
  ),
  fetchedAt: '2099-08-10T17:00:00Z',
  stages: <TripStageWeatherDto>[
    for (int i = 1; i <= 5; i++)
      TripStageWeatherDto(
        departure: const DepartureWeatherDto(status: 'OK'),
        stageId: 's$i',
        summary: const RideWeatherSummaryDto(
          status: 'OK',
          condition: 'CLOUDY',
          daylight: true,
          temperature: 8,
          temperatureMin: 6,
          temperatureMax: 11,
          maxPrecipitationProbability: 20,
          wind: WindDto(speed: 18, direction: 270, compass: 'W'),
        ),
        leg: fixtureLeg(groupId: null),
      ),
  ],
);

/// Monte la page dans un écran de [size] points, sur « Tous » ou sur l'étape
/// [stageSlug], et la laisse se charger. [emptyThread] : aucun commentaire,
/// donc l'état vide et son icône qui flotte sans fin.
Future<void> pumpFiveStageTrip(
  WidgetTester tester, {
  required SharedPreferences prefs,
  String? stageSlug,
  Brightness brightness = Brightness.light,
  Size size = const Size(402, 874),
  double pixelRatio = 3,
  bool emptyThread = false,
  Widget Function(Widget app)? wrap,
}) async {
  tester.view.devicePixelRatio = pixelRatio;
  tester.view.physicalSize = size * pixelRatio;
  addTearDown(tester.view.reset);

  final Widget app = ProviderScope(
    retry: (int _, Object _) => null,
    overrides: [
      sharedPreferencesProvider.overrideWithValue(prefs),
      unitSystemProvider.overrideWithValue(UnitSystem.metric),
      tripRepositoryProvider.overrideWithValue(_Trips()),
      routeRepositoryProvider.overrideWithValue(_Routes()),
      teamRepositoryProvider.overrideWithValue(_Teams()),
      commentRepositoryProvider.overrideWithValue(
        _Comments(empty: emptyThread),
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
    child: MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: PedalonsTheme.build(brightness),
      home: TripDetailPage(
        teamSlug: 'n-peloton',
        tripSlug: 'gtmc-bromance',
        stageSlug: stageSlug,
        now: DateTime.utc(2026, 1, 1),
      ),
    ),
  );
  await tester.pumpWidget(wrap == null ? app : wrap(app));
  await settleTripPage(tester);
}

/// Les paliers asynchrones : détail, tracés, météo, défilement.
Future<void> settleTripPage(WidgetTester tester) async {
  for (int i = 0; i < 20; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}
