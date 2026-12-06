import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/units/unit_system.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/detail_source_button.dart';
import '../../../../keys.dart';
import '../../../routes/domain/route_color_mode.dart';
import '../../../routes/domain/track_slope_colors.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/domain/route_wind.dart';
import '../../../routes/domain/track_wind_bars.dart';
import '../../../routes/presentation/widgets/route_color_mode_switch.dart';
import '../../../routes/presentation/widgets/route_surface_section.dart';
import '../../../routes/presentation/widgets/route_waypoints_section.dart';
import '../../../routes/presentation/widgets/waypoint_selection.dart';
import '../../../routes/presentation/widgets/waypoint_sheet.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_group_selection_provider.dart';

/// Le profil altimétrique du groupe sélectionné (écran 12), en 110 px.
///
/// C'est un **enrichissement** : son chargement n'empêche rien, son échec ne
/// produit pas d'écran d'erreur mais une ligne discrète et un « Réessayer ».
/// Le reste de la sortie reste lisible et interactif dans les deux cas.
class RideElevationSection extends ConsumerStatefulWidget {
  const RideElevationSection({
    super.key,
    required this.teamSlug,
    required this.rideSlug,
    required this.routeSlug,
    this.distance,
    this.elevationGain,
    this.colorBy = RouteColorBy.grade,
    this.profileColorByKey,
    this.windLeg,
    this.mapWind,
    this.onMapWindChanged,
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

  /// Ce que la personne a choisi sous la carte (`RouteColorModeSwitch`,
  /// ledger `MOB-105`) : le profil suit Pente | Revêtement, et reste sur la
  /// pente en Météo ou quand ce parcours n'a pas de revêtement.
  ///
  /// `null` quand la carte garde une couleur par couche — une sortie à
  /// plusieurs groupes, une sortie solo à deux parcours : la section pose
  /// alors **son propre** Pente | Revêtement au-dessus du profil, qui ne
  /// colore que lui et vit avec elle (le choix partagé de la carte,
  /// `rideMapColorModeProvider`, n'est ni lu ni écrit).
  final RouteColorBy? colorBy;

  /// La clé de cet interrupteur propre au profil.
  final Key? profileColorByKey;

  /// Le leg météo du groupe, à passer **seulement** quand la carte est en
  /// mode Météo ou Difficulté ([colorBy] `wind` ou `difficulty`, ou [mapWind]
  /// vrai) : le profil, en pente, gagne sous son aire la bande du vent (Météo)
  /// ou ses barres recolorées (Difficulté), et son info-bulle le vent du
  /// point (ledger `MOB-106`, `WEB-245`, `WEB-247`). Ignoré hors de ces modes.
  final WeatherLegDto? windLeg;

  /// Avec l'interrupteur propre au profil ([colorBy] `null`) : le mode
  /// « Météo » de la carte, proposé comme troisième segment — Pente |
  /// Revêtement | Météo (ledger `MOB-152`, une sortie à plusieurs groupes où
  /// la personne est inscrite). `null` : pas proposé ; sinon son état, que
  /// l'appelant tient ([onMapWindChanged]). En Météo, le profil reste sur la
  /// pente.
  final bool? mapWind;

  /// « Météo » choisi (`true`) ou quitté pour la pente ou le revêtement.
  final ValueChanged<bool>? onMapWindChanged;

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
  ConsumerState<RideElevationSection> createState() =>
      _RideElevationSectionState();
}

class _RideElevationSectionState extends ConsumerState<RideElevationSection> {
  final TrackSurfaceBarColors _barColors = TrackSurfaceBarColors();

  /// Le choix de l'interrupteur propre au profil, quand la carte n'en donne
  /// pas ([RideElevationSection.colorBy] `null`) ; il se lit comme la pente
  /// sur un parcours sans revêtement.
  RouteColorBy _ownColorBy = RouteColorBy.grade;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);

    final RouteRef routeRef = RouteRef(
      teamSlug: widget.teamSlug,
      rideSlug: widget.rideSlug,
      routeSlug: widget.routeSlug,
    );
    final RouteDetailDto? route = ref
        .watch(rideRouteGeometryProvider(routeRef))
        .value;
    final List<TrackDto> tracks = route?.tracks ?? const <TrackDto>[];
    final List<WaypointDto> waypoints =
        route?.waypoints ?? const <WaypointDto>[];
    final WaypointSelectionController selection = ref.watch(
      rideWaypointSelectionProvider(
        RideKey(teamSlug: widget.teamSlug, rideSlug: widget.rideSlug),
      ),
    );
    final List<PdlProfileMarker> markers = profileMarkersOf(waypoints);
    // Le profil se pose sur l'interface : le ton du thème, pas celui du fond.
    final MapTone tone = toneOfBrightness(Theme.of(context).brightness);
    final RouteColorBy? shared = widget.colorBy;
    // L'interrupteur propre au profil : Pente | Revêtement, pour le parcours
    // qu'il montre.
    // Le mode « Météo » de la carte, dans ce même interrupteur.
    final bool? mapWind = shared == null ? widget.mapWind : null;
    final bool windOn = mapWind ?? false;
    final List<RouteColorBy> ownModes = shared != null
        ? const <RouteColorBy>[]
        : routeColorModes(
            surfaces: hasTrackSurfaces(tracks),
            wind: mapWind != null,
            // Cet interrupteur n'existe que pour une carte à une couleur par
            // couche : pas de Difficulté (ledger `WEB-247`).
            layered: true,
          );
    final RouteColorBy colorBy = !hasTrackSurfaces(tracks) || windOn
        ? RouteColorBy.grade
        : shared != null
        ? profileColorBy(shared)
        : resolveRouteColorBy(_ownColorBy, ownModes);
    final List<TrackSurface?>? bars = colorBy == RouteColorBy.surface
        ? ref.watch(rideRouteSurfaceBarsProvider(routeRef)).value
        : null;
    // La pente des montées, barre par barre, comme la carte (ledger
    // `MOB-105`).
    final ClimbBars? climbs = bars == null
        ? ref
              .watch(rideRouteClimbBarsProvider((route: routeRef, tone: tone)))
              .value
        : null;
    // Le vent sous le profil, en mode Météo seulement (ledger `MOB-106`).
    final WeatherLegDto? windLeg = (shared?.usesWind ?? false) || windOn
        ? widget.windLeg
        : null;
    final WindBars? wind = windLeg == null
        ? null
        : ref
              .watch(
                rideRouteWindBarsProvider(
                  WindBarsKey<RouteRef>(
                    routeRef,
                    windLeg,
                    tone: tone,
                    coloring: shared == RouteColorBy.difficulty
                        ? WindColoring.difficulty
                        : WindColoring.wind,
                  ),
                ),
              )
              .value;
    final AsyncValue<ElevationSamples?> samples = ref.watch(
      rideRouteElevationProvider(routeRef),
    );

    Widget ownSwitch() => RouteColorModeSwitch(
      key: widget.profileColorByKey,
      modes: ownModes,
      value: windOn ? RouteColorBy.wind : colorBy,
      // Avec « Météo », il colore aussi le tracé : le libellé par défaut.
      semanticLabel: mapWind == null
          ? 'routes.surfaceDetail.profileColorBy'.tr()
          : null,
      onChanged: (RouteColorBy v) {
        if (v == RouteColorBy.wind) {
          widget.onMapWindChanged?.call(true);
          return;
        }
        setState(() => _ownColorBy = v);
        if (windOn) widget.onMapWindChanged?.call(false);
      },
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        // En [detailLayout], l'interrupteur propre au profil vient en tête,
        // juste sous la carte, puis l'en-tête du profil (maquettes
        // `sortie-groupes-*-mobile-cible`).
        if (widget.detailLayout && ownModes.length > 1) ...<Widget>[
          ownSwitch(),
          const SizedBox(height: PdlSpacing.section),
        ],
        if (widget.detailLayout)
          Row(
            children: <Widget>[
              Flexible(
                child: Text(
                  widget.detailTitle ?? 'rides.routeSection.profile'.tr(),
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
        if (!widget.detailLayout && ownModes.length > 1) ...<Widget>[
          const SizedBox(height: PdlSpacing.chipGap),
          ownSwitch(),
          const SizedBox(height: PdlSpacing.chipGap),
        ] else
          const SizedBox(height: 6),
        samples.when(
          // Pas d'altitude exploitable : rien, plutôt qu'un profil plat qui se
          // ferait passer pour un terrain.
          data: (ElevationSamples? data) => data == null
              ? const SizedBox.shrink()
              : ValueListenableBuilder<WaypointSelection?>(
                  valueListenable: selection,
                  builder:
                      (
                        BuildContext context,
                        WaypointSelection? picked,
                        _,
                      ) => PdlElevationProfile(
                        markers: markers,
                        selectedMarkerKey: picked?.key,
                        onMarkerTapped: markers.isEmpty
                            ? null
                            : (String key) {
                                final WaypointDto? w = waypointByKey(
                                  waypoints,
                                  key,
                                );
                                if (w == null) return;
                                openWaypoint(
                                  context,
                                  w,
                                  selection,
                                  key,
                                  units: units,
                                  move: PdlWaypointMove.ifHidden,
                                );
                              },
                        credit: widget.detailLayout
                            ? null
                            : 'routes.elevationCredit'.tr(),
                        samples: data,
                        height: PdlMetrics.elevationMedium,
                        barColors:
                            wind?.barColors ??
                            (bars == null
                                ? climbs?.colors
                                : _barColors.of(bars, tone)),
                        bandColors: wind?.bandColors,
                        // Seule la dernière graduation porte l'unité (§1.3.1).
                        axisLabel: (double meters, {required bool isLast}) =>
                            isLast
                            ? AppFormatters.formatDistance(meters, units)
                            : AppFormatters.formatNumber(
                                units.longDistance(meters),
                                fractionDigits: 1,
                              ),
                        tipLabel: (ElevationReading r) => <String>[
                          AppFormatters.formatDistance(r.distance, units),
                          AppFormatters.formatAltitude(r.elevation, units),
                          if (bars != null)
                            ?trackSurfaceTip(data, bars, r.distance)
                          else
                            ?climbGradeTipLabel(data, climbs, r),
                          if (wind != null)
                            windTipLabel(data, wind, r.distance, units),
                        ].join(' · '),
                      ),
                ),
          loading: () => PdlElevationProfile.loading(
            label: 'routes.profileLoading'.tr(),
            height: PdlMetrics.elevationMedium,
          ),
          error: (Object error, StackTrace stack) => PdlElevationProfile.failed(
            label: 'routes.profileUnavailable'.tr(),
            actionLabel: 'common.retry'.tr(),
            height: PdlMetrics.elevationMedium,
            onRetry: () => ref.invalidate(
              rideRouteGeometriesProvider(
                RideKey(teamSlug: widget.teamSlug, rideSlug: widget.rideSlug),
              ),
            ),
          ),
        ),
        // L'espace n'est posé que si la section rend quelque chose.
        if (hasTrackSurfaces(tracks) ||
            trackSurfacesPending(tracks)) ...<Widget>[
          const SizedBox(height: PdlSpacing.section),
          RouteSurfaceSection(
            tracks: tracks,
            sourceInfoKey: widget.detailLayout
                ? keys.rideRoute.surfaceSource
                : null,
          ),
        ],
        if (!widget.detailLayout && waypoints.isNotEmpty) ...<Widget>[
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
      if (widget.distance != null)
        AppFormatters.formatDistance(widget.distance!, units),
      if (widget.elevationGain != null)
        AppFormatters.formatElevationGain(widget.elevationGain!, units),
    ];
    return parts.isEmpty ? null : parts.join(' · ');
  }
}
