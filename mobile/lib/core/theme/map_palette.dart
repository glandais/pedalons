import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../api/generated/export.dart';
import 'map_colors.generated.dart';
import 'oklab.dart';

/// Le ton d'un fond lu depuis une luminosité : pour un tracé posé sur
/// l'interface plutôt que sur une carte (le profil). Un fond de carte se lit
/// par `ResolvedMapStyle.tone`, jamais par le thème.
MapTone toneOfBrightness(Brightness brightness) =>
    brightness == Brightness.dark ? MapTone.dark : MapTone.light;

/// Les pas de l'alignement du vent dont la ligne est dessinée : une couleur par
/// pas, pour qu'un tronçon reste un seul objet (`WIND_ALIGNMENT_STEPS` du site).
const int kWindAlignmentSteps = 10;

/// Les pas de la pente équivalente, en % (`DIFFICULTY_STEP` du site).
const double kDifficultyStep = 0.5;

/// De cette pente équivalente (négative) en dessous, la couleur « facile » est
/// pleine (`DIFFICULTY_EASY_AT` du site).
const double kDifficultyEasyAt = -3;

/// La couleur d'un alignement du vent, `-1` (de face) à `1` (dans le dos) : la
/// rampe [head] à -1, [cross] à 0, [tail] à 1, mélangée en OKLab, par dixièmes
/// (`windAlignmentColor` du site). Sans mémoire : testable avec n'importe
/// quelles couleurs.
Color windRampColor(
  double alignment, {
  required Color head,
  required Color cross,
  required Color tail,
}) {
  final double a =
      jsRound(math.max(-1.0, math.min(1.0, alignment)) * kWindAlignmentSteps) /
      kWindAlignmentSteps;
  return a < 0 ? mixOklab(cross, head, -a) : mixOklab(cross, tail, a);
}

/// La couleur d'une pente équivalente, en % (`difficultyColor` du site) : les
/// paliers de la pente mélangés en OKLab par demi-pourcents ; sous 0, le
/// premier palier tourne vers [tail], plein à [easyAt]. Sans mémoire.
Color difficultyRampColor(
  List<(double, Color)> stops,
  Color tail,
  double grade, {
  double easyAt = kDifficultyEasyAt,
}) {
  if (grade < 0) {
    final double t =
        jsRound(math.min(1.0, grade / easyAt) * kWindAlignmentSteps) /
        kWindAlignmentSteps;
    return mixOklab(stops[0].$2, tail, t);
  }
  final double g = jsRound(grade / kDifficultyStep) * kDifficultyStep;
  for (int k = 1; k < stops.length; k++) {
    if (g <= stops[k].$1) {
      final (double, Color) a = stops[k - 1];
      return mixOklab(a.$2, stops[k].$2, (g - a.$1) / (stops[k].$1 - a.$1));
    }
  }
  return stops.last.$2;
}

// Une couleur par pas et par palette : chaque pas n'est mélangé qu'une fois, et
// deux tronçons du même pas ont des couleurs égales (que la carte fusionne).
final Expando<Map<int, Color>> _windColors = Expando<Map<int, Color>>(
  'mapPaletteWindColors',
);
final Expando<Map<int, Color>> _difficultyColors = Expando<Map<int, Color>>(
  'mapPaletteDifficultyColors',
);

extension MapPaletteLookup on MapPalette {
  /// La couleur d'un alignement du vent (ledger `WEB-245`) : la rampe de la
  /// palette — face, travers, dos —, par dixièmes, mémorisée par pas.
  Color windAlignmentColor(double value) {
    final int key = jsRound(
      math.max(-1.0, math.min(1.0, value)) * kWindAlignmentSteps,
    ).toInt();
    final Map<int, Color> cache = (_windColors[this] ??= <int, Color>{});
    return cache[key] ??= windRampColor(
      value,
      head: wind(RelativeWind.head),
      cross: wind(RelativeWind.cross),
      tail: wind(RelativeWind.tail),
    );
  }

  /// La couleur d'une pente équivalente, en % (ledger `WEB-247`), mémorisée
  /// par pas : un dixième sous 0, un demi-pourcent au-dessus.
  Color difficultyColor(double grade) {
    final int key = grade < 0
        ? -1000 -
              jsRound(
                math.min(1.0, grade / kDifficultyEasyAt) * kWindAlignmentSteps,
              ).toInt()
        : jsRound(grade / kDifficultyStep).toInt();
    final Map<int, Color> cache = (_difficultyColors[this] ??= <int, Color>{});
    return cache[key] ??= difficultyRampColor(
      slopeStops,
      wind(RelativeWind.tail),
      grade,
    );
  }

  /// La couleur d'une pente (en %) : le neutre pour 0, sinon le dernier palier
  /// qui ne dépasse pas la pente. Une descente dans une montée reste sur le
  /// premier palier.
  Color slopeColor(double grade) {
    if (grade == 0) return slopeNeutral;
    final double g = math.max(grade, 0);
    Color color = slopeStops.first.$2;
    for (final (double, Color) stop in slopeStops) {
      if (stop.$1 <= g) {
        color = stop.$2;
      } else {
        break;
      }
    }
    return color;
  }

  /// Le trait du n-ième tracé d'une carte qui en porte plusieurs : les
  /// couleurs de la palette dans l'ordre, puis les mêmes en tireté.
  ({Color color, bool dashed}) multiTrackStroke(int index) {
    final int i = math.max(index, 0);
    final int n = multiTrack.length;
    return (color: multiTrack[i % n], dashed: i >= n);
  }
}
