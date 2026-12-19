import 'dart:async';

import 'package:flutter/foundation.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_weather_provider.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'trip_fixtures.dart';

/// La carte d'un voyage en français, à la taille d'un iPad (docs/LEDGER_*.md
/// MOB-198) : la carte de démo restait beige sur l'iPad Pro 13" en `fr`, et
/// s'affichait en `en` comme sur l'iPhone en `fr`.
///
/// Ces tests ferment les deux pistes que l'on peut fermer en Dart : **la
/// locale** (un nombre formaté avec une virgule décimale qui partirait vers
/// MapLibre) et **la largeur tablette**. Ce que `TripMap` remet à `PdlMap` —
/// tracés, emprise, départ, arrivée — est le même en `fr` et en `en`, seule
/// l'URL du fond change (ses libellés, ledger `MOB-241`). Ils ne reproduisent
/// pas la carte figée : le moteur natif ne tourne pas dans un test de widget.
class _Routes implements RouteRepository {
  @override
  Future<RoutesBulkResponse> getRoutesBulk(
    String teamSlug,
    List<String> slugs, {
    bool geometry = true,
  }) async => RoutesBulkResponse(
    routes: <RouteDetailDto>[
      for (final String s in slugs)
        if (_routes[s] != null) _routes[s]!,
    ],
    extent: const BoundsDto(
      minLon: 6.3912,
      minLat: 45.5104,
      maxLon: 6.7387,
      maxLat: 45.7801,
    ),
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Des coordonnées à décimales, du Beaufortain : ce qu'une virgule décimale
/// casserait si un nombre passait par la locale.
TrackDto _track(double lon0, double lat0) => TrackDto(
  line: GeoJsonLineString(
    type: GeoJsonLineStringTypeType.lineString,
    coordinates: <List<double>>[
      for (int i = 0; i <= 20; i++)
        <double>[lon0 + i * 0.0123, lat0 + i * 0.0071, 742.5 + i, i * 1234.5],
    ],
  ),
  climbs: const <ClimbDto>[],
);

RouteDetailDto _route(String slug, TrackDto track) => RouteDetailDto(
  permissions: kNoPermissions,
  elevationState: 'HD',
  tags: const [],
  id: 'r-$slug',
  slug: slug,
  team: kFixtureTeam,
  name: slug,
  media: kEmptyMedia,
  distance: 24690,
  elevationGain: 0,
  elevationLoss: 0,
  surfaceType: 'ROAD',
  visibility: 'PUBLIC',
  createdBy: const PublicUserDto(id: 'u9', displayName: 'Créatrice'),
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  tracks: <TrackDto>[track],
  waypoints: const <WaypointDto>[],
  deleted: false,
);

final Map<String, RouteDetailDto> _routes = <String, RouteDetailDto>{
  'gtmc-j1': _route('gtmc-j1', _track(6.3912, 45.5104)),
  'gtmc-j2': _route('gtmc-j2', _track(6.4825, 45.6381)),
};

PlaceDetailDto _place(String id, double lon, double lat, {required bool end}) =>
    PlaceDetailDto(
      id: id,
      name: end ? 'Arêches' : 'Beaufort',
      startPlace: !end,
      endPlace: end,
      geometry: GeoJsonPoint(
        type: GeoJsonPointTypeType.point,
        coordinates: <double>[lon, lat],
      ),
    );

final TripDto _trip = fixtureTrip(
  stages: <TripStageDto>[
    fixtureStage(
      index: 1,
      route: fixtureStageRoute(),
    ).copyWith(startPlace: _place('p1', 6.5723, 45.7180, end: false)),
    fixtureStage(
      index: 2,
      route: fixtureStageRoute(slug: 'gtmc-j2', name: 'GTMC J2'),
    ).copyWith(endPlace: _place('p2', 6.5856, 45.6878, end: true)),
  ],
);

const String _styleUrl = 'https://tiles.example/route.json';
const String _styleUrlFr = 'https://tiles.example/route-fr.json';
const String _styleUrlEn = 'https://tiles.example/route-en.json';

const ConfigDto _config = ConfigDto(
  webAuthnRpId: 'localhost',
  appName: 'Pédalons',
  singleTeam: false,
  enableGpxPlanner: true,
  mapStyles: <MapStyleDto>[
    MapStyleDto(
      id: 'route',
      label: 'Route',
      group: 'vector',
      url: _styleUrl,
      hillshade: 'FULL',
      labels: <MapStyleLabelsDto>[
        MapStyleLabelsDto(language: 'fr', url: _styleUrlFr),
        MapStyleLabelsDto(language: 'en', url: _styleUrlEn),
      ],
    ),
  ],
  tileServerBaseUrl: 'https://tiles.example',
  defaultCenter: MapCenterDto(lat: 46.6, lon: 2.5, zoom: 5),
  gpsAutoSyncEnabled: false,
);

/// iPad Pro 13" (M4), portrait : 2064 × 2752 px à DPR 2, la capture fautive.
const Size _iPadPro13 = Size(1032, 1376);

void main() {
  setUp(() => TripMap.debugSkipNativeMap = true);
  tearDown(() => TripMap.debugSkipNativeMap = false);

  const TripKey key = TripKey(
    teamSlug: 'vc-du-lac-d-annecy',
    tripSlug: 'week-end-dans-le-beaufortain',
  );

  Future<PdlMap> pump(WidgetTester tester, String language) async {
    // Le fichier se lit au disque : hors du temps simulé du test.
    await tester.runAsync(() => loadTestTranslations(languageCode: language));
    tester.view.devicePixelRatio = 2;
    tester.view.physicalSize = _iPadPro13 * 2;
    addTearDown(tester.view.reset);
    final ProviderContainer container = ProviderContainer(
      overrides: [
        appConfigProvider.overrideWith((Ref ref) async => _config),
        mapLabelLanguageProvider.overrideWith(() => _Language(language)),
        // La résolution réelle du fond, dans la langue du test ; le fond
        // choisi (préférences de l'appareil) n'existe pas ici.
        mapStyleProvider.overrideWith(
          (Ref ref, Brightness b) => AsyncValue<ResolvedMapStyle?>.data(
            resolveMapStyle(
              _config.mapStyles,
              null,
              b,
              language: ref.watch(mapLabelLanguageProvider),
            ),
          ),
        ),
        routeRepositoryProvider.overrideWithValue(_Routes()),
        tripDetailProvider.overrideWith((Ref ref, TripKey k) async => _trip),
        // Pas de prévision : la carte reste sur « Étapes ».
        tripWeatherProvider.overrideWith(
          (Ref ref, TripKey k) => Completer<TripWeatherDto>().future,
        ),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          locale: Locale(language),
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: ListView(
              children: <Widget>[
                TripMap(
                  tripKey: key,
                  trip: _trip,
                  selectedStageId: null,
                  onSelect: (String _) {},
                ),
              ],
            ),
          ),
        ),
      ),
    );
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(tester.takeException(), isNull);
    return tester.widget<TripMapProbe>(find.byType(TripMapProbe)).map;
  }

