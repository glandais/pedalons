import 'dart:math' as math;

import '../../rides/domain/ride_weather_map.dart';
import 'route_wind.dart';

/// À quel point chaque tronçon d'un parcours est dur, la pente et le vent pris
/// ensemble (ledger `WEB-247`) : le port de
/// `frontend/src/lib/routeDifficulty.ts`. La vitesse que tient une personne
/// seule à puissance constante (bilan de puissance de Martin et al. 1998, le
/// vent en vent apparent), redite en pente qui donnerait cette vitesse par
/// temps calme : la « pente équivalente ».
///
/// Les constantes du cycliste ne font que mettre le vent et la pente sur une
/// même échelle : elles ne prédisent aucune vitesse.

/// Une personne seule, sportive : puissance aux pédales (W), masse personne et
/// vélo (kg), position sur les cocottes (m²), rendement de la transmission,
/// masse volumique de l'air (kg/m³, niveau de la mer vers 15 °C).
const ({
  double power,
  double mass,
  double cda,
  double crr,
  double efficiency,
  double rho,
})
kRider = (
  power: 200,
  mass: 85,
  cda: 0.32,
  crr: 0.004,
  efficiency: 0.976,
  rho: 1.2,
);

const double _g = 9.81;

/// Le vent prévu à 10 m, affaibli à ce que la personne rencontre à 1 m de la
/// route. Un choix, pas une valeur sourcée.
const double kWindAtRider = 0.75;

/// La moitié de la longueur sur laquelle se lit la pente : un effort soutenu,
/// pas le bruit de l'altitude GPS.
const double kGradeHalfWindow = 150;

/// La vitesse au sol, en m/s, à `kRider.power` sur une pente (une fraction,
/// 0,05 pour 5 %) avec un vent dont la composante de face est [head] et de
/// travers [cross] (m/s). Bissection sur le bilan de puissance.
double speedAt(double grade, {double head = 0, double cross = 0}) {
  final double theta = math.atan(grade);
  final double resist =
      kRider.mass * _g * (math.sin(theta) + kRider.crr * math.cos(theta));
  final double target = kRider.power * kRider.efficiency;
  double demand(double v) {
    final double along = v + head;
    final double air = math.sqrt(along * along + cross * cross);
    return v * (resist + 0.5 * kRider.rho * kRider.cda * air * along);
  }

  double lo = 0.1;
  double hi = 40;
  for (int k = 0; k < 60; k++) {
    final double mid = (lo + hi) / 2;
    if (demand(mid) < target) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

/// La pente, en %, qui donne la vitesse [v] (m/s) par temps calme à la
/// puissance de la personne — forme fermée.
double equivalentGrade(double v) {
  final double force =
      (kRider.power * kRider.efficiency) / v -
      0.5 * kRider.rho * kRider.cda * v * v;
  final double k = math.sqrt(1 + kRider.crr * kRider.crr);
  final double s = math.max(
    -1.0,
    math.min(1.0, force / (kRider.mass * _g * k)),
  );
  return math.tan(math.asin(s) - math.atan(kRider.crr)) * 100;
}

/// La pente équivalente, en %, d'un tronçon : sa pente (une fraction) et le
/// vent tel que la personne le rencontre. Un vent inconnu vaut le calme.
double difficultyOf(double grade, PointWind? wind) {
  final double w = wind == null ? 0 : (wind.speed / 3.6) * kWindAtRider;
  // `alignment` vaut 1 dans le dos : la composante de face en est l'opposé.
  final double head = wind == null ? 0 : -w * wind.alignment;
  final double cross = wind == null
      ? 0
      : w * math.sqrt(math.max(0.0, 1 - wind.alignment * wind.alignment));
  return equivalentGrade(speedAt(grade, head: head, cross: cross));
}

/// La pente du tronçon que démarre chaque point (une liste par ligne, aux
/// indices des sommets), une fraction, lue entre les points à ±[kGradeHalfWindow]
/// autour de son milieu sur la distance chaînée. `null` sans altitude aux deux
/// bouts. Le backend lit la pente maximale d'une montée de la même façon
/// (`SmoothedGrades.java`, `docs/LEDGER_*.md API-304`) : changer les trois ensemble.
List<List<double?>> smoothedGrades(List<List<List<double>>> lines) {
  final List<List<double>> chained = chainedMeasures(lines);
  final List<List<double?>> result = <List<double?>>[];
  for (int t = 0; t < lines.length; t++) {
    final List<List<double>> points = lines[t];
    final List<double> d = chained[t];
    final int n = points.length;
    final List<double?> grades = <double?>[];
    int a = 0;
    int b = 0;
    for (int i = 0; i < n - 1; i++) {
      final double middle = (d[i] + d[i + 1]) / 2;
      while (a < i && middle - d[a + 1] >= kGradeHalfWindow) {
        a++;
      }
      if (b < i + 1) b = i + 1;
      while (b < n - 1 && d[b] - middle < kGradeHalfWindow) {
        b++;
      }
      final double run = d[b] - d[a];
      final double? za = points[a].length >= 3 ? points[a][2] : null;
      final double? zb = points[b].length >= 3 ? points[b][2] : null;
      final double? rise = za == null || zb == null ? null : zb - za;
      grades.add(run > 0 && rise != null && rise.isFinite ? rise / run : null);
    }
    if (n > 0) grades.add(n > 1 ? grades[n - 2] : null);
    result.add(grades);
  }
  return result;
}

/// La pente équivalente, en %, de chaque point (une liste par ligne) ; `null`
/// là où la pente **ou le vent** est inconnu — la pente seule passerait pour
/// une difficulté par temps calme (`docs/LEDGER_*.md WEB-247`, la règle de
/// `pointDifficulties` au site).
List<List<double?>> pointDifficulties(
  List<List<List<double>>> lines,
  List<List<PointWind?>> winds,
) {
  final List<List<double?>> grades = smoothedGrades(lines);
  return <List<double?>>[
    for (int t = 0; t < grades.length; t++)
      <double?>[
        for (int i = 0; i < grades[t].length; i++)
          _difficultyAt(
            grades[t][i],
            t < winds.length && i < winds[t].length ? winds[t][i] : null,
          ),
      ],
  ];
}

double? _difficultyAt(double? grade, PointWind? wind) =>
    grade == null || wind == null ? null : difficultyOf(grade, wind);
