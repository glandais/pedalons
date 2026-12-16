import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/routes/domain/climb_sections.dart';
import 'package:pedalons/features/routes/domain/route_climbs.dart';

/// Le détail d'une montée (docs/LEDGER_*.md MOB-264, plan §3) : les mêmes cas
/// chiffrés, avec les mêmes valeurs, qu'au site (`climbSections.test.ts`).
ClimbPartDto part(num from, num to, num grade) => ClimbPartDto(
  startDistance: from.toInt(),
  endDistance: to.toInt(),
  elevationGain: (grade * (to - from) / 100).round(),
  grade: grade,
);

ClimbDto climb(int s, int e, List<ClimbPartDto> parts, {num average = 6}) =>
    ClimbDto(
      startDistance: s,
      endDistance: e,
      elevationGain: 100,
      averageGradient: average,
      maxGradient: 10,
      parts: parts,
    );

void expectSections(
  List<ClimbSection> actual,
  List<(double, double, double)> expected,
) {
  expect(actual, hasLength(expected.length));
  for (int i = 0; i < expected.length; i++) {
    expect(actual[i].from, expected[i].$1, reason: 'from #$i');
    expect(actual[i].to, expected[i].$2, reason: 'to #$i');
    expect(actual[i].grade, closeTo(expected[i].$3, 1e-4), reason: 'grade #$i');
  }
}

