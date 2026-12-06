import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/elevation/elevation_samples.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/features/routes/domain/route_difficulty.dart';
import 'package:pedalons/features/routes/domain/route_elevation_builder.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';
import 'package:pedalons/features/routes/domain/track_wind_bars.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_surface_section.dart';

import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';

/// Le vent sous le profil (ledger `MOB-106`, `WEB-245`, `WEB-247`) : une
/// valeur par segment des lignes brutes (distance chaînée sans saut), puis la
/// moyenne par barre du profil (qui compte le saut entre deux traces) — sans
/// conversion de distance.

/// Une trace de [km] kilomètres plein nord, un sommet par kilomètre, `M`
/// repartant de zéro.
TrackDto _northbound(int km, {double lon = 5}) => TrackDto(
  line: GeoJsonLineString(
    type: GeoJsonLineStringTypeType.lineString,
    coordinates: <List<double>>[
      for (int i = 0; i <= km; i++)
        <double>[lon, 45 + i * 0.009, 300, i * 1000.0],
    ],
  ),
  climbs: const <ClimbDto>[],
);

WeatherCheckpointDto _forecast(double distance, double direction) =>
    WeatherCheckpointDto(
      indexField: 0,
      kind: 'EN_ROUTE',
      distance: distance,
      time: '2099-07-29T19:30:00Z',
      weather: fixtureConditions(windSpeed: 30, windDirection: direction),
    );

/// Un vent de 30 km/h : dans le dos sur les 10 premiers km chaînés, de face
/// ensuite (le parcours monte plein nord).
WeatherLegDto _leg(List<WeatherCheckpointDto> checkpoints) =>
    fixtureLeg().copyWith(checkpoints: checkpoints);

final List<WeatherCheckpointDto> _tailThenHead = <WeatherCheckpointDto>[
  _forecast(0, 180),
  _forecast(9999, 180),
  _forecast(10000, 0),
  _forecast(20000, 0),
];

