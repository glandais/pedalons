import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_cursor_controller.dart';

/// Un parcours à deux pistes **séparées d'un saut** (ledger `MOB-265`) : 10 km
/// plein nord depuis 45°, puis 10 km depuis 46° — une centaine de kilomètres
/// plus loin, que la distance chaînée ne compte pas et que l'index du réticule
/// compte. La seule montée va de 2 à 4 km de la seconde piste.
TrackDto _track(double lat0, List<ClimbDto> climbs) => TrackDto(
  line: GeoJsonLineString(
    type: GeoJsonLineStringTypeType.lineString,
    coordinates: <List<double>>[
      for (int i = 0; i <= 10; i++)
        <double>[5, lat0 + i * 0.009, 100.0 + i * 20, i * 1000.0],
    ],
  ),
  climbs: climbs,
);

List<TrackDto> twoTracks() => <TrackDto>[
  _track(45, const <ClimbDto>[]),
  _track(46, const <ClimbDto>[
    ClimbDto(
      startDistance: 2000,
      endDistance: 4000,
      elevationGain: 40,
      averageGradient: 2,
      maxGradient: 3,
      parts: <ClimbPartDto>[],
      name: 'Col de la seconde piste',
    ),
  ]),
];

RouteDetailDto twoTrackRoute(RouteDetailDto route) =>
    route.copyWith(distance: 20000, tracks: twoTracks());

/// 10 km de la première piste, saut nul, puis 2 et 4 km de la seconde.
final RegExp kTwoTrackClimbRange = RegExp(r'^du 12,0\skm au 14,0\skm$');

/// Le réticule est **sur la carte** au pied de la montée, pas au km du libellé.
void expectAtTwoTrackClimbFoot(RouteCursorController cursor) {
  final position = cursor.positionFor(cursor.distance.value)!;
  expect(position.lon, closeTo(5, 1e-9));
  expect(position.lat, closeTo(46 + 2 * 0.009, 1e-6));
}
