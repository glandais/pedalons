import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import 'climb_sections.dart';

/// Une montée d'un parcours, avec son numéro et la piste qui la porte
/// (docs/LEDGER_*.md MOB-264).
///
/// `startDistance` / `endDistance` sont des mesures `M` de **cette** piste :
/// la géométrie, la pente et le revêtement de la montée se lisent sur
/// `tracks[trackIndex]`.
@immutable
class RouteClimbRef {
  const RouteClimbRef({
    required this.number,
    required this.trackIndex,
    required this.climb,
  });

  /// À partir de 1, dans l'ordre de la liste des montées — celui de
  /// `RouteClimbs.allClimbs`, et du `?montee=N` du site.
  final int number;
  final int trackIndex;
  final ClimbDto climb;
}

final Expando<List<RouteClimbRef>> _refsOf = Expando<List<RouteClimbRef>>(
  'routeClimbRefs',
);
final Expando<List<List<double>>> _pointsOf = Expando<List<List<double>>>(
  'climbPoints',
);

/// Les montées de [tracks], toutes pistes confondues, dans l'ordre du serveur.
/// Le même résultat pour la même liste de pistes (celle du DTO).
List<RouteClimbRef> routeClimbRefs(List<TrackDto> tracks) =>
    _refsOf[tracks] ??= _computeRefs(tracks);

/// Les points de [climb] sur [track], **le même objet d'un appel à l'autre** :
/// `PdlMapTrack.==` compare les lignes par identité, et une géométrie neuve à
/// chaque `build` ferait reposer toutes les couches de la carte.
List<List<double>> climbLine(TrackDto track, ClimbDto climb) =>
    _pointsOf[climb] ??= climbPoints(
      track.line.coordinates,
      climb.startDistance.toDouble(),
      climb.endDistance.toDouble(),
    );

List<RouteClimbRef> _computeRefs(List<TrackDto> tracks) {
  final List<RouteClimbRef> refs = <RouteClimbRef>[];
  for (int t = 0; t < tracks.length; t++) {
    for (final ClimbDto climb in tracks[t].climbs) {
      refs.add(
        RouteClimbRef(number: refs.length + 1, trackIndex: t, climb: climb),
      );
    }
  }
  return refs;
}
