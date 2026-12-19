import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../routes/domain/route_color_mode.dart';
import '../../../routes/domain/route_wind.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/domain/track_wind_bars.dart';
import '../../../routes/presentation/widgets/trace_profile.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_group_selection_provider.dart';

/// Le profil d'un parcours d'une sortie et son échelle ([TraceProfile]), sur la
/// page et dans le tiroir du plein écran (docs/LEDGER_*.md MOB-223). Aucun
/// appel de plus : la géométrie vient du lot de la carte.
class RideRouteProfile extends ConsumerWidget {
  const RideRouteProfile({
    super.key,
    required this.routeRef,
    required this.mode,
    this.windLeg,
    this.cursor,
    this.height = PdlMetrics.elevationMedium,
    this.credit,
    this.profileKey,
  });

  final RouteRef routeRef;
  final RouteColorBy mode;

  /// Le leg de ce parcours dès qu'une prévision existe, quel que soit le mode.
  final WeatherLegDto? windLeg;

  /// Le réticule partagé avec la carte ; `null` : le profil tient le sien.
  final ValueNotifier<double?>? cursor;
  final double height;
  final String? credit;
  final Key? profileKey;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final MapTone tone = toneOfBrightness(Theme.of(context).brightness);
    final RideKey rideKey = RideKey(
      teamSlug: routeRef.teamSlug,
      rideSlug: routeRef.rideSlug,
    );
    final WeatherLegDto? leg = windLeg;
    return TraceProfile(
      samples: ref.watch(rideRouteElevationProvider(routeRef)),
      mode: mode,
      onRetry: () => ref.invalidate(rideRouteGeometriesProvider(rideKey)),
      grades: ref
          .watch(rideRouteGradeBarsProvider((route: routeRef, tone: tone)))
          .value,
      surfaces: ref.watch(rideRouteSurfaceBarsProvider(routeRef)).value,
      windLegend: profileWindLegend(leg, mode),
      wind: leg == null
          ? null
          : ref
                .watch(
                  rideRouteWindBarsProvider(
                    WindBarsKey<RouteRef>(
                      routeRef,
                      leg,
                      tone: tone,
                      coloring: windColoringOf(mode) ?? WindColoring.wind,
                    ),
                  ),
                )
                .value,
      waypoints:
          ref.watch(rideRouteGeometryProvider(routeRef)).value?.waypoints ??
          const <WaypointDto>[],
      selection: ref.watch(rideWaypointSelectionProvider(rideKey)),
      cursor: cursor,
      height: height,
      credit: credit,
      profileKey: profileKey,
    );
  }
}
