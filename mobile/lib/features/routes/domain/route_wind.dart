import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../rides/domain/ride_weather_map.dart';
import 'route_difficulty.dart';

/// Le vent le long d'un parcours, **continu** (ledger `WEB-245`) : le port de
/// `frontend/src/lib/weatherOnRoute.ts`. Le vent des points de prévision est
/// interpolé entre eux sur la distance chaînée ([chainedMeasures]), puis lu
/// sur la direction de marche de chaque tronçon. Les mêmes constantes et les
/// mêmes formules qu'au site : les deux clients donnent les mêmes valeurs.

/// La moitié de la longueur sur laquelle se lit la direction de marche autour
/// d'un tronçon : des points GPS à quelques mètres tournent dans tous les sens.
const double kHeadingHalfWindow = 50;

/// En dessous, en km/h, la composante du vent le long de la route ne se sent
/// pas : la ligne reste grise.
const double kWindFeltFrom = 5;

/// À partir de là, en km/h, le vent est franchement dur (Beaufort 5-6) : la
/// couleur est pleine.
const double kWindFullAt = 30;

/// Sous 1, il étire les vents courants (10-20 km/h), restés pâles sinon.
const double kWindIntensityGamma = 0.7;

/// En dessous, en km/h, un vecteur de vent interpolé ne dit plus rien de sa
/// direction.
const double _kNoDirection = 1e-6;

/// Comment le vent rencontre la personne sur un tronçon.
@immutable
class PointWind {
  const PointWind({required this.alignment, required this.speed});

  /// Le produit scalaire de la direction de marche et de celle du vent,
  /// vecteurs unitaires : 1 dans le dos, 0 de travers, -1 de face.
  final double alignment;

  /// La vitesse du vent, en km/h.
  final double speed;

  @override
  bool operator ==(Object other) =>
      other is PointWind &&
      other.alignment == alignment &&
      other.speed == speed;

  @override
  int get hashCode => Object.hash(alignment, speed);

  @override
  String toString() => 'PointWind($alignment, $speed km/h)';
}

/// D'où vient le vent par rapport à la marche, en cinq secteurs de 45°.
enum WindSector { tail, quarterTail, cross, quarterHead, head }

extension WindSectorLabel on WindSector {
  /// La clé de traduction du secteur (« Vent de 3/4 face »).
  String get labelKey => 'rides.weather.windSector.$name';
}

final double _sectorAxis = math.cos(math.pi / 8);
final double _sectorQuarter = math.cos(3 * math.pi / 8);

/// Le secteur d'un alignement, par l'angle seul : à 22,5° de l'axe, dans le
/// dos ou en pleine face ; puis trois-quarts ; de travers à 22,5° de la
/// perpendiculaire.
WindSector windSectorOf(double alignment) {
  if (alignment >= _sectorAxis) return WindSector.tail;
  if (alignment >= _sectorQuarter) return WindSector.quarterTail;
  if (alignment > -_sectorQuarter) return WindSector.cross;
  if (alignment > -_sectorAxis) return WindSector.quarterHead;
  return WindSector.head;
}

/// Ce que la ligne colore : le vent (Météo) ou la pente équivalente
/// (Difficulté, ledger `WEB-247`).
enum WindColoring { wind, difficulty }

/// Un point de prévision tel que la ligne le lit.
class _ForecastPoint {
  const _ForecastPoint(this.distance, this.vx, this.vy, this.speed, this.known);

  final double distance;

  /// Le vecteur du vent (est, nord, km/h, vers où il souffle) et sa vitesse.
  final double vx;
  final double vy;
  final double speed;
  final bool known;
}

class _Wind {
  const _Wind(this.vx, this.vy, this.speed);

  final double vx;
  final double vy;
  final double speed;
}

_Wind? _windOf(_ForecastPoint p) => p.known ? _Wind(p.vx, p.vy, p.speed) : null;

/// Le vent à [distance] sur la mesure chaînée, interpolé linéairement entre
/// les deux points de prévision qui l'entourent, celui du premier ou du dernier
/// au-delà : sa direction par le vecteur interpolé, sa vitesse à part. `null`
/// sur un tronçon dont un bout n'a pas de prévision.
_Wind? _windAt(List<_ForecastPoint> points, double distance) {
  if (points.isEmpty) return null;
  if (distance <= points.first.distance) return _windOf(points.first);
  for (int k = 1; k < points.length; k++) {
    final _ForecastPoint b = points[k];
    if (distance > b.distance) continue;
    final _ForecastPoint a = points[k - 1];
    if (!a.known || !b.known) return null;
    final double t = b.distance > a.distance
        ? (distance - a.distance) / (b.distance - a.distance)
        : 1;
    return _Wind(
      a.vx + (b.vx - a.vx) * t,
      a.vy + (b.vy - a.vy) * t,
      a.speed + (b.speed - a.speed) * t,
    );
  }
  return _windOf(points.last);
}

