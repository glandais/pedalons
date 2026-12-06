import 'dart:math' as math;

import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';

import '../rides/ride_fixtures.dart';

/// Le port de `frontend/src/lib/weatherOnRoute.test.ts` (ledger `WEB-245`) :
/// les mêmes cas, les mêmes nombres.
void main() {
  /// Une trace de [km] kilomètres plein nord, un sommet tous les [step]
  /// mètres.
  List<List<double>> track(
    int km,
    double step,
    double fromLat, [
    double startDist = 0,
  ]) => <List<double>>[
    for (int i = 0; i <= (km * 1000 / step).round(); i++)
      <double>[5, fromLat + i * step / 111195, 300, startDist + i * step],
  ];

  WeatherCheckpointDto forecastAt(
    double distance,
    double direction, [
    double speed = 15,
  ]) => WeatherCheckpointDto(
    indexField: 0,
    kind: 'EN_ROUTE',
    distance: distance,
    time: '2099-07-29T19:30:00Z',
    weather: fixtureConditions(windSpeed: speed, windDirection: direction),
  );

  group('pointRelativeWinds', () {
    test('l’alignement suit la direction du vent', () {
      final List<List<double>> line = track(2, 500, 45);
      double first(double dir) => pointRelativeWinds(
        <List<List<double>>>[line],
        <WeatherCheckpointDto>[forecastAt(0, dir)],
      )[0][0]!.alignment;
      expect(first(180), closeTo(1, 0.005));
      expect(first(0), closeTo(-1, 0.005));
      expect(first(90), closeTo(0, 0.005));
    });

    test('le vent tourne entre deux points : l’alignement décroît', () {
      final List<PointWind?> winds = pointRelativeWinds(
        <List<List<double>>>[track(20, 5000, 45)],
        <WeatherCheckpointDto>[forecastAt(0, 180), forecastAt(20000, 270)],
      )[0];
      final double a0 = winds[0]!.alignment;
      final double a1 = winds[1]!.alignment;
      final double a2 = winds[2]!.alignment;
      final double a3 = winds[3]!.alignment;
      expect(a0, greaterThan(a1));
      expect(a1, greaterThan(a2));
      expect(a2, greaterThan(a3));
      expect(winds[4]!.alignment, closeTo(a3, 0.005));
    });

    test('la direction et la vitesse s’interpolent à part', () {
      final PointWind w = pointRelativeWinds(
        <List<List<double>>>[track(20, 10000, 45)],
        <WeatherCheckpointDto>[
          forecastAt(0, 180, 10),
          forecastAt(20000, 270, 30),
        ],
      )[0][0]!;
      expect(
        w.alignment,
        closeTo(7.5 / math.sqrt(7.5 * 7.5 + 7.5 * 7.5), 0.005),
      );
      expect(w.speed, closeTo(15, 0.005));
    });

    test('deux vents opposés : sans direction, null ; sinon pleine face', () {
      expect(
        pointRelativeWinds(
          <List<List<double>>>[track(20, 20000, 45)],
          <WeatherCheckpointDto>[forecastAt(0, 90), forecastAt(20000, 270)],
        )[0][0],
        isNull,
      );
      final PointWind w = pointRelativeWinds(
        <List<List<double>>>[track(20, 10000, 45)],
        <WeatherCheckpointDto>[forecastAt(0, 0), forecastAt(20000, 180)],
      )[0][0]!;
      expect(w.alignment, closeTo(-1, 0.005));
      expect(w.speed, closeTo(15, 0.005));
    });

    test('deux traces : les distances sont chaînées', () {
      final List<List<PointWind?>> winds = pointRelativeWinds(
        <List<List<double>>>[track(20, 5000, 45), track(20, 5000, 45.5)],
        <WeatherCheckpointDto>[
          forecastAt(0, 180),
          forecastAt(19999, 180),
          forecastAt(20000, 0),
          forecastAt(40000, 0),
        ],
      );
      for (final PointWind? w in winds[0]) {
        expect(w!.alignment, closeTo(1, 0.005));
      }
      for (final PointWind? w in winds[1]) {
        expect(w!.alignment, closeTo(-1, 0.005));
      }
    });

    test('inconnu : sans prévision, ou par temps calme', () {
      final List<List<double>> line = track(1, 500, 45);
      expect(
        pointRelativeWinds(<List<List<double>>>[
          line,
        ], const <WeatherCheckpointDto>[]),
        <List<PointWind?>>[
          <PointWind?>[null, null, null],
        ],
      );
      expect(
        pointRelativeWinds(
          <List<List<double>>>[line],
          <WeatherCheckpointDto>[forecastAt(0, 0, 0)],
        ),
        <List<PointWind?>>[
          <PointWind?>[null, null, null],
        ],
      );
    });
  });

  group('windIntensity', () {
    test('sous 5 km/h le long de la route : nul', () {
      expect(windIntensity(const PointWind(alignment: -1, speed: 4)), 0);
    });

    test('30 km/h et plus : plein, de face ou dans le dos', () {
      expect(windIntensity(const PointWind(alignment: 1, speed: 30)), 1);
      expect(windIntensity(const PointWind(alignment: -1, speed: 60)), -1);
    });

    test('entre les deux : adouci par le gamma', () {
      expect(
        windIntensity(const PointWind(alignment: 0.5, speed: 40)),
        closeTo(math.pow(0.6, 0.7), 1e-9),
      );
      expect(
        windIntensity(const PointWind(alignment: 0.5, speed: 40)),
        closeTo(0.6993681904144294, 1e-12),
      );
    });

    test('de travers : nul', () {
      expect(windIntensity(const PointWind(alignment: 0, speed: 50)), 0);
    });
  });

  group('windSectorOf', () {
    WindSector at(double deg) => windSectorOf(math.cos(deg * math.pi / 180));

    test('les cinq secteurs de 45°', () {
      expect(at(0), WindSector.tail);
      expect(at(22), WindSector.tail);
      expect(at(23), WindSector.quarterTail);
      expect(at(45), WindSector.quarterTail);
      for (final double d in <double>[68, 90, 112]) {
        expect(at(d), WindSector.cross);
      }
      expect(at(113), WindSector.quarterHead);
      expect(at(135), WindSector.quarterHead);
      expect(at(158), WindSector.head);
      expect(at(180), WindSector.head);
    });
  });
}
