import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/features/routes/domain/route_elevation_builder.dart';
import 'package:pedalons/features/routes/domain/track_slope_colors.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/domain/track_wind_bars.dart';
import 'package:pedalons/features/routes/presentation/widgets/profile_tip.dart';

import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import 'route_fixtures.dart';

/// L'info-bulle du profil, ligne par ligne, comme au site (ledger `MOB-222`,
/// `ElevationChart.test.tsx`).

/// 10 km plein nord à 1 %, goudronnés jusqu'à 5 km, inconnus ensuite.
final List<TrackDto> _tracks = <TrackDto>[
  TrackDto(
    line: GeoJsonLineString(
      type: GeoJsonLineStringTypeType.lineString,
      coordinates: <List<double>>[
        for (int i = 0; i <= 10; i++)
          <double>[5, 45 + i * 0.009, 300.0 + i * 10, i * 1000.0],
      ],
    ),
    climbs: const <ClimbDto>[],
    surfaceState: 'READY',
    surfaces: const <SurfaceSpanDto>[
      SurfaceSpanDto(from: 0, to: 5000, surface: TrackSurface.paved),
      SurfaceSpanDto(from: 5000, to: 10000, surface: TrackSurface.unknown),
    ],
  ),
];

WindBars _wind(ElevationSamples samples, {bool known = true}) => windBars(
  samples,
  _tracks,
  fixtureLeg().copyWith(
    checkpoints: <WeatherCheckpointDto>[
      if (known)
        for (final double at in <double>[0, 10000])
          WeatherCheckpointDto(
            indexField: 0,
            kind: 'EN_ROUTE',
            distance: at,
            time: '2099-07-29T19:30:00Z',
            weather: fixtureConditions(windSpeed: 30, windDirection: 0),
          ),
    ],
  ),
  palette: MapPalette.light,
);

void main() {
  setUpAll(loadTestTranslations);

  final ElevationSamples samples = elevationSamplesFromLines(
    _tracks.map((TrackDto t) => t.line.coordinates),
    targetBars: 10,
  )!;
  final GradeBars grades = gradeBars(
    samples,
    _tracks,
    palette: MapPalette.light,
  );
  final List<TrackSurface?> surfaces = barSurfaces(samples, _tracks);

  List<String> lines(
    double at, {
    bool surface = true,
    WindBars? wind,
    bool windShown = false,
    List<WaypointDto> waypoints = const <WaypointDto>[],
  }) =>
      // Les espaces avant les unités sont insécables.
      profileTip(
            samples.readingAt(at)!,
            samples: samples,
            units: UnitSystem.metric,
            grades: grades,
            surfaces: surface ? surfaces : null,
            wind: wind,
            windShown: windShown,
            waypoints: waypoints,
          )
          .split('\n')
          .map((String l) => l.replaceAll(RegExp(r'\s'), ' '))
          .toList();

  test('distance, altitude et pente sur la première ligne ; rien d\'autre sans '
      'donnée', () {
    expect(lines(2500, surface: false), <String>['2,5 km · 325 m · 1,0 %']);
  });

  test('le revêtement sur la sienne, l\'inconnu en toutes lettres', () {
    expect(lines(2500)[1], 'Asphalte');
    expect(lines(7500)[1], 'Revêtement inconnu');
  });

  test('avec une prévision, le vent et la pente équivalente dans tous les '
      'modes', () {
    final List<String> tip = lines(2500, wind: _wind(samples));
    expect(tip, hasLength(4));
    expect(tip[2], 'Vent de face, 30 km/h');
    expect(tip[3], startsWith('Équivalent '));
    // 1 % dans 30 km/h de face se monte comme bien plus.
    final double equivalent = double.parse(
      RegExp(r'[\d,]+').firstMatch(tip[3])![0]!.replaceAll(',', '.'),
    );
    expect(equivalent, greaterThan(3));
  });

  test('un vent inconnu ne se dit qu\'en Météo et en Difficulté', () {
    final WindBars unknown = _wind(samples, known: false);
    expect(lines(2500, wind: unknown), hasLength(2));
    expect(lines(2500, wind: unknown, windShown: true).skip(1), <String>[
      'Asphalte',
      'Vent inconnu',
    ]);
  });

  test('le point du parcours à proximité, en dernier', () {
    final WaypointDto cafe = fixtureWaypoint(
      id: 'a',
      distance: 2520,
    ).copyWith(name: 'Café du Port', type: 'SUPPLY');
    expect(
      lines(2500, waypoints: <WaypointDto>[cafe]).last,
      'Ravitaillement : Café du Port',
    );
    expect(
      lines(2500, waypoints: <WaypointDto>[cafe.copyWith(name: '')]).last,
      'Ravitaillement',
    );
    expect(lines(4000, waypoints: <WaypointDto>[cafe]), hasLength(2));
  });

  test('une pente à peine négative n\'écrit pas « -0,0 % »', () {
    expect(AppFormatters.formatGrade(-0.01), AppFormatters.formatGrade(0));
  });
}