void main() {
  setUpAll(loadTestTranslations);

  test('deux traces : la bande de la seconde est sous ses barres, '
      'le pont entre elles inconnu', () {
    // La seconde trace commence ~55 km à l'est : le profil compte ce saut,
    // les distances du vent non (dos sur 0–10 km, face sur 10–20 km).
    final List<TrackDto> tracks = <TrackDto>[
      _northbound(10),
      _northbound(10, lon: 5.7),
    ];
    final ElevationSamples samples = elevationSamplesFromLines(
      tracks.map((TrackDto t) => t.line.coordinates),
      targetBars: 200,
    )!;
    final double firstEnd = samples.points[10].distance;
    final double secondStart = samples.points[11].distance;
    expect(secondStart - firstEnd, greaterThan(50000));

    final WindBars bars = windBars(
      samples,
      tracks,
      _leg(_tailThenHead),
      palette: MapPalette.light,
    );

    expect(bars.coloring, WindColoring.wind);
    expect(bars.barColors, isNull);
    expect(bars.bandColors, same(bars.colors));
    expect(bars.winds, hasLength(samples.bars.length));
    expect(bars.colors, hasLength(samples.bars.length));
    for (int i = 0; i < samples.bars.length; i++) {
      final ElevationBar bar = samples.bars[i];
      if (bar.end <= firstEnd) {
        expect(bars.winds[i]!.alignment, closeTo(1, 1e-6), reason: 'barre $i');
        expect(bars.colors[i], MapPalette.light.wind(RelativeWind.tail));
      } else if (bar.start >= secondStart) {
        expect(bars.winds[i]!.alignment, closeTo(-1, 1e-6), reason: 'barre $i');
        expect(bars.colors[i], MapPalette.light.wind(RelativeWind.head));
      } else if (bar.start >= firstEnd && bar.end <= secondStart) {
        expect(bars.winds[i], isNull, reason: 'barre $i (pont)');
        expect(bars.colors[i], MapPalette.light.slopeNeutral);
      }
    }
    // L'info-bulle lit la barre sous le réticule.
    expect(
      windTip(samples, bars, secondStart + 5000)!.speed,
      closeTo(30, 1e-9),
    );
    expect(windTip(samples, bars, 5000)!.alignment, closeTo(1, 1e-6));
  });

  test('un vent inconnu — un bout sans prévision — prend le bleu neutre, '
      'jamais le gris', () {
    final List<TrackDto> tracks = <TrackDto>[_northbound(10)];
    final ElevationSamples samples = elevationSamplesFromLines(
      tracks.map((TrackDto t) => t.line.coordinates),
      targetBars: 10,
    )!;
    final WindBars bars = windBars(
      samples,
      tracks,
      _leg(<WeatherCheckpointDto>[
        _forecast(0, 180),
        const WeatherCheckpointDto(
          indexField: 1,
          kind: 'FINISH',
          distance: 10000,
          time: '2099-07-29T20:40:00Z',
        ),
      ]),
      palette: MapPalette.light,
    );

    expect(bars.winds, everyElement(isNull));
    expect(bars.colors, everyElement(MapPalette.light.slopeNeutral));
    expect(windTip(samples, bars, 8000), isNull);
  });

  test('Difficulté : les barres du profil, la bande absente', () {
    final List<TrackDto> tracks = <TrackDto>[_northbound(10)];
    final ElevationSamples samples = elevationSamplesFromLines(
      tracks.map((TrackDto t) => t.line.coordinates),
      targetBars: 10,
    )!;
    final WindBars bars = windBars(
      samples,
      tracks,
      _leg(<WeatherCheckpointDto>[_forecast(0, 0), _forecast(20000, 0)]),
      palette: MapPalette.light,
      coloring: WindColoring.difficulty,
    );

    expect(bars.bandColors, isNull);
    expect(bars.barColors, isNotNull);
    // Une route plate (300 m) dans 30 km/h de face.
    expect(
      bars.barColors![5],
      MapPalette.light.difficultyColor(
        difficultyOf(0, const PointWind(alignment: -1, speed: 30)),
      ),
    );
    // Le vent reste dit à l'info-bulle.
    expect(windTip(samples, bars, 5000)!.speed, closeTo(30, 1e-9));
  });

  test('la clé compare le leg par identité, et le mode de coloration', () {
    final WeatherLegDto leg = fixtureLeg();
    expect(
      WindBarsKey<String>('a', leg, tone: MapTone.light),
      WindBarsKey<String>('a', leg, tone: MapTone.light),
    );
    expect(
      WindBarsKey<String>('a', leg, tone: MapTone.light) ==
          WindBarsKey<String>('a', leg.copyWith(), tone: MapTone.light),
      isFalse,
    );
    expect(
      WindBarsKey<String>('a', leg, tone: MapTone.light) ==
          WindBarsKey<String>(
            'a',
            leg,
            tone: MapTone.light,
            coloring: WindColoring.difficulty,
          ),
      isFalse,
    );
  });

  test('l\'info-bulle dit le secteur et la vitesse', () {
    final List<TrackDto> tracks = <TrackDto>[_northbound(10)];
    final ElevationSamples samples = elevationSamplesFromLines(
      tracks.map((TrackDto t) => t.line.coordinates),
      targetBars: 10,
    )!;
    final WindBars bars = windBars(
      samples,
      tracks,
      _leg(<WeatherCheckpointDto>[_forecast(0, 0), _forecast(20000, 0)]),
      palette: MapPalette.light,
    );
    // L'espace avant l'unité est insécable.
    expect(
      windTipLabel(
        samples,
        bars,
        5000,
        UnitSystem.metric,
      ).replaceAll(RegExp(r'\s'), ' '),
      'Vent de face, 30 km/h',
    );
    final WindBars unknown = windBars(
      samples,
      tracks,
      _leg(const <WeatherCheckpointDto>[]),
      palette: MapPalette.light,
    );
    expect(
      windTipLabel(samples, unknown, 5000, UnitSystem.metric),
      'Vent inconnu',
    );
  });
}
