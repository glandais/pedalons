import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/detail_source_button.dart';
import '../../../../keys.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/route_surface_section.dart';
import '../../../routes/presentation/widgets/route_waypoints_section.dart';
import '../../../routes/presentation/widgets/waypoint_selection.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_group_selection_provider.dart';
import 'ride_route_profile.dart';

/// Le profil altimétrique du groupe sélectionné (écran 12), en 110 px.
///
/// C'est un **enrichissement** : son chargement n'empêche rien, son échec ne
/// produit pas d'écran d'erreur mais une ligne discrète et un « Réessayer ».
/// Le reste de la sortie reste lisible et interactif dans les deux cas.
class RideElevationSection extends ConsumerWidget {
  const RideElevationSection({
    super.key,
    required this.teamSlug,
    required this.rideSlug,
    required this.routeSlug,
    this.distance,
    this.elevationGain,
    this.colorBy = RouteColorBy.grade,
    this.windLeg,
    this.showSurfaces = true,
    this.detailLayout = false,
    this.detailTitle,
  });

  final String teamSlug;
  final String rideSlug;

  /// Le parcours du groupe sélectionné. Change avec la sélection, mais aucun
  /// appel réseau ne s'ensuit : la géométrie de tous les groupes est déjà dans
  /// le lot chargé pour la carte, profil compris.
  final String routeSlug;

  final double? distance;
  final double? elevationGain;

  /// Le mode de la carte, partagé ; la pente quand ses données manquent à ce
  /// parcours. Le profil n'a plus d'interrupteur à lui (ledger `MOB-224`).
  final RouteColorBy colorBy;

  /// Le leg météo de ce parcours, dès qu'une prévision existe : l'info-bulle dit
  /// le vent du point et la pente équivalente dans tous les modes (`MOB-222`).
  /// En Météo ou en Difficulté, le profil gagne aussi sous son aire la bande du vent ou ses barres
  /// recolorées (ledger `MOB-106`, `WEB-245`, `WEB-247`).
  final WeatherLegDto? windLeg;

  /// La répartition du revêtement : pas pour un parcours parmi plusieurs
  /// (ledger `MOB-224`).
  final bool showSurfaces;

  /// La mise en page des écrans de détail refondus (ledger `MOB-134`,
  /// maquette `groupe-mobile-cible`, `RideRouteSection`) : l'en-tête
  /// « Profil » et son bouton ⓘ (la source des altitudes, à la place du
  /// crédit sous le profil, et sans le résumé distance · dénivelé que les
  /// tuiles portent), le revêtement et sa source derrière ⓘ, et **pas** les
  /// points du parcours — l'appelant les pose, repliés, sous ses actions.
  final bool detailLayout;

  /// L'en-tête du profil en [detailLayout] ; « Profil » par défaut. Une sortie
  /// à plusieurs groupes dit « Profil du groupe sélectionné » (maquettes
  /// `sortie-groupes-*-mobile-cible`, docs/LEDGER_*.md MOB-134, lot 8).
  final String? detailTitle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);

    final RouteRef routeRef = RouteRef(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      routeSlug: routeSlug,
    );
    final RouteDetailDto? route = ref
        .watch(rideRouteGeometryProvider(routeRef))
        .value;
    final List<TrackDto> tracks = route?.tracks ?? const <TrackDto>[];
    final List<WaypointDto> waypoints =
        route?.waypoints ?? const <WaypointDto>[];
    final WaypointSelectionController selection = ref.watch(
      rideWaypointSelectionProvider(
        RideKey(teamSlug: teamSlug, rideSlug: rideSlug),
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (detailLayout)
          Row(
            children: <Widget>[
              Flexible(
                child: Text(
                  detailTitle ?? 'rides.routeSection.profile'.tr(),
                  style: t.bodyStrong,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              DetailSourceButton(
                key: keys.rideRoute.profileSource,
                semanticLabel: 'rides.routeSection.profileSourceTitle'.tr(),
                onPressed: () => showDetailSourceSheet(
                  context,
                  key: keys.rideRoute.profileSourceSheet,
                  title: 'rides.routeSection.profileSourceTitle'.tr(),
                  text: 'routes.elevationCredit'.tr(),
                ),
              ),
            ],
          )
        else
          Row(
            children: <Widget>[
              Expanded(
                child: Text(
                  'rides.selectedGroupProfile'.tr(),
                  style: t.xs.copyWith(
                    color: c.text,
                    fontWeight: FontWeight.w600,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (_summary(units) != null) Text(_summary(units)!, style: t.xs),
            ],
          ),
        const SizedBox(height: 6),
        RideRouteProfile(
          routeRef: routeRef,
          mode: colorBy,
          windLeg: windLeg,
          credit: detailLayout ? null : 'routes.elevationCredit'.tr(),
        ),
        // L'espace n'est posé que si la section rend quelque chose.
        if (showSurfaces &&
            (hasTrackSurfaces(tracks) ||
                trackSurfacesPending(tracks))) ...<Widget>[
          const SizedBox(height: PdlSpacing.section),
          RouteSurfaceSection(
            tracks: tracks,
            sourceInfoKey: detailLayout ? keys.rideRoute.surfaceSource : null,
          ),
        ],
        if (!detailLayout && waypoints.isNotEmpty) ...<Widget>[
          const SizedBox(height: PdlSpacing.section),
          RouteWaypointsSection(
            waypoints: waypoints,
            selection: selection,
            onSelect: (String key, WaypointDto _) =>
                selection.select(key, move: PdlWaypointMove.center),
          ),
        ],
      ],
    );
  }

  String? _summary(UnitSystem units) {
    final List<String> parts = <String>[
      if (distance != null) AppFormatters.formatDistance(distance!, units),
      if (elevationGain != null)
        AppFormatters.formatElevationGain(elevationGain!, units),
    ];
    return parts.isEmpty ? null : parts.join(' · ');
  }
}
