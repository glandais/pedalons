import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';

/// Une couche de la carte d'une sortie : **un parcours**, jamais un groupe.
@immutable
class RideRouteLayer {
  const RideRouteLayer({
    required this.routeSlug,
    required this.colorIndex,
    required this.groupIds,
    required this.groupNames,
  });

  final String routeSlug;

  /// L'indice de la couleur dans `MapPalette.multiTrack` — l'ordre d'apparition
  /// du parcours, pas le `sortOrder` d'un groupe.
  final int colorIndex;

  /// Les groupes qui roulent ce parcours, dans l'ordre des groupes.
  final List<String> groupIds;
  final List<String> groupNames;

  /// Le nom de la couche : ses groupes joints par « · ».
  String get label => groupNames.join(' · ');
}

/// Les couches de la carte d'une sortie : **une par parcours distinct**.
///
/// Ceux des groupes dans leur ordre — l'ordre du web (`rideMapRoutes`), qui
/// numérote les couleurs : une sortie doit montrer les mêmes teintes sur les
/// deux clients. Une sortie n'a de parcours qu'à travers ses groupes. Plusieurs
/// groupes sur un même parcours partagent une couche, donc une couleur.
List<RideRouteLayer> rideRouteLayers(RideDto ride) {
  final Map<String, List<RideGroupDto>> bySlug = <String, List<RideGroupDto>>{};
  for (final RideGroupDto group in ride.groups) {
    final String? slug = group.routeSlug;
    if (slug == null) continue;
    (bySlug[slug] ??= <RideGroupDto>[]).add(group);
  }
  return <RideRouteLayer>[
    for (final (int i, MapEntry<String, List<RideGroupDto>> e)
        in bySlug.entries.indexed)
      RideRouteLayer(
        routeSlug: e.key,
        colorIndex: i,
        groupIds: <String>[for (final RideGroupDto g in e.value) g.id],
        groupNames: <String>[for (final RideGroupDto g in e.value) g.name],
      ),
  ];
}

/// L'indice de couleur du parcours d'un groupe — celui de sa couche ; `null`
/// pour un groupe sans parcours, qui n'a pas de tracé à rappeler : ni sa carte
/// ni sa pastille ne portent alors de trait (ledger `MOB-268`).
int? groupTrackColorIndex(RideDto ride, RideGroupDto group) {
  final String? slug = group.routeSlug;
  if (slug == null) return null;
  for (final RideRouteLayer layer in rideRouteLayers(ride)) {
    if (layer.routeSlug == slug) return layer.colorIndex;
  }
  return null;
}

/// Le groupe à sélectionner quand on touche le parcours [routeSlug] : le
/// groupe [current] s'il le roule déjà, sinon le premier qui le roule, sinon
/// `null`.
String? groupForRoute(RideDto ride, String routeSlug, {String? current}) {
  String? first;
  for (final RideGroupDto g in ride.groups) {
    if (g.routeSlug != routeSlug) continue;
    if (g.id == current) return g.id;
    first ??= g.id;
  }
  return first;
}
