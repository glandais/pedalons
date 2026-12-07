import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../../core/geo/polyline_index.dart';
import '../../../core/pdl/elevation/elevation_samples.dart';
import '../../../core/theme/map_colors.generated.dart';
import '../../../core/theme/map_palette.dart';
import 'route_difficulty.dart';
import 'track_surfaces.dart';

/// La couleur de la **pente** le long d'un parcours, sur la carte comme sur le
/// profil : la règle du site (`pointGrades`, `frontend/src/lib/routeDifficulty.ts`,
/// et `createGradientLineFeatures`, `frontend/src/components/map/mapUtils.ts`),
/// en Dart — docs/LEDGER_*.md MOB-222.
///
/// **Tout le tracé se colore**, plats et descentes compris, de la pente lissée
/// de [smoothedGrades] : « Pente » et « Difficulté » ne diffèrent que par le
/// vent. Les montées détectées (`TrackDto.climbs`) n'y sont pour rien.

/// La pente de chaque segment de chaque piste, en % (un de moins que de
/// sommets) ; `null` sans altitude.
List<List<double?>> _segmentGrades(List<TrackDto> tracks) => <List<double?>>[
  for (final List<double?> grades in smoothedGrades(<List<List<double>>>[
    for (final TrackDto t in tracks) t.line.coordinates,
  ]))
    <double?>[
      for (int i = 0; i < grades.length - 1; i++)
        grades[i] == null ? null : grades[i]! * 100,
    ],
];

/// Les traits de la carte en mode « Pente » : un par segment des lignes
/// aplaties (autant que [segmentCount]), à la couleur de [palette] — celle du
/// **ton du fond** sur une carte, du ton du thème sur un profil —,
/// **mémorisés par liste de pistes et par palette** : `PdlMapTrack.==` compare
/// la liste élément par élément, et le DTO ne change pas d'un `build` à
/// l'autre.
List<Color> gradeSegmentColors(
  List<TrackDto> tracks, {
  required MapPalette palette,
}) {
  final Map<MapPalette, List<Color>> memo = _segmentMemo[tracks] ??=
      Map<MapPalette, List<Color>>.identity();
  return memo[palette] ??= List<Color>.unmodifiable(<Color>[
    for (final List<double?> grades in _segmentGrades(tracks))
      ...grades.map(palette.slopeColor),
  ]);
}

final Expando<Map<MapPalette, List<Color>>> _segmentMemo =
    Expando<Map<MapPalette, List<Color>>>('gradeSegmentColors');

/// La pente et la couleur de chaque barre du profil en mode « Pente » —
/// mémorisées avec le profil : `ElevationAreaPainter` compare ses couleurs par
/// identité.
@immutable
class GradeBars {
  const GradeBars({required this.grades, required this.colors});

  /// La pente moyenne de chaque barre, en % ; `null` sans segment couvert (le
  /// pont entre deux pistes) ou sans altitude.
  final List<double?> grades;

  /// La couleur de chaque pente, le neutre quand elle est inconnue.
  final List<Color> colors;
}

/// Les barres de [samples] colorées par la pente lissée de [tracks], en moyenne
/// par barre — l'agrégation de « Difficulté » (`windBars`).
GradeBars gradeBars(
  ElevationSamples samples,
  List<TrackDto> tracks, {
  required MapPalette palette,
}) {
  final List<double?> grades = barMeanBySegment(
    samples,
    tracks,
    _segmentGrades(tracks),
  );
  return GradeBars(
    grades: List<double?>.unmodifiable(grades),
    colors: List<Color>.unmodifiable(grades.map(palette.slopeColor)),
  );
}

/// La longueur d'un segment : le cumul `M` quand il est là, la haversine
/// sinon. C'est la même règle que [PolylineIndex], et il faut qu'elle le reste.
double _runMeters(List<double> from, List<double> to) {
  if (from.length >= 4 && to.length >= 4) {
    final double delta = to[3] - from[3];
    if (delta.isFinite && delta > 0) return delta;
  }
  return haversineMeters(LngLat(from[0], from[1]), LngLat(to[0], to[1]));
}

/// La pente moyenne d'un intervalle, en pourcent — utilitaire de test et de
/// libellé, pas de rendu.
double averageGradePercent(double riseMeters, double runMeters) =>
    runMeters <= 0 ? 0 : riseMeters / runMeters * 100;

/// L'altitude interpolée à une distance cumulée, pour l'info-bulle du réticule
/// quand elle est alimentée par la géométrie plutôt que par le profil.
double? elevationAt(Iterable<List<List<double>>> lines, double meters) {
  double cumulative = 0;
  for (final List<List<double>> line in lines) {
    for (int i = 1; i < line.length; i++) {
      final List<double> a = line[i - 1];
      final List<double> b = line[i];
      final double run = _runMeters(a, b);
      if (meters <= cumulative + run) {
        if (a.length < 3 || b.length < 3) return null;
        final double t = run <= 0
            ? 0
            : ((meters - cumulative) / run).clamp(0.0, 1.0);
        return a[2] + (b[2] - a[2]) * t;
      }
      cumulative += run;
    }
  }
  return null;
}

/// Le nombre de segments d'un ensemble de lignes — le contrat que
/// `PdlMapTrack.segmentColors` doit respecter.
int segmentCount(Iterable<List<List<double>>> lines) => lines.fold(
  0,
  (int sum, List<List<double>> l) => sum + math.max(0, l.length - 1),
);
