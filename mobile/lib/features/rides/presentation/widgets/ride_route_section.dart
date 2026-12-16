import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../keys.dart';
import '../../../routes/domain/route_color_mode.dart';
import '../../../routes/domain/route_climbs.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/track_key.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/climb_detail_sheet.dart';
import '../../../routes/presentation/widgets/route_climbs_section.dart';
import '../../../routes/providers/route_detail_provider.dart' show RouteClimbs;
import '../../../routes/presentation/widgets/route_waypoints_section.dart';
import '../../../routes/presentation/widgets/waypoint_selection.dart';
import '../../domain/ride_climb_columns.dart';
import '../../domain/ride_route_layers.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_group_selection_provider.dart';
import 'ride_elevation_section.dart';
import 'ride_groups_map.dart';

/// La section « Parcours » d'une sortie (ledger `MOB-134`, KIT §8, maquettes
/// `groupe-mobile-cible`, `sortie-solo-mobile-cible`) :
///
/// 1. le titre « Parcours », au-dessus de la carte ;
/// 2. la carte pleine largeur, à `PdlMetrics.detailMapHeight` ([RideGroupsMap]) ;
/// 3. l'interrupteur de la carte, de son plein écran et du profil
///    ([RideMapColorSwitch]) : Pente | Revêtement | Météo | Difficulté (ledger
///    `MOB-105`), ou « Parcours | Météo | Difficulté » sur une carte à une
///    couleur par parcours (ledgers `MOB-224`, `WEB-247`) ;
/// 4. « Profil » et son ⓘ (la source des altitudes), le profil à
///    `PdlMetrics.detailElevation`, la barre de revêtement, sa légende et son
///    ⓘ (OpenStreetMap), sauf sur une carte à plusieurs parcours —
///    [RideElevationSection] en `detailLayout` ;
/// 5. « Détails », qui pousse la fiche du parcours — « GPS » est dans
///    l'en-tête de l'écran (docs/LEDGER_*.md MOB-184) ;
/// 6. « Points du parcours » dans un [PdlDisclosure] **replié** — seulement
///    quand la carte ne montre qu'un parcours (KIT §8).
///
/// Elle remplace la carte, le profil et les actions de l'ancien onglet Aperçu
/// d'un groupe, et la carte et le profil du détail d'une sortie solo ou sans
/// groupe (lot 7) et d'une sortie à plusieurs groupes (lot 8) :
///
/// * **vue d'un groupe** (ledger `MOB-244`) — [group] et [focusGroup] le
///   groupe : tous les tracés, le sien coloré comme un parcours, les autres
///   en bleu neutre ; son profil, « Détails » et ses points ;
/// * **sortie solo** — [group] son groupe : la carte de la sortie (une couche,
///   ou deux si le groupe roule un autre parcours) ;
/// * **sortie sans groupe** — [group] nul : le parcours de la sortie ;
/// * **plusieurs groupes, vue « Tous »** — [group] le groupe sélectionné,
///   [actions] faux : toutes les couches, la pilule du groupe affiché, et
///   « Parcours | Pente | Revêtement » qui ouvrent un groupe dans ce calque
///   ([onOpenLayer], ledger `MOB-245`), puis « Météo | Difficulté » quand la
///   personne est inscrite dans un groupe
///   qui a une prévision : le vent sur le parcours de **son** groupe
///   ([weatherLeg], le leg de ce groupe-là) —, « Profil du groupe
///   sélectionné » ([profileTitle]) ; ni « Détails » ni légende — le groupe affiché se choisit par sa carte de groupe (KIT §8).
///
/// Rien n'est rendu sans parcours à montrer ([shows]). Aucune requête de
/// plus : la géométrie vient du lot de la carte, la météo de l'appelant.
class RideRouteSection extends ConsumerStatefulWidget {
  const RideRouteSection({
    super.key,
    required this.rideKey,
    required this.ride,
    this.group,
    this.focusGroup,
    this.onGroupTapped,
    this.onOpenLayer,
    this.weatherLeg,
    this.weatherAttribution,
    this.cursorDistance,
    this.colorByKey,
    this.mapKey,
    this.actions = true,
    this.profileTitle,
  });

  final RideKey rideKey;
  final RideDto ride;

  /// Le groupe dont la section montre le parcours et les chiffres : celui de
  /// la page, ou le groupe unique d'une sortie solo ; `null` pour une sortie
  /// sans groupe.
  final RideGroupDto? group;

  /// Le groupe de la vue choisie sur la page de la sortie (ledger `MOB-244`) :
  /// son parcours est celui de la section, et la carte le met en avant
  /// ([RideGroupsMap.focusGroup]). `null` : la sortie entière.
  final RideGroupDto? focusGroup;

  /// Le toucher d'un autre tracé sur la vue d'un groupe
  /// ([RideGroupsMap.onGroupTapped]).
  final ValueChanged<RideGroupDto>? onGroupTapped;