  testWidgets('fr, iPad Pro 13" : le fond français, l\'emprise servie, un '
      'tracé par étape, le départ et l\'arrivée', (WidgetTester tester) async {
    final PdlMap map = await pump(tester, 'fr');

    expect(tester.getSize(find.byType(TripMapProbe)).width, _iPadPro13.width);
    expect(map.styleUrl, _styleUrlFr);
    expect(_box(map.fitBox), '6.3912 45.5104 6.7387 45.7801');
    expect(map.tracks.map((PdlMapTrack t) => t.id), <String>['s1', 's2']);
    // Les sommets arrivent tels que servis, en `double`, sans passer par
    // aucun formatage.
    expect(map.tracks.first.lines.single.first.take(2), <double>[
      6.3912,
      45.5104,
    ]);
    expect((map.start!.lon, map.start!.lat), (6.5723, 45.7180));
    expect((map.end!.lon, map.end!.lat), (6.5856, 45.6878));
  });

  testWidgets('fr et en : la même carte, seule l\'URL du fond change', (
    WidgetTester tester,
  ) async {
    final PdlMap fr = await pump(tester, 'fr');
    final _Seen seenFr = _Seen.of(fr);
    final PdlMap en = await pump(tester, 'en');
    final _Seen seenEn = _Seen.of(en);
    await tester.runAsync(loadTestTranslations);

    expect(en.styleUrl, _styleUrlEn);
    expect(seenEn, seenFr);
  });
}

String _box(PdlMapBox? b) =>
    b == null ? 'aucune' : '${b.minLon} ${b.minLat} ${b.maxLon} ${b.maxLat}';

class _Language extends MapLabelLanguageNotifier {
  _Language(this.language);

  final String language;

  @override
  String build() => language;
}

/// Ce que `PdlMap` reçoit, hors URL du fond, sous une forme comparable.
class _Seen {
  _Seen.of(PdlMap map)
    : box = _box(map.fitBox),
      tracks = <String>[
        for (final PdlMapTrack t in map.tracks)
          '${t.id} ${t.color} ${t.dashed} ${t.lines}',
      ],
      start = '${map.start?.lon} ${map.start?.lat}',
      end = '${map.end?.lon} ${map.end?.lat}',
      kmMarkers = <String>[
        for (final PdlKmMarker m in map.kmMarkers) '${m.lon} ${m.lat}',
      ];

  final String box;
  final List<String> tracks;
  final String start;
  final String end;
  final List<String> kmMarkers;

  @override
  bool operator ==(Object other) =>
      other is _Seen &&
      other.box == box &&
      listEquals(other.tracks, tracks) &&
      other.start == start &&
      other.end == end &&
      listEquals(other.kmMarkers, kmMarkers);

  @override
  int get hashCode => Object.hash(box, start, end);

  @override
  String toString() => '_Seen($box, $tracks, $start, $end, $kmMarkers)';
}
