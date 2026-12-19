import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../keys.dart';
import '../../../rides/presentation/widgets/weather_map_layer.dart';
import '../../../routes/domain/route_climbs.dart';
import '../../../routes/domain/route_color_mode.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/track_key.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/climb_detail_sheet.dart';
import '../../../routes/presentation/widgets/route_climbs_section.dart';
import '../../../routes/presentation/widgets/route_cursor_controller.dart';
import '../../../routes/presentation/widgets/route_profile_block.dart';
import '../../../routes/presentation/widgets/route_surface_section.dart';
import '../../../routes/presentation/widgets/route_waypoints_section.dart';
import '../../../routes/presentation/widgets/waypoint_selection.dart';
import '../../../routes/providers/route_elevation_provider.dart';
import '../../domain/trip_weather_map.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_route_geometry_provider.dart';
import '../../providers/trip_stage_selection_provider.dart';
import 'trip_elevation.dart';
import 'trip_map.dart';

/// La section « Parcours » de la page d'un voyage, **une seule pour toutes les
/// vues** (ledger `MOB-261`, plan `2026-12-18-voyage-etapes-app.md` §3) : la
/// même instance de [TripMap] reste le premier enfant de sa colonne, sous
/// [mapKey], de « Tous » à une étape et retour — la vue native n'est pas
/// refaite.
///
/// * **« Tous »** ([focusStage] nul) : la carte de toutes les étapes, puis le
///   profil du voyage ([TripElevationSection]) ;
/// * **une étape qui a un parcours** : sa carte et son interrupteur
///   ([TripMap.focusStage]), son profil ([RouteProfileBlock], sur la
///   géométrie du lot lue par [TripRouteKey]), son revêtement, « Détails »
///   vers la fiche de son parcours, puis « Points du parcours » et « Cols et
///   montées » repliés ;
/// * **une étape sans parcours** : la carte, toutes les étapes en bleu
///   neutre, et rien d'autre — ni interrupteur, ni profil (§7, point 4).
///
/// Rien n'est rendu pour un voyage sans étape tracée ([TripMap.shows]). La
/// section n'appelle jamais `TripTracksController.ensure` : c'est la page qui
/// demande le parcours d'une étape au-delà du plafond.
class TripRouteSection extends ConsumerStatefulWidget {
  const TripRouteSection({
    super.key,
    required this.tripKey,
    required this.trip,
    this.focusStage,
    required this.selectedStageId,
    required this.onSelect,
    this.onStageTapped,
    this.onOpenLayer,
    this.cursor,
    this.onOpenClimb,
    this.onFocusWaypoint,
    this.mapKey,
    this.now,
  });

  final TripKey tripKey;
  final TripDto trip;

  /// L'étape de la vue choisie ; `null` : « Tous ».
  final TripStageDto? focusStage;

  /// L'étape sélectionnée sur « Tous » (sa pilule, son tracé devant).
  final String? selectedStageId;
  final ValueChanged<String> onSelect;

  /// Voir [TripMap.onStageTapped].
  final ValueChanged<TripStageDto>? onStageTapped;

  /// Voir [TripMap.onOpenLayer].
  final void Function(TripStageDto stage, RouteColorBy mode)? onOpenLayer;

  /// Le réticule de l'étape, que la page partage avec sa frise météo ; sans
  /// lui, la section tient le sien, bâti sur la géométrie de l'étape.
  final RouteCursorController? cursor;

  /// Une montée touchée dans « Cols et montées » (à partir de 1) ; sans lui,
  /// la section pose le réticule à son pied et ouvre sa feuille.
  final ValueChanged<int>? onOpenClimb;

  /// Un point touché dans « Points du parcours » ; sans lui, la section le
  /// choisit et la carte s'y centre.
  final ValueChanged<String>? onFocusWaypoint;

  /// Posée autour de la carte : l'ancre d'un défilement qui la remonte à
  /// l'écran.
  final Key? mapKey;

  /// Voir [TripMap.now].
  final DateTime? now;

