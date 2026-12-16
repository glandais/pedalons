import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../../core/theme/oklab.dart' show jsRound;

/// Le détail d'une montée : ses tranches, ses passages raides, les points de
/// son tracé (docs/LEDGER_*.md MOB-264, plan `2026-12-16-detail-des-montees.md`
/// §3). Le même algorithme, les mêmes noms et les mêmes cas chiffrés que le site
/// (`frontend/src/lib/climbSections.ts`).
///
/// Toutes les distances sont des mètres dans le repère de la mesure `M`
/// (`point[3]`) du tracé qui porte la montée — celui de
/// `ClimbDto.startDistance` / `endDistance` ; les pentes sont en %.

/// Une tranche du profil d'une montée : une pente moyenne sur un intervalle.
@immutable
class ClimbSection {
  const ClimbSection({
    required this.from,
    required this.to,
    required this.grade,
  });

  final double from;
  final double to;

  /// Pente moyenne de la tranche, en %, **avant** arrondi.
  final double grade;

  double get length => to - from;

  @override
  bool operator ==(Object other) =>
      other is ClimbSection &&
      other.from == from &&
      other.to == to &&
      other.grade == grade;

  @override
  int get hashCode => Object.hash(from, to, grade);

  @override
  String toString() => 'ClimbSection($from–$to, $grade %)';
}

/// Un passage nettement plus raide que sa tranche.
@immutable
class SteepRamp {
  const SteepRamp({
    required this.start,
    required this.end,
    required this.maxGrade,
    required this.at,
  });

  final double start;
  final double end;

  /// La pente lissée la plus forte du passage, en %.
  final double maxGrade;

  /// Où elle se lit, en mètres.
  final double at;

  double get length => end - start;

  @override
  bool operator ==(Object other) =>
      other is SteepRamp &&
      other.start == start &&
      other.end == end &&
      other.maxGrade == maxGrade &&
      other.at == at;

  @override
  int get hashCode => Object.hash(start, end, maxGrade, at);

  @override
  String toString() => 'SteepRamp($start–$end, $maxGrade %, à $at)';
}

/// Une tranche ne descend pas sous 200 m, ni sous le vingtième de la montée.
const double kClimbSectionMinFloor = 200;
const double kClimbSectionMinShare = 1 / 20;

/// Une tranche en accumulation ne dépasse pas 500 m, ni 2,5 fois le minimum.
const double kClimbSectionMaxFloor = 500;
const double kClimbSectionMaxFactor = 2.5;

/// Un passage est raide à 3 points au-dessus de sa tranche **et** à 6 % au
/// moins, sur 100 m au moins ; on en garde trois.
const double kSteepExcess = 3;
const double kSteepFloor = 6;
const double kSteepLength = 100;
const int kSteepCount = 3;

/// L'entier le plus proche, moitiés vers le haut (`Math.round` du site) ; `-0`
/// devient `0`.
int roundGrade(double grade) {
  final int rounded = jsRound(grade).toInt();
  return rounded == 0 ? 0 : rounded;
}

ClimbSection _merge(ClimbSection a, ClimbSection b) => ClimbSection(
  from: a.from,
  to: b.to,
  grade: (a.grade * a.length + b.grade * b.length) / (a.length + b.length),
);

/// Les tranches de [climb] (plan §3.1).
List<ClimbSection> climbSections(ClimbDto climb) {
  final double s = climb.startDistance.toDouble();
  final double e = climb.endDistance.toDouble();
  final double length = e - s;

  final List<ClimbSection> parts = <ClimbSection>[
    for (final ClimbPartDto p in climb.parts)
      ClimbSection(
        from: math.max(p.startDistance.toDouble(), s),
        to: math.min(p.endDistance.toDouble(), e),
        grade: p.grade.toDouble(),
      ),
  ]..sort((ClimbSection a, ClimbSection b) => a.from.compareTo(b.from));
  parts.removeWhere((ClimbSection p) => p.length <= 0);
  if (parts.isEmpty) {
    return <ClimbSection>[
      ClimbSection(from: s, to: e, grade: climb.averageGradient.toDouble()),
    ];
  }

  final double min = math.max(
    kClimbSectionMinFloor,
    length * kClimbSectionMinShare,
  );
  final double max = math.max(
    kClimbSectionMaxFloor,
    kClimbSectionMaxFactor * min,
  );

  final List<ClimbSection> sections = <ClimbSection>[];
  ClimbSection cur = parts.first;
  for (final ClimbSection p in parts.skip(1)) {
    if (cur.length < min && cur.length + p.length <= max) {
      cur = _merge(cur, p);
    } else {
      sections.add(cur);
      cur = p;
    }
  }
  sections.add(cur);

  while (sections.length > 1) {
    final int i = sections.indexWhere((ClimbSection x) => x.length < min);
    if (i < 0) break;
    final int j;
    if (i == 0) {
      j = 1;
    } else if (i == sections.length - 1) {
      j = i - 1;
    } else {
      final double before = (sections[i - 1].grade - sections[i].grade).abs();
      final double after = (sections[i + 1].grade - sections[i].grade).abs();
      j = after < before ? i + 1 : i - 1;
    }
    final int first = math.min(i, j);
    final ClimbSection merged = _merge(sections[first], sections[first + 1]);
    sections.replaceRange(first, first + 2, <ClimbSection>[merged]);
  }
  return sections;
}