  /// Sur la vue « Tous » d'une sortie à plusieurs groupes : un calque Pente ou
  /// Revêtement choisi sous la carte ouvre la vue de ce groupe
  /// ([RideMapColorSwitch.onOpenLayer], ledger `MOB-245`). L'interrupteur
  /// devient « Parcours | Pente | Revêtement | Météo | Difficulté ».
  final void Function(RideGroupDto group, RouteColorBy mode)? onOpenLayer;

  /// Le leg météo de [group] — à plusieurs groupes, celui du groupe où la
  /// personne est inscrite, quel que soit le groupe sélectionné
  /// (`rideMapWeatherGroup`) —, `null` sans prévision chargée : il propose le
  /// mode « Météo » de la carte (ledgers `MOB-91`, `MOB-94`, `MOB-152`).
  final WeatherLegDto? weatherLeg;

  /// Le crédit des prévisions, porté par la légende du mode « Météo ».
  final WeatherAttributionDto? weatherAttribution;

  /// Le réticule d'un point de la frise météo, en mètres chaînés (ledger
  /// `MOB-93`) ; `null` : aucun.
  final double? cursorDistance;

  /// La clé de l'interrupteur sous la carte ; `keys.rideGroup.mapColorBy`
  /// par défaut.
  final Key? colorByKey;

  /// Posée sur la carte : l'ancre d'un défilement qui la remonte à l'écran
  /// (le réticule d'un point de la frise météo, ledger `MOB-134`).
  final Key? mapKey;

  /// « Détails » sous le profil. « GPS » est dans l'en-tête de l'écran
  /// (docs/LEDGER_*.md MOB-184).
  final bool actions;

  /// L'en-tête du profil ; « Profil » par défaut.
  final String? profileTitle;

  /// Le parcours que la section montre : celui de [focusGroup] sur la vue
  /// d'un groupe, sinon celui sélectionné sur la carte de la sortie.
  static String? routeSlugOf(
    WidgetRef ref,
    RideKey rideKey,
    RideDto ride, {
    RideGroupDto? focusGroup,
  }) {
    if (focusGroup != null) return focusGroup.routeSlug;
    return resolvedRideRouteSlug(ref, rideKey, ride);
  }

  /// La section a-t-elle un parcours à montrer ? Sur la vue d'un groupe, le
  /// sien : sans lui, « Parcours à venir » tient sa place.
  static bool shows(RideDto ride, {RideGroupDto? focusGroup}) {
    if (focusGroup != null) return focusGroup.routeSlug != null;
    return rideRouteLayers(ride).isNotEmpty;
  }

  @override
  ConsumerState<RideRouteSection> createState() => _RideRouteSectionState();
}

class _RideRouteSectionState extends ConsumerState<RideRouteSection> {
  /// La carte ne montre-t-elle qu'un parcours ?
  bool get _single =>
      widget.focusGroup != null || rideRouteLayers(widget.ride).length <= 1;

