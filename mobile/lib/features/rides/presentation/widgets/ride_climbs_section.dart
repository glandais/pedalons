import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../keys.dart';
import '../../../routes/domain/route_climbs.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/track_key.dart';
import '../../../routes/presentation/widgets/climb_detail_sheet.dart';
import '../../../routes/presentation/widgets/route_climbs_section.dart';
import '../../../routes/providers/route_detail_provider.dart' show RouteClimbs;
import '../../domain/ride_climb_columns.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_group_selection_provider.dart';

/// « Cols et montées » du parcours de la vue, replié (ledger `MOB-266`) : rien
/// sans parcours, sans montée ni géométrie chargée, et rien sur « Tous »
/// ([rideClimbSlug] nul), qui les range par parcours. Placée sous les personnes
/// inscrites, comme sur le site. Taper une ligne ouvre sa feuille de détail ;
/// l'état de la montée ouverte est celui de la fiche du même parcours.
class RideClimbsSection extends ConsumerWidget {
  const RideClimbsSection({
    super.key,
    required this.rideKey,
    required this.ride,
    this.focusGroup,
    this.padding = EdgeInsets.zero,
  });

  final RideKey rideKey;
  final RideDto ride;

  /// Le groupe de la vue ; `null` sur une sortie solo ou sur « Tous ».
  final RideGroupDto? focusGroup;

  /// Marge autour de la section, qui disparaît avec elle.
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final String? climbSlug = rideClimbSlug(ride, focusGroup);
    if (climbSlug == null) return const SizedBox.shrink();
    final RouteDetailDto? route = ref
        .watch(
          rideRouteGeometryProvider(
            RouteRef(
              teamSlug: ride.team.slug,
              rideSlug: rideKey.rideSlug,
              routeSlug: climbSlug,
            ),
          ),
        )
        .value;
    if (route == null) return const SizedBox.shrink();
    final ShownRoute shown = route.shown;
    final int count = routeClimbRefs(shown.tracks).length;
    if (count == 0) return const SizedBox.shrink();
    final RouteKey key = RouteKey(
      teamSlug: ride.team.slug,
      routeSlug: climbSlug,
    );
    return Padding(
      padding: padding,
      child: PdlDisclosure(
        key: keys.rideRoute.climbs,
        title: 'routes.climbsTitle'.tr(),
        subtitles: <String>['routes.climbCount'.plural(count)],
        child: RouteClimbsSection(
          climbs: route.allClimbs,
          showHeader: false,
          onOpenClimb: (int n) =>
              showClimbDetail(context, route: shown, number: n, trackKey: key),
        ),
      ),
    );
  }
}
