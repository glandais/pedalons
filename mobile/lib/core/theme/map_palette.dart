import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import 'map_colors.generated.dart';

/// Le ton d'un fond lu depuis une luminosité : pour un tracé posé sur
/// l'interface plutôt que sur une carte (le profil). Un fond de carte se lit
/// par `ResolvedMapStyle.tone`, jamais par le thème.
MapTone toneOfBrightness(Brightness brightness) =>
    brightness == Brightness.dark ? MapTone.dark : MapTone.light;

extension MapPaletteLookup on MapPalette {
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
