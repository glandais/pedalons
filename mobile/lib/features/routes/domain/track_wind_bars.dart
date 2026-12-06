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
/// dès la deuxième trace. On fait donc comme le revêtement et la pente des
/// montées — une valeur par segment des lignes brutes (celles de la carte),
/// puis la **moyenne** par barre ([barMean], qui ignore le pont entre deux
/// traces). Le site colore chaque point de la bande ; la moyenne par barre en
/// est l'approximation voulue.

/// Le vent et la couleur de chaque barre du profil, mémorisés avec lui :
/// `ElevationBandPainter` compare ses couleurs par identité.
@immutable
class WindBars {
  const WindBars({
    required this.winds,
    required this.colors,
    required this.coloring,
  });

  /// Le vent moyen de chaque barre (alignement et vitesse moyens), `null`
  /// quand il est inconnu — pour l'info-bulle, dans les deux modes.
  final List<PointWind?> winds;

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
}) {
  final List<List<List<double>>> lines = <List<List<double>>>[
    for (final TrackDto t in tracks) t.line.coordinates,
  ];
  final List<List<PointWind?>> pointWinds = pointRelativeWinds(
    lines,
    leg.checkpoints,
  );
  final List<List<double?>>? difficulties = coloring == WindColoring.difficulty
      ? pointDifficulties(lines, pointWinds)
      : null;

  // Une valeur par intervalle de chaque trace : les `n - 1` premiers points.
  List<List<T?>> slices<T extends Object>(List<List<T?>> perPoint) =>
      <List<T?>>[
        for (final List<T?> line in perPoint)
          line.length < 2 ? <T?>[] : line.sublist(0, line.length - 1),
      ];
  final List<List<PointWind?>> windSlices = slices<PointWind>(pointWinds);
  final List<List<double?>> difficultySlices = difficulties == null
      ? const <List<double?>>[]
      : slices<double>(difficulties);

  final Map<TrackDto, int> indexOf = Map<TrackDto, int>.identity();
  for (int i = 0; i < tracks.length; i++) {
    indexOf[tracks[i]] = i;
  }

  List<double?> segments(
    TrackDto t,
    List<List<double>> coords,
    List<List<double?>> source,
  ) {
    final int count = coords.length - 1;
    final int? at = indexOf[t];
    // Des coordonnées écartées (sans longitude/latitude) désaligneraient la
    // liste : le vent de cette trace se lit alors inconnu.
    return at != null && source[at].length == count
        ? source[at]
        : List<double?>.filled(count, null);
  }

  List<List<double?>> mapSlices(double? Function(PointWind w) f) =>
      <List<double?>>[
        for (final List<PointWind?> line in windSlices)
          <double?>[for (final PointWind? w in line) w == null ? null : f(w)],
      ];

  final List<List<double?>> alignmentSlices = mapSlices(
    (PointWind w) => w.alignment,
  );
  final List<List<double?>> speedSlices = mapSlices((PointWind w) => w.speed);
  final List<List<double?>> intensitySlices = difficulties == null
      ? mapSlices((PointWind w) => windIntensity(w))
      : const <List<double?>>[];

  final List<double?> alignment = barMean(
    samples,
    tracks,
    (TrackDto t, List<List<double>> c) => segments(t, c, alignmentSlices),
  );
  final List<double?> speed = barMean(
    samples,
    tracks,
    (TrackDto t, List<List<double>> c) => segments(t, c, speedSlices),
  );
  final List<PointWind?> winds = <PointWind?>[
    for (int i = 0; i < alignment.length; i++)
      alignment[i] == null || speed[i] == null
          ? null
          : PointWind(alignment: alignment[i]!, speed: speed[i]!),
  ];

  final List<double?> values;
  if (difficulties == null) {
    values = barMean(
      samples,
      tracks,
      (TrackDto t, List<List<double>> c) => segments(t, c, intensitySlices),
    );
  } else {
    values = barMean(
      samples,
      tracks,
      (TrackDto t, List<List<double>> c) => segments(t, c, difficultySlices),
    );
  }
  return WindBars(
    winds: List<PointWind?>.unmodifiable(winds),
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

/// Le vent de la barre sous le réticule, pour l'info-bulle : `null` s'il est
/// inconnu.
PointWind? windTip(ElevationSamples samples, WindBars bars, double at) {
  final ElevationBar? bar = samples.barAt(at);
  if (bar == null) return null;
  final int index = samples.bars.indexOf(bar);
  if (index < 0 || index >= bars.winds.length) return null;
  return bars.winds[index];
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