  @override
  Widget build(BuildContext context) {
    final RideDto ride = widget.ride;
    final RideGroupDto? group = widget.group;
    final RideGroupDto? focus = widget.focusGroup;
    if (!RideRouteSection.shows(ride, focusGroup: focus)) {
      return const SizedBox.shrink();
    }
    final RideKey rideKey = widget.rideKey;
    final String? routeSlug = RideRouteSection.routeSlugOf(
      ref,
      rideKey,
      ride,
      focusGroup: focus,
    );

    // L'interrupteur unique de la carte et du profil (ledger `MOB-105`).
    final bool likeRoute = rideMapColorsLikeRoute(ride, focus);
    final List<RouteColorBy> modes = rideMapColorModes(
      ref,
      rideKey: rideKey,
      ride: ride,
      focusGroup: focus,
      weatherLeg: widget.weatherLeg,
    );
    final RouteColorBy colorBy = resolveRouteColorBy(
      ref.watch(rideMapColorModeProvider(rideKey)),
      modes,
    );
    final RideGroupDto? weatherGroup = rideMapWeatherGroup(ride, focus);
    // Sur « Tous », les calques d'un parcours à côté de « Parcours » (ledger
    // `MOB-245`) : un seul calque suffit à montrer l'interrupteur.
    final bool opensLayers =
        widget.onOpenLayer != null && focus == null && !likeRoute;
    final List<RouteColorBy> switchModes = opensLayers
        ? rideMapAllViewModes(ref, rideKey: rideKey, ride: ride, modes: modes)
        : modes;
    final bool showsSwitch = opensLayers
        ? switchModes.isNotEmpty
        : modes.length > 1;

    const EdgeInsets side = EdgeInsets.symmetric(
      horizontal: PdlSpacing.section,
    );

    return DetailSection(
      title: 'rides.routeSection.title'.tr(),
      bleed: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          KeyedSubtree(
            key: widget.mapKey,
            child: RideGroupsMap(
              rideKey: rideKey,
              ride: ride,
              focusGroup: focus,
              onGroupTapped: widget.onGroupTapped,
              weatherLeg: widget.weatherLeg,
              weatherAttribution: widget.weatherAttribution,
              cursorDistance: widget.cursorDistance,
            ),
          ),
          if (showsSwitch)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                PdlSpacing.section,
                PdlSpacing.chipGap,
                PdlSpacing.section,
                0,
              ),
              child: RideMapColorSwitch(
                key: widget.colorByKey ?? keys.rideGroup.mapColorBy,
                rideKey: rideKey,
                ride: ride,
                focusGroup: focus,
                modes: switchModes,
                value: colorBy,
                onOpenLayer: opensLayers ? widget.onOpenLayer : null,
              ),
            ),
          if (routeSlug != null) ...<Widget>[
            Padding(
              padding: const EdgeInsets.fromLTRB(
                PdlSpacing.section,
                PdlSpacing.section,
                PdlSpacing.section,
                0,
              ),
              child: RideElevationSection(
                teamSlug: ride.team.slug,
                rideSlug: ride.slug,
                routeSlug: routeSlug,
                distance: group?.distance,
                elevationGain: group?.elevationGain,
                colorBy: colorBy,
                showSurfaces: _single,
                // Le vent du profil (ledger `MOB-106`, `MOB-222`) : seulement
                // pour le parcours qu'il concerne.
                windLeg:
                    modes.contains(RouteColorBy.wind) &&
                        (likeRoute || routeSlug == weatherGroup?.routeSlug)
                    ? widget.weatherLeg
                    : null,
                detailLayout: true,
                detailTitle: widget.profileTitle,
              ),
            ),
            Padding(
              padding: side,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  if (widget.actions) ...<Widget>[
                    const SizedBox(height: PdlSpacing.chipGap),
                    _actions(ride, routeSlug),
                  ],
                  ..._waypoints(ride, routeSlug),
                  ..._climbs(ride, rideClimbSlug(ride, focus)),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  /// « Détails », qui pousse la fiche du parcours.
  Widget _actions(RideDto ride, String routeSlug) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: PdlButton(
      key: keys.rideRoute.details,
      label: 'common.details'.tr(),
      icon: PdlIcons.route,
      variant: PdlButtonVariant.text,
      size: PdlButtonSize.sm,
      onPressed: () => context.push(Paths.route(ride.team.slug, routeSlug)),
    ),
  );

  /// « Points du parcours », replié — seulement sur une carte d'un seul
  /// parcours (KIT §8).
  List<Widget> _waypoints(RideDto ride, String routeSlug) {
    if (!_single) return const <Widget>[];
    final RideKey rideKey = widget.rideKey;
    final List<WaypointDto> waypoints =
        ref
            .watch(
              rideRouteGeometryProvider(
                RouteRef(
                  teamSlug: ride.team.slug,
                  rideSlug: rideKey.rideSlug,
                  routeSlug: routeSlug,
                ),
              ),
            )
            .value
            ?.waypoints ??
        const <WaypointDto>[];
    if (waypoints.isEmpty) return const <Widget>[];
    final WaypointSelectionController selection = ref.watch(
      rideWaypointSelectionProvider(rideKey),
    );
    return <Widget>[
      const SizedBox(height: PdlSpacing.chipGap),
      PdlDisclosure(
        key: keys.rideRoute.waypoints,
        title: 'routes.waypoints.title'.tr(),
        subtitles: <String>['routes.waypoints.count'.plural(waypoints.length)],
        child: RouteWaypointsSection(
          waypoints: waypoints,
          selection: selection,
          showHeader: false,
          onSelect: (String key, WaypointDto _) =>
              selection.select(key, move: PdlWaypointMove.center),
        ),
      ),
    ];
  }

  /// « Cols et montées » du parcours de la vue, replié (ledger `MOB-266`) :
  /// rien sans parcours, sans montée ni géométrie chargée, et rien sur
  /// « Tous » ([climbSlug] nul), qui les range par parcours. Taper une ligne
  /// ouvre sa feuille de détail ; l'état de la montée ouverte est celui de la
  /// fiche du même parcours.
  List<Widget> _climbs(RideDto ride, String? climbSlug) {
    if (climbSlug == null) return const <Widget>[];
    final RouteDetailDto? route = ref
        .watch(
          rideRouteGeometryProvider(
            RouteRef(
              teamSlug: ride.team.slug,
              rideSlug: widget.rideKey.rideSlug,
              routeSlug: climbSlug,
            ),
          ),
        )
        .value;
    if (route == null) return const <Widget>[];
    final ShownRoute shown = route.shown;
    final int count = routeClimbRefs(shown.tracks).length;
    if (count == 0) return const <Widget>[];
    final RouteKey key = RouteKey(
      teamSlug: ride.team.slug,
      routeSlug: climbSlug,
    );
    return <Widget>[
      const SizedBox(height: PdlSpacing.chipGap),
      PdlDisclosure(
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
    ];
  }
}