void main() {
  final ClimbDto t1 = climb(10000, 12000, <ClimbPartDto>[
    part(10000, 10120, 4),
    part(10120, 10200, 6),
    part(10200, 10350, 8),
    part(10350, 11000, 7),
    part(11000, 11100, 10),
    part(11100, 11900, 6.5),
    part(11900, 12000, 3),
  ]);

  group('climbSections', () {
    test('T1 : regroupement puis orphelines', () {
      final List<ClimbSection> sections = climbSections(t1);
      expectSections(sections, <(double, double, double)>[
        (10000, 10200, 4.8),
        (10200, 11100, 7.5),
        (11100, 12000, 6.1111),
      ]);
      expect(sections.map((ClimbSection s) => roundGrade(s.grade)), <int>[
        5,
        8,
        6,
      ]);
    });

    test('T2 : une orpheline au pied', () {
      final List<ClimbSection> sections = climbSections(
        climb(0, 1000, <ClimbPartDto>[part(0, 100, 5), part(100, 1000, 7)]),
      );
      expectSections(sections, <(double, double, double)>[(0, 1000, 6.8)]);
      expect(roundGrade(sections.single.grade), 7);
    });

    test('T3 : longue montée, seize tranches à 7 %', () {
      final List<ClimbPartDto> parts = <ClimbPartDto>[
        for (int i = 0; i < 33; i++) part(i * 300, (i + 1) * 300, 7),
        part(9900, 10000, 7),
      ];
      final List<ClimbSection> sections = climbSections(climb(0, 10000, parts));
      expect(sections, hasLength(16));
      for (int i = 0; i < 15; i++) {
        expect(sections[i].from, i * 600);
        expect(sections[i].to, (i + 1) * 600);
      }
      expect(sections.last.from, 9000);
      expect(sections.last.to, 10000);
      expect(
        sections.map((ClimbSection s) => roundGrade(s.grade)).toSet(),
        <int>{7},
      );
    });

    test('T4 : sans parts, une tranche à la pente moyenne', () {
      final List<ClimbSection> sections = climbSections(
        climb(2000, 2800, const <ClimbPartDto>[], average: 5.4),
      );
      expectSections(sections, <(double, double, double)>[(2000, 2800, 5.4)]);
      expect(roundGrade(sections.single.grade), 5);
    });

    test('T5 : les parts sont rognées à la montée', () {
      final List<ClimbSection> sections = climbSections(
        climb(1000, 1600, <ClimbPartDto>[
          part(900, 1100, 4),
          part(1100, 1600, 6),
          part(1600, 1700, 9),
        ]),
      );
      expectSections(sections, <(double, double, double)>[
        (1000, 1600, 5.6667),
      ]);
      expect(roundGrade(sections.single.grade), 6);
    });

    test('des parts dans le désordre sont triées', () {
      final List<ClimbSection> sections = climbSections(
        climb(0, 1000, <ClimbPartDto>[part(500, 1000, 8), part(0, 500, 4)]),
      );
      expectSections(sections, <(double, double, double)>[
        (0, 500, 4),
        (500, 1000, 8),
      ]);
    });
  });

  test('T6 : arrondis, moitiés vers le haut, -0 écrit 0', () {
    expect(roundGrade(7.5), 8);
    expect(roundGrade(6.4999), 6);
    expect(roundGrade(-0.4), 0);
    expect(roundGrade(-0.4).toString(), '0');
    expect(roundGrade(-2.5), -2);
    expect(roundGrade(0.5), 1);
  });

  group('steepRamps', () {
    final List<ClimbSection> t1Sections = climbSections(t1);

    /// Des points tous les 50 m de [from] à [to] ; `g` par début de tronçon.
    ({List<double> d, List<double?> g}) profile(
      double from,
      double to,
      double? Function(double start) g,
    ) {
      final List<double> d = <double>[
        for (double m = from; m <= to; m += 50) m,
      ];
      return (d: d, g: <double?>[for (final double m in d) g(m)]);
    }

    double? r1(double m) {
      if (m == 9950) return 15;
      if (m >= 10000 && m <= 10150) return 5;
      if (m >= 10200 && m <= 10450) return 7;
      if (m == 10500) return 11;
      if (m == 10550) return 12;
      if (m == 10600) return 10.6;
      if (m >= 10650 && m <= 11050) return 7;
      if (m == 11100 || m == 11150) return 6;
      if (m == 11200) return 9.5;
      if (m >= 11250 && m <= 11550) return 6;
      if (m == 11600) return 9.2;
      if (m == 11650) return 9.4;
      return 5;
    }

    test('R1 : deux passages, celui de 50 m est écarté', () {
      final p = profile(9950, 12000, r1);
      final List<SteepRamp> ramps = steepRamps(
        p.d,
        p.g,
        t1Sections,
        10000,
        12000,
      );
      expect(ramps, <SteepRamp>[
        const SteepRamp(start: 10500, end: 10650, maxGrade: 12, at: 10575),
        const SteepRamp(start: 11600, end: 11700, maxGrade: 9.4, at: 11675),
      ]);
      expect(roundGrade(ramps.first.maxGrade), 12);
      expect(roundGrade(ramps.last.maxGrade), 9);
    });

    test(
      'R2 : le plancher de 6 % écarte un 5,5 % dans une tranche à 1,5 %',
      () {
        final p = profile(
          0,
          1000,
          (double m) => m >= 200 && m < 400 ? 5.5 : 1.5,
        );
        final List<SteepRamp> ramps = steepRamps(
          p.d,
          p.g,
          const <ClimbSection>[ClimbSection(from: 0, to: 1000, grade: 1.5)],
          0,
          1000,
        );
        expect(ramps, isEmpty);
      },
    );

    test('R3 : une pente inconnue coupe le passage', () {
      final p = profile(9950, 12000, (double m) => m == 11650 ? null : r1(m));
      final List<SteepRamp> ramps = steepRamps(
        p.d,
        p.g,
        t1Sections,
        10000,
        12000,
      );
      expect(ramps, hasLength(1));
      expect(ramps.single.start, 10500);
      expect(ramps.single.end, 10650);
    });

    test('R4 : au plus trois passages, les plus marqués', () {
      final p = profile(0, 2000, (double m) {
        if (m >= 100 && m < 250) return 8;
        if (m >= 500 && m < 650) return 9;
        if (m >= 900 && m < 1050) return 10;
        if (m >= 1300 && m < 1450) return 7.5;
        return 4;
      });
      final List<SteepRamp> ramps = steepRamps(
        p.d,
        p.g,
        const <ClimbSection>[ClimbSection(from: 0, to: 2000, grade: 4)],
        0,
        2000,
      );
      expect(ramps.map((SteepRamp r) => r.start), <double>[100, 500, 900]);
      expect(ramps.map((SteepRamp r) => r.end), <double>[250, 650, 1050]);
    });
  });

  group('points de la montée', () {
    // Un tracé tous les 100 m, qui monte d'un mètre par point.
    final List<List<double>> line = <List<double>>[
      for (int i = 0; i <= 10; i++)
        <double>[5 + i * 0.001, 45, 100.0 + i, i * 100.0],
    ];

    test('pointAtMeasure interpole, bornes comprises', () {
      final List<double> mid = pointAtMeasure(line, 250)!;
      expect(mid[0], closeTo(5.0025, 1e-9));
      expect(mid.sublist(1), <double>[45, 102.5, 250]);
      expect(pointAtMeasure(line, -10)![3], 0);
      expect(pointAtMeasure(line, 5000)![3], 1000);
      expect(pointAtMeasure(const <List<double>>[], 0), isNull);
    });

    test('elevationAtMeasure et climbPoints', () {
      expect(elevationAtMeasure(line, 150), 101.5);
      final List<List<double>> pts = climbPoints(line, 150, 450);
      expect(pts.first[3], 150);
      expect(pts.last[3], 450);
      expect(pts.map((List<double> p) => p[3]), <double>[
        150,
        200,
        300,
        400,
        450,
      ]);
    });

    test('sans mesure ni altitude : rien', () {
      final List<List<double>> flat = <List<double>>[
        <double>[5, 45],
        <double>[5.1, 45],
      ];
      expect(climbPoints(flat, 0, 100), isEmpty);
      expect(elevationAtMeasure(flat, 0), isNull);
    });
  });

  test('routeClimbRefs numérote les montées de toutes les pistes', () {
    TrackDto track(List<ClimbDto> climbs) => TrackDto(
      line: GeoJsonLineString(
        type: GeoJsonLineStringTypeType.lineString,
        coordinates: const <List<double>>[],
      ),
      climbs: climbs,
    );
    final ClimbDto a = climb(0, 100, const <ClimbPartDto>[]);
    final ClimbDto b = climb(100, 200, const <ClimbPartDto>[]);
    final ClimbDto c = climb(0, 300, const <ClimbPartDto>[]);
    final List<RouteClimbRef> refs = routeClimbRefs(<TrackDto>[
      track(<ClimbDto>[a, b]),
      track(const <ClimbDto>[]),
      track(<ClimbDto>[c]),
    ]);
    expect(refs.map((RouteClimbRef r) => r.number), <int>[1, 2, 3]);
    expect(refs.map((RouteClimbRef r) => r.trackIndex), <int>[0, 0, 2]);
    expect(refs.map((RouteClimbRef r) => r.climb), <ClimbDto>[a, b, c]);
  });
}
