import '../../../api/generated/export.dart';
import '../../routes/domain/route_climbs.dart';

/// Les chiffres d'« Cols et montées du voyage » (ledger `MOB-266`) : combien de
/// montées, combien portent un nom (`ClimbDto.name`), et leur dénivelé.
///
/// Le dénivelé est la somme des `elevationGain` **des montées**, pas le D+ des
/// étapes. Les étapes sans parcours, ou dont la géométrie n'est pas chargée
/// (au-delà de `kTripTrackStageCap`, signalé ailleurs), sont exclues ; deux
/// étapes sur un même parcours comptent chacune ses montées : chaque étape se
/// roule.
({int climbs, int named, double gain}) tripClimbSummary(
  List<TripStageDto> stages,
  Map<String, RouteDetailDto> geometries,
) {
  int climbs = 0;
  int named = 0;
  double gain = 0;
  for (final TripStageDto stage in stages) {
    final String? slug = stage.route?.slug;
    final RouteDetailDto? route = slug == null ? null : geometries[slug];
    if (route == null) continue;
    for (final RouteClimbRef r in routeClimbRefs(route.tracks)) {
      climbs++;
      if (r.climb.name != null) named++;
      gain += r.climb.elevationGain.toDouble();
    }
  }
  return (climbs: climbs, named: named, gain: gain);
}
