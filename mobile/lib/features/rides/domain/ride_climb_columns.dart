import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../routes/domain/route_climbs.dart';
import '../providers/ride_detail_provider.dart';
import 'ride_route_layers.dart';

/// Le parcours dont la page d'une sortie montre les montées (ledger
/// `MOB-266`) : celui du groupe de la vue ([focus]), sinon l'unique parcours
/// d'une sortie solo ou sans groupe ; `null` sur « Tous » d'une sortie à
/// plusieurs groupes, qui les range par parcours ([rideClimbColumns]).
String? rideClimbSlug(RideDto ride, RideGroupDto? focus) {
  if (focus != null) return focus.routeSlug;
  if (ride.groups.length > 1) return null;
  final List<RideRouteLayer> layers = rideRouteLayers(ride);
  return layers.length == 1 ? layers.single.routeSlug : null;
}

/// Une colonne de « Cols et montées » sur « Tous » : un parcours, et les
/// groupes qui le roulent — ou un groupe sans parcours, seul.
@immutable
class RideClimbColumn {
  const RideClimbColumn({
    required this.routeSlug,
    required this.groups,
    required this.colorIndex,
  });

  /// `null` : le groupe n'a pas (encore) de parcours.
  final String? routeSlug;

  /// Les groupes de la colonne, dans l'ordre de la sortie.
  final List<RideGroupDto> groups;

  /// L'indice de la couleur du tracé dans `MapPalette.multiTrack` — celui de
  /// sa couche ([RideRouteLayer.colorIndex]). `0` sans parcours.
  final int colorIndex;
}

/// Les colonnes de « Tous » : une par parcours distinct, dans l'ordre du
/// premier groupe qui le roule ; deux groupes sur un même parcours en font une
/// seule, et chaque groupe sans parcours a la sienne.
List<RideClimbColumn> rideClimbColumns(RideDto ride) {
  final Map<String, int> colors = <String, int>{
    for (final RideRouteLayer l in rideRouteLayers(ride))
      l.routeSlug: l.colorIndex,
  };
  final List<RideClimbColumn> columns = <RideClimbColumn>[];
  final Map<String, List<RideGroupDto>> bySlug = <String, List<RideGroupDto>>{};
  for (final RideGroupDto g in ride.groups) {
    final String? slug = g.routeSlug;
    if (slug == null) {
      columns.add(
        RideClimbColumn(
          routeSlug: null,
          groups: <RideGroupDto>[g],
          colorIndex: 0,
        ),
      );
      continue;
    }
    final List<RideGroupDto>? shared = bySlug[slug];
    if (shared != null) {
      shared.add(g);
      continue;
    }
    final List<RideGroupDto> groups = bySlug[slug] = <RideGroupDto>[g];
    columns.add(
      RideClimbColumn(
        routeSlug: slug,
        groups: groups,
        colorIndex: colors[slug] ?? 0,
      ),
    );
  }
  return columns;
}

/// Au moins une colonne a-t-elle une montée ? Faux tant qu'aucune géométrie
/// n'est chargée.
bool rideHasClimbs(
  List<RideClimbColumn> columns,
  Map<String, RouteDetailDto> geometries,
) {
  for (final RideClimbColumn c in columns) {
    final RouteDetailDto? route = c.routeSlug == null
        ? null
        : geometries[c.routeSlug];
    if (route != null && routeClimbRefs(route.tracks).isNotEmpty) return true;
  }
  return false;
}

/// Le groupe que s'ouvre en touchant une montée de [column] : celui de la
/// personne s'il roule ce parcours, sinon le premier dans l'ordre de la sortie.
RideGroupDto rideClimbTarget(RideClimbColumn column, RideDto ride) {
  final RideGroupDto? mine = ride.joinedGroup;
  if (mine != null) {
    for (final RideGroupDto g in column.groups) {
      if (g.id == mine.id) return g;
    }
  }
  return column.groups.first;
}
