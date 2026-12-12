import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/routes/domain/route_difficulty.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';

/// Le port de `frontend/src/lib/routeDifficulty.test.ts` (ledger `WEB-247`) :
/// les assertions du site, plus la parité à 1e-3 sur les valeurs du site
/// lui-même.
void main() {
  group('speedAt', () {
    test('la parité avec le site, en km/h', () {
      expect(speedAt(0) * 3.6, closeTo(34.128124, 1e-3));
      expect(speedAt(0.05) * 3.6, closeTo(14.600499, 1e-3));
      expect(speedAt(0.08) * 3.6, closeTo(9.861218, 1e-3));
      expect(speedAt(-0.03) * 3.6, closeTo(49.252583, 1e-3));
      expect(speedAt(0, head: 5) * 3.6, closeTo(23.923503, 1e-3));
      expect(speedAt(0, head: -5) * 3.6, closeTo(46.280364, 1e-3));
      expect(speedAt(0, cross: 5) * 3.6, closeTo(32.743900, 1e-3));
    });

    test('les ordres de grandeur du site', () {
      expect(speedAt(0) * 3.6, closeTo(34, 0.5));
      expect(speedAt(0.05) * 3.6, closeTo(14.6, 0.5));
      expect(speedAt(0.08) * 3.6, closeTo(9.9, 0.5));
      expect(speedAt(-0.03) * 3.6, closeTo(49, 0.5));
    });
  });

  group('equivalentGrade', () {
    test('rend la pente dont la vitesse vient', () {
      for (final double g in <double>[-0.03, 0, 0.03, 0.08]) {
        expect(equivalentGrade(speedAt(g)), closeTo(g * 100, 0.05));
      }
    });
  });

  group('difficultyOf', () {
    test('sans vent connu : la pente elle-même', () {
      expect(difficultyOf(0.05, null), closeTo(5, 1e-3));
    });

    test('un vent dans le dos adoucit, de face durcit', () {
      final double behind = difficultyOf(
        0.05,
        const PointWind(alignment: 1, speed: 24),
      );
      expect(behind, closeTo(4.553231, 1e-3));
      expect(behind, lessThan(5));

      final double face = difficultyOf(
        0,
        const PointWind(alignment: -1, speed: 24),
      );
      expect(face, closeTo(2.106354, 1e-3));
      expect(face, greaterThan(1.5));
      expect(face, closeTo(2.1, 0.5));

      final double easy = difficultyOf(
        0,
        const PointWind(alignment: 1, speed: 24),
      );
      expect(easy, closeTo(-2.385029, 1e-3));
      expect(easy, lessThan(-1.5));
    });

    test('la parité avec le site sur d’autres cas', () {
      expect(
        difficultyOf(0.05, const PointWind(alignment: 1, speed: 18)),
        closeTo(4.573772, 1e-3),
      );
      expect(
        difficultyOf(0, const PointWind(alignment: -1, speed: 29)),
        closeTo(2.548756, 1e-3),
      );
      expect(
        difficultyOf(0, const PointWind(alignment: 0, speed: 40)),
        closeTo(0.666898, 1e-3),
      );
      expect(
        difficultyOf(-0.05, const PointWind(alignment: 0.5, speed: 20)),
        closeTo(-6.475607, 1e-3),
      );
    });
  });

  group('smoothedGrades', () {
    test('une pente de 5 % sur 10 km : lisse malgré un pic d’altitude', () {
      final List<List<double>> line = <List<double>>[
        for (int i = 0; i <= 100; i++)
          <double>[0, i * 0.0001, i * 0.5 + (i == 50 ? 3 : 0), i * 10.0],
      ];
      final List<double?> grades = smoothedGrades(<List<List<double>>>[
        line,
      ])[0];
      for (final int i in <int>[0, 49, 50, 99, 100]) {
        expect(grades[i], closeTo(0.05, 1e-9), reason: '$i');
      }
    });

    test('sans altitude : inconnue', () {
      final List<double?> grades = smoothedGrades(<List<List<double>>>[
        <List<double>>[
          <double>[0, 0],
          <double>[0, 0.001],
        ],
      ])[0];
      expect(grades, <double?>[null, null]);
    });
  });

  group('pointDifficulties', () {
    // 1 km à 5 %, un point tous les 100 m.
    final List<List<double>> line = <List<double>>[
      for (int i = 0; i <= 10; i++) <double>[0, i * 0.001, i * 5.0, i * 100.0],
    ];
    final List<List<List<double>>> lines = <List<List<double>>>[line];

    test('lit ensemble la pente et le vent de chaque point', () {
      const PointWind wind = PointWind(alignment: -1, speed: 24);
      final List<double?> values = pointDifficulties(lines, <List<PointWind?>>[
        <PointWind?>[for (final _ in line) wind],
      ])[0];
      final List<double?> grades = smoothedGrades(lines)[0];
      for (int i = 0; i < values.length; i++) {
        expect(values[i], difficultyOf(grades[i]!, wind), reason: '$i');
      }
    });

    test(
      'ne sait rien là où le vent est inconnu, plutôt que d’y mettre la pente',
      () {
        const PointWind wind = PointWind(alignment: 1, speed: 24);
        final List<double?> values = pointDifficulties(
          lines,
          <List<PointWind?>>[
            <PointWind?>[
              for (int i = 0; i < line.length; i++) i < 5 ? wind : null,
            ],
          ],
        )[0];
        expect(
          <bool>[for (final double? v in values) v != null],
          <bool>[for (int i = 0; i < line.length; i++) i < 5],
        );
      },
    );
  });
}