  @override
  ConsumerState<TripRouteSection> createState() => _TripRouteSectionState();
}

class _TripRouteSectionState extends ConsumerState<TripRouteSection> {
  RouteCursorController? _ownCursor;
  ({String slug, int lines})? _ownCursorKey;

  @override
  void dispose() {
    _ownCursor?.dispose();
    super.dispose();
  }

  /// Le réticule de la page, sinon le sien, refait quand — et seulement
  /// quand — le tracé change (ledger `MOB-238`).
  RouteCursorController? _cursorFor(RouteDetailDto? route) {
    if (widget.cursor != null) return widget.cursor;
    if (route == null) return null;
    final List<List<List<double>>> lines = routeLinesOf(route);
    final ({String slug, int lines}) key = (
      slug: route.slug,
      lines: routeLinesSignature(lines),
    );
    if (_ownCursor != null && _ownCursorKey == key) return _ownCursor;
    final RouteCursorController? stale = _ownCursor;
    _ownCursorKey = key;
    _ownCursor = RouteCursorController(lines: lines);
    // Encore écouté par la carte et le profil jusqu'à la fin de ce cadre.
    if (stale != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => stale.dispose());
    }
    return _ownCursor;
  }

  @override
  Widget build(BuildContext context) {
    final TripDto trip = widget.trip;
    if (!TripMap.shows(trip)) return const SizedBox.shrink();
    final TripKey tripKey = widget.tripKey;
    final TripStageDto? focus = widget.focusStage;
    final String? slug = focus?.route?.slug;
    final TripRouteKey? trackKey = slug == null
        ? null
        : TripRouteKey(
            teamSlug: tripKey.teamSlug,
            tripSlug: tripKey.tripSlug,
            routeSlug: slug,
          );
    final RouteDetailDto? route = trackKey == null
        ? null
        : ref.watch(tripRouteGeometryProvider(trackKey)).value;
    final RouteCursorController? cursor = trackKey == null
        ? null
        : _cursorFor(route);

    return DetailSection(
      title: 'rides.routeSection.title'.tr(),
      bleed: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          KeyedSubtree(
            key: widget.mapKey,
            child: TripMap(
              tripKey: tripKey,
              trip: trip,
              selectedStageId: widget.selectedStageId,
              onSelect: widget.onSelect,
              focusStage: focus,
              onStageTapped: widget.onStageTapped,
              onOpenLayer: widget.onOpenLayer,
              cursor: cursor,
              now: widget.now,
            ),
          ),
          if (focus == null)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                PdlSpacing.section,
                PdlSpacing.section,
                PdlSpacing.section,
                0,
              ),
              child: TripElevationSection(tripKey: tripKey, trip: trip),
            )
          else if (trackKey != null)
            ..._stage(focus, trackKey, route, cursor),
        ],
      ),
    );
  }

  /// Ce qui suit la carte d'une étape qui a un parcours : profil, revêtement,
  /// « Détails », points et montées.
  List<Widget> _stage(
    TripStageDto stage,
    TripRouteKey trackKey,
    RouteDetailDto? route,
    RouteCursorController? cursor,
  ) {
    final AsyncValue<ShownRoute> shown = ref.watch(
      shownRouteProvider(trackKey),
    );
    const EdgeInsets block = EdgeInsets.fromLTRB(
      PdlSpacing.section,
      PdlSpacing.section,
      PdlSpacing.section,
      0,
    );
    final ShownRoute? data = shown.value;
    if (data == null || cursor == null) {
      return <Widget>[
        Padding(
          padding: block,
          child: shown.hasError
              ? PdlElevationProfile.failed(
                  label: 'routes.profileUnavailable'.tr(),
                  actionLabel: 'common.retry'.tr(),
                  height: PdlMetrics.detailElevation,
                  onRetry: () => invalidateShownRoute(ref, trackKey),
                )
              : PdlElevationProfile.loading(
                  label: 'routes.profileLoading'.tr(),
                  height: PdlMetrics.detailElevation,
                ),
        ),
      ];
    }

    final TripDto trip = widget.trip;
    final TripKey tripKey = widget.tripKey;
    // Le calque de la carte, que le profil suit (ledger `MOB-105`).
    final Map<String, WeatherLegDto> legs = tripMapWindLegs(
      trip,
      watchTripMapWeather(ref, tripKey, trip),
    );
    final RouteColorBy colorBy = resolveRouteColorBy(
      ref.watch(tripMapColorModeProvider(tripKey)),
      tripStageColorModes(stage, route, legs),
    );
    final WaypointSelectionController selection = ref.watch(
      tripWaypointSelectionProvider(tripKey),
    );
    final List<RouteClimbRef> climbs = routeClimbRefs(data.tracks);
    final bool waypoints = data.hasGeometry && data.waypoints.isNotEmpty;

    return <Widget>[
      Padding(
        padding: block,
        child: RouteProfileBlock(
          trackKey: trackKey,
          route: data,
          colorBy: colorBy,
          cursor: cursor,
          selection: selection,
          // L'info-bulle dit le vent dans tous les modes ; la bande, en
          // Météo et en Difficulté (ledgers `MOB-106`, `MOB-222`).
          windLeg: legs[stage.id],
        ),
      ),
      // L'espace n'est posé que si la section rend quelque chose.
      if (hasTrackSurfaces(data.tracks) || trackSurfacesPending(data.tracks))
        Padding(
          padding: block,
          child: RouteSurfaceSection(
            tracks: data.tracks,
            sourceInfoKey: keys.routeDetail.surfaceSource,
          ),
        ),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            // « Détails » : la fiche du parcours de l'étape. « GPS » est dans
            // l'en-tête de la page (docs/LEDGER_*.md MOB-184).
            Padding(
              padding: const EdgeInsets.only(top: PdlSpacing.section),
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: PdlButton(
                  key: keys.routeDetail.details,
                  label: 'common.details'.tr(),
                  icon: PdlIcons.route,
                  variant: PdlButtonVariant.text,
                  size: PdlButtonSize.sm,
                  onPressed: () => context.push(
                    Paths.route(trackKey.teamSlug, trackKey.routeSlug),
                  ),
                ),
              ),
            ),
            if (waypoints) ...<Widget>[
              const SizedBox(height: PdlSpacing.chipGap),
              PdlDisclosure(
                key: keys.trip.stageWaypoints,
                title: 'routes.waypoints.title'.tr(),
                subtitles: <String>[
                  'routes.waypoints.count'.plural(data.waypoints.length),
                ],
                child: RouteWaypointsSection(
                  waypoints: data.waypoints,
                  selection: selection,
                  showHeader: false,
                  onSelect: (String key, WaypointDto _) {
                    final ValueChanged<String>? focus = widget.onFocusWaypoint;
                    if (focus != null) {
                      focus(key);
                    } else {
                      selection.select(key, move: PdlWaypointMove.center);
                    }
                  },
                ),
              ),
            ],
            if (climbs.isNotEmpty) ...<Widget>[
              const SizedBox(height: PdlSpacing.chipGap),
              PdlDisclosure(
                key: keys.trip.stageClimbs,
                title: 'routes.climbsTitle'.tr(),
                subtitles: <String>['routes.climbCount'.plural(climbs.length)],
                child: RouteClimbsSection(
                  refs: climbs,
                  showHeader: false,
                  // Le lien entre la liste, le profil et la carte est toujours
                  // une distance : le réticule au pied, puis la feuille.
                  onOpenClimb: (int n) {
                    final ValueChanged<int>? open = widget.onOpenClimb;
                    if (open != null) {
                      open(n);
                      return;
                    }
                    final RouteClimbRef climb = climbs[n - 1];
                    cursor.moveToTrack(
                      climb.trackIndex,
                      climb.climb.startDistance.toDouble(),
                    );
                    showClimbDetail(
                      context,
                      route: data,
                      number: n,
                      trackKey: trackKey,
                    );
                  },
                ),
              ),
            ],
          ],
        ),
      ),
    ];
  }
}