class _Run {
  _Run(this.start, this.end, this.max, this.at, this.excess);

  final double start;
  double end;
  double max;
  double at;
  double excess;
}

/// Les passages raides d'une montée (plan §3.2).
///
/// [d] : la mesure `M` des points du tracé ; [gPct] : la pente lissée du
/// tronçon que démarre chaque point, en % (`null` sans altitude).
List<SteepRamp> steepRamps(
  List<double> d,
  List<double?> gPct,
  List<ClimbSection> sections,
  double s,
  double e,
) {
  if (sections.isEmpty) return const <SteepRamp>[];
  final List<_Run> runs = <_Run>[];
  _Run? run;
  void close() {
    if (run != null) runs.add(run!);
    run = null;
  }

  ClimbSection sectionAt(double m) {
    for (final ClimbSection k in sections) {
      if (k.from <= m && m < k.to) return k;
    }
    return sections.last;
  }

  for (int i = 0; i < d.length - 1; i++) {
    final double a = math.max(d[i], s);
    final double b = math.min(d[i + 1], e);
    if (b <= a) {
      close();
      continue;
    }
    final double m = (a + b) / 2;
    final ClimbSection k = sectionAt(m);
    final double? g = i < gPct.length ? gPct[i] : null;
    final bool steep =
        g != null && g >= k.grade + kSteepExcess && g >= kSteepFloor;
    if (steep) {
      final _Run? r = run;
      if (r != null) {
        r.end = b;
        if (g > r.max) {
          r.max = g;
          r.at = m;
        }
        r.excess = math.max(r.excess, g - k.grade);
      } else {
        run = _Run(a, b, g, m, g - k.grade);
      }
    } else {
      close();
    }
  }
  close();

  final List<_Run> kept =
      runs.where((_Run r) => r.end - r.start >= kSteepLength).toList()
        ..sort((_Run a, _Run b) {
          final int byExcess = b.excess.compareTo(a.excess);
          return byExcess != 0 ? byExcess : a.start.compareTo(b.start);
        });
  final List<_Run> top = kept.take(kSteepCount).toList()
    ..sort((_Run a, _Run b) => a.start.compareTo(b.start));
  return <SteepRamp>[
    for (final _Run r in top)
      SteepRamp(start: r.start, end: r.end, maxGrade: r.max, at: r.at),
  ];
}

double? _measure(List<double> p) => p.length >= 4 ? p[3] : null;

/// Les points de [line] entre les mesures [s] et [e], bornes interpolées.
/// Vide sans mesure.
List<List<double>> climbPoints(List<List<double>> line, double s, double e) {
  final List<List<double>> out = <List<double>>[];
  if (line.length < 2 || e <= s) return out;
  final List<double>? start = pointAtMeasure(line, s);
  final List<double>? end = pointAtMeasure(line, e);
  if (start == null || end == null) return out;
  out.add(start);
  for (final List<double> p in line) {
    final double? m = _measure(p);
    if (m != null && m > s && m < e) out.add(p);
  }
  out.add(end);
  return out;
}

/// Le point de [line] à la mesure [m] (lon, lat, altitude si elle existe, `M`),
/// interpolé ; `null` hors du tracé ou sans mesure.
List<double>? pointAtMeasure(List<List<double>> line, double m) {
  if (line.length < 2) return null;
  final double? first = _measure(line.first);
  final double? last = _measure(line.last);
  if (first == null || last == null) return null;
  final double clamped = m.clamp(first, last).toDouble();
  // Dichotomie : la mesure croît le long du tracé.
  int lo = 0;
  int hi = line.length - 1;
  while (hi - lo > 1) {
    final int mid = (lo + hi) >> 1;
    final double? mm = _measure(line[mid]);
    if (mm == null) return null;
    if (mm <= clamped) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  final List<double> a = line[lo];
  final List<double> b = line[hi];
  final double ma = _measure(a)!;
  final double mb = _measure(b)!;
  final double t = mb > ma ? (clamped - ma) / (mb - ma) : 0;
  double lerp(double x, double y) => x + (y - x) * t;
  final bool hasZ = a.length >= 3 && b.length >= 3;
  return <double>[
    lerp(a[0], b[0]),
    lerp(a[1], b[1]),
    if (hasZ) lerp(a[2], b[2]) else 0,
    clamped,
  ];
}

/// L'altitude de [line] à la mesure [m], interpolée ; `null` sans altitude.
double? elevationAtMeasure(List<List<double>> line, double m) {
  if (line.length < 2 || line.first.length < 3 || line.last.length < 3) {
    return null;
  }
  final List<double>? p = pointAtMeasure(line, m);
  return p?[2];
}
