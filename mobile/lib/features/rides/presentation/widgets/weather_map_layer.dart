import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/geo/polyline_index.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../routes/domain/route_wind.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/track_slope_colors.dart';
import '../../../routes/domain/track_surfaces.dart';
import 'ride_weather_map_markers.dart';

/// Le mode « Météo » d'une carte, **hors de la page d'un groupe** : les
/// briques que la carte d'un groupe (`RideGroupsMap`), la carte du détail
/// d'une étape (`RouteMap`) et la carte d'ensemble d'un voyage (`TripMap`)
/// partagent (palier 3 lot B de `docs/plans/archive/2026-10-24-weather-on-map.md`,
/// ledger `MOB-94`).
///
/// Un leg météo (`WeatherLegDto`) a la même forme pour le groupe d'une sortie
/// et pour une étape (`TripStageWeatherDto.leg`) : mêmes points de passage,
/// mêmes tronçons, mêmes statuts, mêmes distances chaînées. Rien ici ne
/// connaît donc la sortie, le groupe ou le voyage — seulement un parcours, un
/// leg et le fuseau des heures de passage.

/// Les lignes brutes d'un parcours, une par trace, dans l'ordre reçu.
List<List<List<double>>> routeLinesOf(RouteDetailDto route) =>
    <List<List<double>>>[
      for (final TrackDto t in route.tracks) t.line.coordinates,
    ];

/// Les couleurs du vent sur [route] pour [leg] (`PdlMapTrack.segmentColors`),
/// **mémorisées par (leg, parcours)** — le [ShownRoute] est le même objet
/// pour le même DTO (`.shown`) : sur un parcours de plusieurs milliers de
/// sommets, les recalculer à chaque `build` coûterait une interpolation par
/// segment pour un résultat identique — et `PdlMapTrack.==` compare la liste
/// élément par élément.
///
/// Une valeur **continue** de -1 (de face) à 1 (dans le dos), lue sur le vent
/// interpolé entre les points de prévision (ledger `WEB-245`) : en gris, il est
/// de travers ou trop faible pour compter. En [WindColoring.difficulty], la
/// couleur de la pente équivalente (ledger `WEB-247`).
///
/// La mémoire s'accroche au leg (même objet tant que le provider de la météo
/// le garde) et part avec lui ; deux étapes d'un voyage qui roulent le même
/// parcours ont chacune la leur. Un tronçon sans vent connu prend le bleu
/// neutre de la pente (`MapPalette.slopeNeutral`) **partout**
/// — groupe, sortie solo, étape, voyage (ledger `MOB-105`) : ni la couleur
/// d'un groupe ou d'une étape, qui pourrait se lire comme un vent, ni le gris,
/// qui dit « travers ».
List<Color> weatherTrackColors(
  ShownRoute route,
  WeatherLegDto leg, {
  required MapPalette palette,
  WindColoring coloring = WindColoring.wind,
}) {
  final _WindColors? memo = _windMemo[leg];
  if (memo != null &&
      identical(memo.route, route) &&
      identical(memo.palette, palette) &&
      memo.coloring == coloring) {
    return memo.colors;
  }
  final List<Color> colors = <Color>[
    for (final double? v in routeWindValues(
      route.lines,
      leg.checkpoints,
      coloring,
    ))
      v == null
          ? palette.slopeNeutral
          : coloring == WindColoring.wind
          ? palette.windAlignmentColor(v)
          : palette.difficultyColor(v),
  ];
  _windMemo[leg] = _WindColors(route, colors, palette, coloring);
  return colors;
}

/// Les couleurs de [route] dans le mode [colorBy] (`PdlMapTrack.segmentColors`)
/// — déjà résolu par l'appelant : le vent et la difficulté seulement avec
/// [windLeg], le revêtement seulement s'il est connu. Un mode qui n'a pas de
/// quoi se dessiner retombe sur la pente.
///
/// Partagé par la carte d'une sortie, qui colore le parcours d'un groupe
/// (`RideGroupsMap`), et celle d'un voyage, qui colore celui d'une étape.
List<Color> routeLayerSegmentColors(
  RouteDetailDto route,
  RouteColorBy colorBy, {
  WeatherLegDto? windLeg,
  required MapPalette palette,
}) => switch (colorBy) {
  RouteColorBy.wind when windLeg != null => weatherTrackColors(
    route.shown,
    windLeg,
    palette: palette,
    coloring: WindColoring.wind,
  ),
  RouteColorBy.difficulty when windLeg != null => weatherTrackColors(
    route.shown,
    windLeg,
    palette: palette,
    coloring: WindColoring.difficulty,
  ),
  RouteColorBy.surface =>
    surfaceSegmentColors(route.tracks, palette) ??
        gradeSegmentColors(route.tracks, palette: palette),
  _ => gradeSegmentColors(route.tracks, palette: palette),
};

/// Les pastilles et la goutte de [leg] sur [route] (ledger `MOB-92`), sur la
/// carte encastrée comme en plein écran (ledger `MOB-107`) : encastrée, leur
/// toucher ouvre le plein écran (`PdlMapHero.openFullscreen`), en plein
/// écran leur feuille ([openWeatherMapMarker]). Seules les **positions** sont mémorisées, par (leg,
/// parcours) : elles chaînent toutes les distances du parcours. Les libellés
/// se refont à chaque appel — ils suivent la langue et le format horaire du
/// téléphone, que la mémoire ne verrait pas changer.
///
/// [idPrefix] distingue les marqueurs de plusieurs legs sur une même carte
/// (les étapes d'un voyage) ; [openWeatherMapMarker] le reçoit à l'identique.
List<PdlMapMarker> weatherMarkersOnRoute(
  ShownRoute route,
  WeatherLegDto leg, {
  required UnitSystem units,
  required String? timezone,
  String idPrefix = '',
}) {
  final _WeatherPoints? memo = _pointsMemo[leg];
  final List<LngLat?> points;
  if (memo != null && identical(memo.route, route)) {
    points = memo.points;
  } else {
    points = rideWeatherMarkerPoints(route.lines, leg);
    _pointsMemo[leg] = _WeatherPoints(route, points);
  }
  return rideWeatherMapMarkers(
    points: points,
    leg: leg,
    units: units,
    timezone: timezone,
    idPrefix: idPrefix,
  );
}

final Expando<_WindColors> _windMemo = Expando<_WindColors>(
  'weatherMapWindColors',
);

final Expando<_WeatherPoints> _pointsMemo = Expando<_WeatherPoints>(
  'weatherMapPoints',
);

/// Une entrée de la mémoire des couleurs du vent d'un leg.
class _WindColors {
  const _WindColors(this.route, this.colors, this.palette, this.coloring);

  final ShownRoute route;
  final List<Color> colors;
  final MapPalette palette;
  final WindColoring coloring;
}

/// Une entrée de la mémoire des positions météo d'un leg.
class _WeatherPoints {
  const _WeatherPoints(this.route, this.points);

  final ShownRoute route;
  final List<LngLat?> points;
}
