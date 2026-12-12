import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../../core/theme/map_colors.generated.dart';
import '../../../core/theme/map_palette.dart';
import 'route_wind.dart';
import 'shown_route.dart';
import 'track_surfaces.dart';

/// La légende **unique** des tracés (docs/LEDGER_*.md MOB-223) : ce qu'elle dit
/// par mode, et où une valeur se pose sur ses rampes. La règle du site
/// (`frontend/src/lib/traceLegend.ts`), partagée par le panneau du plein écran
/// et l'échelle au-dessus du profil.
@immutable
sealed class TraceLegendContent {
  const TraceLegendContent();
}

/// La pente.
class GradeLegend extends TraceLegendContent {
  const GradeLegend();
}

/// Le revêtement : une entrée par classe présente sur [tracks].
class SurfaceLegend extends TraceLegendContent {
  const SurfaceLegend(this.tracks);

  final List<TrackDto> tracks;
}

/// Une retouche : gardé, nouveau tronçon, tracé actuel.
class RetouchLegend extends TraceLegendContent {
  const RetouchLegend();
}

/// Le vent (Météo) ou la pente équivalente (Difficulté).
class WindLegend extends TraceLegendContent {
  /// La légende d'un leg : un groupe, une sortie solo, une étape, un aperçu.
  WindLegend(
    WeatherLegDto leg, {
    this.coloring = WindColoring.wind,
    this.attribution,
    this.unknownWind = false,
  }) : exposure = leg.windExposure,
       stale = _isStale(leg),
       defaultSpeed = leg.speedIsDefault ? leg.averageSpeed : null,
       scopeNote = null;

  /// Les étapes d'un voyage ensemble (ledger `MOB-94`) : les parts sont
  /// **additionnées**, et [scopeNote] dit sur lesquelles. « Prévision
  /// ancienne » et la vitesse par défaut dès qu'un leg les porte.
  WindLegend.combined(
    List<WeatherLegDto> legs, {
    this.coloring = WindColoring.wind,
    this.scopeNote,
    this.attribution,
    this.unknownWind = false,
  }) : exposure = WindExposureDto(
         head: _sum(legs, (WindExposureDto e) => e.head),
         cross: _sum(legs, (WindExposureDto e) => e.cross),
         tail: _sum(legs, (WindExposureDto e) => e.tail),
       ),
       stale = legs.any(_isStale),
       defaultSpeed = legs
           .where((WeatherLegDto l) => l.speedIsDefault)
           .map((WeatherLegDto l) => l.averageSpeed)
           .firstOrNull;

  final WindColoring coloring;

  /// Les mètres de dos, de travers et de face, tels que le serveur les donne :
  /// l'app ne recalcule rien.
  final WindExposureDto exposure;
  final bool stale;

  /// La vitesse des heures estimées quand c'est celle par défaut.
  final double? defaultSpeed;

  /// Ce que les parts recouvrent, quand ce n'est pas un seul leg ; traduit.
  final String? scopeNote;

  /// Le crédit des prévisions, dû partout où leurs couleurs sont.
  final WeatherAttributionDto? attribution;

  /// Une part du tracé n'a pas de vent connu : le bleu neutre veut son mot.
  final bool unknownWind;

  static bool _isStale(WeatherLegDto leg) =>
      WeatherStatus.fromJson(leg.status) == WeatherStatus.stale;

  static double _sum(
    List<WeatherLegDto> legs,
    double Function(WindExposureDto) read,
  ) => legs.fold(0, (double s, WeatherLegDto l) => s + read(l.windExposure));
}

/// Ce qui explique un tracé coloré par [mode] ; la pente sans les données du
/// mode, comme la carte.
TraceLegendContent traceLegendOf(
  RouteColorBy mode,
  ShownRoute route, {
  WeatherLegDto? windLeg,
  WeatherAttributionDto? attribution,
}) => switch (mode) {
  RouteColorBy.surface when hasTrackSurfaces(route.tracks) => SurfaceLegend(
    route.tracks,
  ),
  RouteColorBy.wind ||
  RouteColorBy.difficulty when windLeg != null => WindLegend(
    windLeg,
    coloring: mode == RouteColorBy.difficulty
        ? WindColoring.difficulty
        : WindColoring.wind,
    attribution: attribution,
    // Dans les deux modes : un tronçon sans vent connu est au bleu neutre,
    // jamais à la couleur de sa seule pente (`docs/LEDGER_*.md WEB-247`).
    unknownWind: hasUnknownWind(route, windLeg),
  ),
  _ => const GradeLegend(),
};

/// Un tronçon de [route] n'a-t-il pas de vent connu dans [leg] ? Mémorisé avec
/// le leg : le lire interpole le vent sur tout le tracé.
bool hasUnknownWind(ShownRoute route, WeatherLegDto leg) {
  final (ShownRoute, bool)? memo = _unknownMemo[leg];
  if (memo != null && identical(memo.$1, route)) return memo.$2;
  final bool unknown = routeWindValues(
    route.lines,
    leg.checkpoints,
    WindColoring.wind,
  ).contains(null);
  _unknownMemo[leg] = (route, unknown);
  return unknown;
}

final Expando<(ShownRoute, bool)> _unknownMemo = Expando<(ShownRoute, bool)>(
  'hasUnknownWind',
);

/// Les pentes aux deux bouts de la rampe, en % : au-delà, la couleur ne change
/// plus.
const double kSlopeRampMin = kDifficultyEasyAt;
const double kSlopeRampMax = 18;

/// Les pentes écrites sous la rampe, entre ses bouts.
const List<int> kSlopeTicks = <int>[0, 4, 8, 12];

/// La place d'une pente (en %) sur sa rampe, de 0 à 1.
double slopeRampPosition(double grade) => math.max(
  0,
  math.min(1, (grade - kSlopeRampMin) / (kSlopeRampMax - kSlopeRampMin)),
);

/// La place d'une valeur de [windIntensity] : 0 dans le dos, 1 de face.
double windRampPosition(double intensity) =>
    math.max(0, math.min(1, (1 - intensity) / 2));

/// Les couleurs de la rampe de la pente — celle de la pente et de la
/// difficulté —, dans les pas mêmes du tracé.
List<Color> slopeRampColors(MapPalette palette) => <Color>[
  for (double g = kSlopeRampMin; g <= kSlopeRampMax; g += kDifficultyStep)
    palette.slopeColor(g),
];

/// Celles du vent, du dos à la face.
List<Color> windRampColors(MapPalette palette) => <Color>[
  for (int i = 0; i <= 2 * kWindAlignmentSteps; i++)
    palette.windAlignmentColor(1 - i / kWindAlignmentSteps),
];

/// La rampe d'un tracé coloré par [coloring] : celle du vent (Météo) ou celle
/// de la pente (Difficulté) — l'échantillon d'une légende ou d'une pastille
/// suit le tracé (`rampColors(windColoring, palette)` au site).
List<Color> windColoringRamp(WindColoring coloring, MapPalette palette) =>
    switch (coloring) {
      WindColoring.wind => windRampColors(palette),
      WindColoring.difficulty => slopeRampColors(palette),
    };
