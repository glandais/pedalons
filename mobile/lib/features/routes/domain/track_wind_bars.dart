import 'dart:ui';

import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../../core/pdl/elevation/elevation_samples.dart';
import '../../../core/theme/map_colors.generated.dart';
import '../../../core/theme/map_palette.dart';
import 'route_difficulty.dart';
import 'route_wind.dart';
import 'track_surfaces.dart';

/// Le vent sous le profil, en mode Météo (ledger `MOB-106`, le pendant de
/// `WEB-129`, repris sur le vent continu de `WEB-245`) et en mode Difficulté
/// (`WEB-247`) : une couleur par barre.
///
/// **Aucune conversion de distance.** Le vent se place en distance chaînée
/// sans saut ([chainedMeasures]), le profil en `PolylineIndex`, qui compte le
/// saut entre deux traces : convertir l'un dans l'autre décalerait la bande
/// dès la deuxième trace. On fait donc comme le revêtement et la pente — une valeur par segment des lignes brutes (celles de la carte),
/// puis la **moyenne** par barre ([barMean], qui ignore le pont entre deux
/// traces). Le site colore chaque point de la bande ; la moyenne par barre en
/// est l'approximation voulue.

/// Le vent et la couleur de chaque barre du profil, mémorisés avec lui :
/// `ElevationBandPainter` compare ses couleurs par identité.
@immutable
class WindBars {
  const WindBars({
    required this.winds,
    required this.equivalents,
    required this.values,
    required this.colors,
    required this.coloring,
  });

  /// Le vent moyen de chaque barre (alignement et vitesse moyens), `null`
  /// quand il est inconnu — pour l'info-bulle, dans les deux modes.
  final List<PointWind?> winds;

  /// La pente équivalente moyenne de chaque barre, en %, quel que soit
  /// [coloring] : l'info-bulle la dit dans tous les modes (`MOB-222`). Un vent
  /// inconnu y vaut le calme ; `null` sans altitude.
  final List<double?> equivalents;

  /// Ce que lit la couleur de chaque barre : l'intensité du vent, de -1 à 1
  /// (Météo), ou la pente équivalente (Difficulté) — la place du curseur de
  /// l'échelle (`MOB-223`).
  final List<double?> values;

  /// La couleur de chaque barre : la bande (Météo) ou les barres du profil
  /// lui-même (Difficulté). `slopeNeutral` d'une barre inconnue — jamais le
  /// gris, qui dit « travers ».
  final List<Color> colors;

  final WindColoring coloring;

  /// La bande de vent sous le profil, en Météo seulement.
  List<Color>? get bandColors => coloring == WindColoring.wind ? colors : null;

  /// Les barres du profil recolorées, en Difficulté seulement.
  List<Color?>? get barColors =>
      coloring == WindColoring.difficulty ? colors : null;
}

/// Les barres de [samples] colorées par le vent de [leg] sur [tracks]. Une
/// barre dont la plus grande part est inconnue reste inconnue, plutôt que de
/// prendre le vent d'un bout.
WindBars windBars(
  ElevationSamples samples,
  List<TrackDto> tracks,
  WeatherLegDto leg, {
  required MapPalette palette,
  WindColoring coloring = WindColoring.wind,
}) => windBarsOf(
  samples,
  tracks,
  pointRelativeWinds(<List<List<double>>>[
    for (final TrackDto t in tracks) t.line.coordinates,
  ], leg.checkpoints),
  palette: palette,
  coloring: coloring,
);

/// [windBars] sur un vent déjà lu à chaque sommet de [tracks] ([pointWinds],
/// aux mêmes indices) : les étapes d'un voyage ont chacune leur leg, dont les
/// distances repartent de zéro (docs/LEDGER_*.md MOB-224).
WindBars windBarsOf(
  ElevationSamples samples,
  List<TrackDto> tracks,
  List<List<PointWind?>> pointWinds, {
  required MapPalette palette,
  WindColoring coloring = WindColoring.wind,
}) {
  final List<List<List<double>>> lines = <List<List<double>>>[
    for (final TrackDto t in tracks) t.line.coordinates,
  ];
  // Une valeur par intervalle de chaque trace : les `n - 1` premiers points.
  List<double?> mean<T extends Object>(
    List<List<T?>> perPoint,
    double Function(T value) read,
  ) => barMeanBySegment(samples, tracks, <List<double?>>[
    for (final List<T?> line in perPoint)
      <double?>[
        for (int i = 0; i < line.length - 1; i++)
          line[i] == null ? null : read(line[i]!),
      ],
  ]);

  final List<double?> alignment = mean<PointWind>(
    pointWinds,
    (PointWind w) => w.alignment,
  );
  final List<double?> speed = mean<PointWind>(
    pointWinds,
    (PointWind w) => w.speed,
  );
  final List<PointWind?> winds = <PointWind?>[
    for (int i = 0; i < alignment.length; i++)
      alignment[i] == null || speed[i] == null
          ? null
          : PointWind(alignment: alignment[i]!, speed: speed[i]!),
  ];
  final List<double?> equivalents = mean<double>(
    pointDifficulties(lines, pointWinds),
    (double v) => v,
  );
  final List<double?> values = coloring == WindColoring.difficulty
      ? equivalents
      : mean<PointWind>(pointWinds, windIntensity);
  return WindBars(
    winds: List<PointWind?>.unmodifiable(winds),
    equivalents: List<double?>.unmodifiable(equivalents),
    values: List<double?>.unmodifiable(values),
    colors: List<Color>.unmodifiable(<Color>[
      for (final double? v in values)
        v == null
            ? palette.slopeNeutral
            : coloring == WindColoring.wind
            ? palette.windAlignmentColor(v)
            : palette.difficultyColor(v),
    ]),
    coloring: coloring,
  );
}

/// La clé d'un provider de [WindBars] : un parcours et un leg, **le leg par
/// identité** — le comparer par valeur parcourrait tous ses points et
/// tronçons à chaque lecture, pour un leg que le provider de la météo garde
/// tel quel tant qu'il ne change pas.
@immutable
class WindBarsKey<K> {
  const WindBarsKey(
    this.route,
    this.leg, {
    required this.tone,
    this.coloring = WindColoring.wind,
  });

  final K route;
  final WeatherLegDto leg;

  /// Le ton de la palette des barres : celui du thème, le profil se pose sur
  /// l'interface.
  final MapTone tone;

  /// Ce que colorent les barres : le vent ou la pente équivalente.
  final WindColoring coloring;

  @override
  bool operator ==(Object other) =>
      other is WindBarsKey<K> &&
      other.route == route &&
      other.tone == tone &&
      other.coloring == coloring &&
      identical(other.leg, leg);

  @override
  int get hashCode => Object.hash(route, tone, coloring, identityHashCode(leg));
}
