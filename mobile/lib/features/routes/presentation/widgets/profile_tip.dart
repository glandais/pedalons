import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/utils/formatters.dart';
import '../../domain/route_waypoints.dart';
import '../../domain/route_wind.dart';
import '../../domain/track_slope_colors.dart';
import '../../domain/track_wind_bars.dart';
import 'route_surface_section.dart';

/// L'info-bulle du profil d'un parcours, la même dans tous les modes et la même
/// qu'au site (`ElevationChart`) — docs/LEDGER_*.md MOB-222, WEB-281 :
///
/// ```
/// 26,4 km · 392 m · 13,0 %
/// Asphalte
/// Vent dans le dos, 25 km/h
/// Équivalent 12,5 %
/// Ravitaillement : Café du Port
/// ```
///
/// Une ligne sans donnée ne s'écrit pas. [wind] est là dès qu'une prévision
/// existe ; avec [windShown] — Météo, Difficulté —, une barre au vent inconnu
/// le dit, plutôt que de laisser le bleu neutre sans explication.
String profileTip(
  ElevationReading reading, {
  required ElevationSamples samples,
  required UnitSystem units,
  GradeBars? grades,
  List<TrackSurface?>? surfaces,
  WindBars? wind,
  bool windShown = false,
  List<WaypointDto> waypoints = const <WaypointDto>[],
}) {
  final ElevationBar? bar = samples.barAt(reading.distance);
  final int index = bar == null ? -1 : samples.bars.indexOf(bar);
  T? at<T>(List<T?>? values) =>
      values != null && index >= 0 && index < values.length
      ? values[index]
      : null;

  final double? grade = grades == null ? reading.grade : at(grades.grades);
  final TrackSurface? surface = at(surfaces);
  final PointWind? pointWind = at(wind?.winds);
  final double? equivalent = pointWind == null ? null : at(wind?.equivalents);

  return <String>[
    <String>[
      AppFormatters.formatDistance(reading.distance, units),
      AppFormatters.formatAltitude(reading.elevation, units),
      if (grade != null) AppFormatters.formatGrade(grade),
    ].join(' · '),
    if (surface != null)
      surface == TrackSurface.unknown || surface == TrackSurface.$unknown
          ? 'routes.surfaceDetail.tipUnknown'.tr()
          : trackSurfaceLabel(surface),
    if (pointWind != null)
      'rides.weather.windTip'.tr(
        namedArgs: <String, String>{
          'wind': windSectorOf(pointWind.alignment).labelKey.tr(),
          'speed': AppFormatters.formatSpeed(pointWind.speed, units),
        },
      )
    else if (wind != null && windShown)
      'rides.weather.relativeWindUnknown'.tr(),
    if (equivalent != null)
      'rides.weather.equivalentTip'.tr(
        namedArgs: <String, String>{
          'grade': AppFormatters.formatGrade(equivalent),
        },
      ),
    for (final WaypointDto w in waypointsNear(
      waypoints,
      reading.distance,
      // La tolérance du site : un cran du profil, 50 m au moins.
      math.max(50, samples.totalDistance / 150),
    ))
      w.name.isEmpty
          ? waypointTypeOf(w.type).labelKey.tr()
          : 'routes.waypoints.tipNamed'.tr(
              namedArgs: <String, String>{
                'type': waypointTypeOf(w.type).labelKey.tr(),
                'name': w.name,
              },
            ),
  ].join('\n');
}