/// Un tri **stable** par distance, comme celui de JavaScript (`List.sort` de
/// Dart ne l'est pas) : un tri par insertion, les points sont une poignée.
List<_ForecastPoint> _sortedForecast(List<_ForecastPoint> points) {
  final List<_ForecastPoint> sorted = <_ForecastPoint>[];
  for (final _ForecastPoint p in points) {
    int at = sorted.length;
    while (at > 0 && sorted[at - 1].distance > p.distance) {
      at--;
    }
    sorted.insert(at, p);
  }
  return sorted;
}

/// Comment le vent rencontre la personne en chaque point : une liste par ligne,
/// aux indices des sommets. Le vent est interpolé entre les points de
/// prévision ([_windAt]) ; la direction de marche du tronçon que démarre un
/// point se lit à ±50 m autour de son milieu. Le dernier sommet répète
/// l'avant-dernier. `null` sans prévision aux deux bouts du tronçon, par temps
/// calme, ou sur un tronçon sans longueur.
List<List<PointWind?>> pointRelativeWinds(
  List<List<List<double>>> lines,
  List<WeatherCheckpointDto> checkpoints,
) {
  final List<_ForecastPoint> forecast = _sortedForecast(<_ForecastPoint>[
    for (final WeatherCheckpointDto c in checkpoints)
      if (c.weather == null)
        _ForecastPoint(c.distance, 0, 0, 0, false)
      else
        () {
          final double from = c.weather!.wind.direction * math.pi / 180;
          final double speed = c.weather!.wind.speed;
          // Il souffle D'un cap : donc vers l'opposé.
          return _ForecastPoint(
            c.distance,
            -math.sin(from) * speed,
            -math.cos(from) * speed,
            speed,
            true,
          );
        }(),
  ]);
  final List<List<double>> chained = chainedMeasures(lines);
  final List<List<PointWind?>> result = <List<PointWind?>>[];
  for (int t = 0; t < lines.length; t++) {
    final List<List<double>> points = lines[t];
    final List<double> d = chained[t];
    final int n = points.length;
    final List<PointWind?> winds = <PointWind?>[];
    for (int i = 0; i < n - 1; i++) {
      final double middle = (d[i] + d[i + 1]) / 2;
      int a = i;
      while (a > 0 && middle - d[a] < kHeadingHalfWindow) {
        a--;
      }
      int b = i + 1;
      while (b < n - 1 && d[b] - middle < kHeadingHalfWindow) {
        b++;
      }
      final double latitude =
          ((points[a][1] + points[b][1]) / 2) * (math.pi / 180);
      final double east = (points[b][0] - points[a][0]) * math.cos(latitude);
      final double north = points[b][1] - points[a][1];
      final double heading = math.sqrt(east * east + north * north);
      final _Wind? wind = _windAt(forecast, middle);
      final double norm = wind == null
          ? 0
          : math.sqrt(wind.vx * wind.vx + wind.vy * wind.vy);
      winds.add(
        wind != null && heading > 0 && norm > _kNoDirection && wind.speed > 0
            ? PointWind(
                alignment:
                    (east * wind.vx + north * wind.vy) / (heading * norm),
                speed: wind.speed,
              )
            : null,
      );
    }
    if (n > 0) winds.add(n > 1 ? winds[n - 2] : null);
    result.add(winds);
  }
  return result;
}

/// La valeur que lit la couleur de la ligne, de -1 à 1 : la composante du vent
/// le long de la route (`vitesse × alignement`, en km/h, celle que la personne
/// sent), nulle sous [kWindFeltFrom], pleine dès [kWindFullAt], adoucie par
/// [kWindIntensityGamma] entre les deux. Le gris est donc « de travers » ou
/// « trop faible pour compter ».
double windIntensity(PointWind w) {
  final double along = w.speed * w.alignment;
  final double felt = math.min(
    1.0,
    math.max(0.0, along.abs() - kWindFeltFrom) / (kWindFullAt - kWindFeltFrom),
  );
  return felt == 0
      ? 0
      : (along < 0 ? -1.0 : 1.0) * math.pow(felt, kWindIntensityGamma);
}

/// Une valeur par intervalle des lignes aplaties (le contrat de
/// `PdlMapTrack.segmentColors` : une ligne de moins de deux sommets ne compte
/// aucun intervalle) : [windIntensity] (Météo) ou la pente équivalente
/// (Difficulté) ; `null` quand elle est inconnue.
List<double?> routeWindValues(
  List<List<List<double>>> lines,
  List<WeatherCheckpointDto> checkpoints,
  WindColoring coloring,
) {
  final List<List<PointWind?>> winds = pointRelativeWinds(lines, checkpoints);
  final List<List<double?>> perPoint = coloring == WindColoring.difficulty
      ? pointDifficulties(lines, winds)
      : <List<double?>>[
          for (final List<PointWind?> line in winds)
            <double?>[
              for (final PointWind? w in line)
                w == null ? null : windIntensity(w),
            ],
        ];
  return <double?>[
    for (final List<double?> line in perPoint)
      // Le dernier de chaque ligne répète l'avant-dernier : il ne borne aucun
      // intervalle.
      if (line.length > 1) ...line.sublist(0, line.length - 1),
  ];
}
