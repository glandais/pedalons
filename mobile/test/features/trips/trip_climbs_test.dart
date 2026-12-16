import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/trips/domain/trip_climbs.dart';

import '../routes/route_fixtures.dart';
import 'trip_fixtures.dart';

/// Les chiffres de « Cols et montées du voyage » (ledger `MOB-266`).
void main() {
  ClimbDto climb(int gain, {String? name}) => ClimbDto(
    startDistance: 0,
    endDistance: 1000,
    elevationGain: gain,
    averageGradient: 5,
    maxGradient: 7,
    name: name,
    parts: const <ClimbPartDto>[],
  );

  RouteDetailDto route(String slug, List<List<ClimbDto>> perTrack) =>
      fixtureRouteDetail(
        slug: slug,
        tracks: <TrackDto>[
          for (final List<ClimbDto> climbs in perTrack)
            TrackDto(
              line: GeoJsonLineString(
                type: GeoJsonLineStringTypeType.lineString,
                coordinates: <List<double>>[
                  for (int i = 0; i <= 3; i++)
                    <double>[5, 45 + i * 0.009, 300, i * 1000.0],
                ],
              ),
              climbs: climbs,
            ),
        ],
      );

  TripStageDto stage(int i, String? slug) => fixtureStage(
    index: i,
    route: slug == null ? null : fixtureStageRoute(slug: slug),
  );

  test('somme des dénivelés des montées, pas les D+ des étapes', () {
    final stages = <TripStageDto>[stage(1, 'a'), stage(2, 'b')];
    final summary = tripClimbSummary(stages, <String, RouteDetailDto>{
      'a': route('a', <List<ClimbDto>>[
        <ClimbDto>[climb(100, name: 'Col A'), climb(50)],
      ]),
      'b': route('b', <List<ClimbDto>>[
        <ClimbDto>[climb(200)],
        <ClimbDto>[climb(25, name: 'Col B')],
      ]),
    });
    expect(summary.climbs, 4);
    expect(summary.named, 2);
    expect(summary.gain, 375);
  });

  test('étapes sans parcours ou sans géométrie chargée : exclues', () {
    final stages = <TripStageDto>[
      stage(1, null),
      stage(2, 'absent'),
      stage(3, 'a'),
    ];
    final summary = tripClimbSummary(stages, <String, RouteDetailDto>{
      'a': route('a', <List<ClimbDto>>[
        <ClimbDto>[climb(80)],
      ]),
    });
    expect(summary, (climbs: 1, named: 0, gain: 80.0));
  });

  test('aucune montée : tout à zéro', () {
    final summary = tripClimbSummary(
      <TripStageDto>[stage(1, 'a')],
      <String, RouteDetailDto>{
        'a': route('a', <List<ClimbDto>>[<ClimbDto>[]]),
      },
    );
    expect(summary, (climbs: 0, named: 0, gain: 0.0));
  });

  test('deux étapes sur un même parcours comptent chacune ses montées', () {
    final summary = tripClimbSummary(
      <TripStageDto>[stage(1, 'a'), stage(2, 'a')],
      <String, RouteDetailDto>{
        'a': route('a', <List<ClimbDto>>[
          <ClimbDto>[climb(100)],
        ]),
      },
    );
    expect(summary.climbs, 2);
    expect(summary.gain, 200);
  });
}
