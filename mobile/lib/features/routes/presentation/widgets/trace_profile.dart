import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/units/unit_system.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../domain/route_color_mode.dart';
import '../../domain/route_wind.dart';
import '../../domain/shown_route.dart';
import '../../domain/trace_legend.dart';
import '../../domain/track_key.dart';
import '../../domain/track_slope_colors.dart';
import '../../domain/track_surfaces.dart';
import '../../domain/track_wind_bars.dart';
import '../../providers/route_elevation_provider.dart';
import 'profile_tip.dart';
import 'route_cursor_controller.dart';
import 'route_surface_section.dart';
import 'trace_legend.dart';
import 'waypoint_selection.dart';
import 'waypoint_sheet.dart';

/// L'échelle du mode et le profil qu'elle surmonte (docs/LEDGER_*.md MOB-223) :
/// le **même** graphe sur la page et dans le tiroir du plein écran, pour un
/// parcours ([RouteProfile]) comme pour celui d'un groupe
/// (`RideRouteProfile`), qui ne diffèrent que par leurs providers.
///
/// Revêtement, pente et vent sont lus dans tous les modes : l'info-bulle les
/// dit toujours (`MOB-222`), [mode] ne choisit que les couleurs. En Météo, les
/// barres restent à la pente, la bande du vent dessous (`MOB-106`).
class TraceProfile extends ConsumerStatefulWidget {
  const TraceProfile({
    super.key,
    required this.samples,
    required this.mode,
    required this.onRetry,
    this.grades,
    this.surfaces,
    this.wind,
    this.windLegend,
    this.waypoints = const <WaypointDto>[],
    this.selection,
    this.cursor,
    this.height = PdlMetrics.elevationMedium,
    this.credit,
    this.profileKey,
  });

  /// `null` sans altitude exploitable : rien ne se rend, plutôt qu'un profil
  /// plat qui se ferait passer pour un terrain.
  final AsyncValue<ElevationSamples?> samples;
  final RouteColorBy mode;
  final VoidCallback onRetry;
  final GradeBars? grades;
  final List<TrackSurface?>? surfaces;

  /// Le vent sous chaque barre, coloré pour [mode].
  final WindBars? wind;

  /// Ce que l'échelle dit du vent : un leg, ou les étapes d'un voyage ensemble.
  final WindLegend? windLegend;

  final List<WaypointDto> waypoints;

  /// Le point choisi, partagé avec la carte et la liste (ledger `MOB-84`).
  final WaypointSelectionController? selection;

  /// Le réticule partagé avec la carte, **hors Riverpod** : il bouge à chaque
  /// image du glissé. `null` : le profil tient le sien.
  final ValueNotifier<double?>? cursor;

  final double height;
  final String? credit;
  final Key? profileKey;

  @override
  ConsumerState<TraceProfile> createState() => _TraceProfileState();
}

class _TraceProfileState extends ConsumerState<TraceProfile> {
  final TrackSurfaceBarColors _surfaceColors = TrackSurfaceBarColors();
  ValueNotifier<double?>? _ownCursor;

  ValueNotifier<double?> get _cursor =>
      widget.cursor ?? (_ownCursor ??= ValueNotifier<double?>(null));

  @override
  void dispose() {
    _ownCursor?.dispose();
    super.dispose();
  }

  /// Le mode que les données permettent : sans elles, la pente.
  RouteColorBy get _mode => switch (widget.mode) {
    RouteColorBy.surface when widget.surfaces == null => RouteColorBy.grade,
    RouteColorBy.wind || RouteColorBy.difficulty
        when widget.wind == null || widget.windLegend == null =>
      RouteColorBy.grade,
    final RouteColorBy mode => mode,
  };

  @override
  Widget build(BuildContext context) => widget.samples.when(
    data: (ElevationSamples? samples) =>
        samples == null ? const SizedBox.shrink() : _loaded(samples),
    loading: () => PdlElevationProfile.loading(
      label: 'routes.profileLoading'.tr(),
      height: widget.height,
    ),
    error: (Object error, StackTrace stack) => PdlElevationProfile.failed(
      label: 'routes.profileUnavailable'.tr(),
      actionLabel: 'common.retry'.tr(),
      height: widget.height,
      onRetry: widget.onRetry,
    ),
  );

  Widget _loaded(ElevationSamples samples) {
    final RouteColorBy mode = _mode;
    final List<PdlProfileMarker> markers = profileMarkersOf(widget.waypoints);
    final WaypointSelectionController? selection = widget.selection;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (mode != RouteColorBy.surface)
          TraceScale(
            content: mode.usesWind ? widget.windLegend! : const GradeLegend(),
            samples: samples,
            cursor: _cursor,
            grades: widget.grades,
            wind: widget.wind,
          ),
        if (selection == null || markers.isEmpty)
          _profile(samples, mode, markers, null, null)
        else
          ValueListenableBuilder<WaypointSelection?>(
            valueListenable: selection,
            builder: (BuildContext context, WaypointSelection? picked, _) =>
                _profile(
                  samples,
                  mode,
                  markers,
                  picked?.key,
                  (String key) => _openMarker(selection, key),
                ),
          ),
      ],
    );
  }

  void _openMarker(WaypointSelectionController selection, String key) {
    final WaypointDto? w = waypointByKey(widget.waypoints, key);
    if (w == null) return;
    if (w.distance != null) widget.cursor?.value = w.distance;
    openWaypoint(
      context,
      w,
      selection,
      key,
      units: ref.read(unitSystemProvider),
      move: PdlWaypointMove.ifHidden,
    );
  }

  Widget _profile(
    ElevationSamples samples,
    RouteColorBy mode,
    List<PdlProfileMarker> markers,
    String? selectedKey,
    ValueChanged<String>? onMarker,
  ) {
    final UnitSystem units = ref.watch(unitSystemProvider);
    // Le profil se pose sur l'interface : le ton du thème, pas celui du fond.
    final MapTone tone = toneOfBrightness(Theme.of(context).brightness);
    final bool windShown = mode.usesWind;
    return PdlElevationProfile(
      key: widget.profileKey,
      samples: samples,
      height: widget.height,
      markers: markers,
      selectedMarkerKey: selectedKey,
      onMarkerTapped: onMarker,
      credit: widget.credit,
      cursorDistance: _cursor,
      barColors:
          (windShown ? widget.wind?.barColors : null) ??
          (mode == RouteColorBy.surface
              ? _surfaceColors.of(widget.surfaces!, tone)
              : widget.grades?.colors),
      bandColors: windShown ? widget.wind?.bandColors : null,
      // Seule la dernière graduation porte l'unité (§1.3.1).
      axisLabel: (double meters, {required bool isLast}) => isLast
          ? AppFormatters.formatDistance(meters, units)
          : AppFormatters.formatNumber(
              units.longDistance(meters),
              fractionDigits: 1,
            ),
      tipLabel: (ElevationReading r) => profileTip(
        r,
        samples: samples,
        units: units,
        grades: widget.grades,
        surfaces: widget.surfaces,
        wind: widget.wind,
        windShown: windShown,
        waypoints: widget.waypoints,
      ),
    );
  }
}

/// Ce que l'échelle du profil dit du vent de [leg] dans [mode].
WindLegend? profileWindLegend(WeatherLegDto? leg, RouteColorBy mode) =>
    leg == null
    ? null
    : WindLegend(leg, coloring: windColoringOf(mode) ?? WindColoring.wind);

/// Le profil d'un tracé affiché — un parcours d'équipe ou un aperçu GPX —, sur
/// la page et dans le tiroir du plein écran.
class RouteProfile extends ConsumerWidget {
  const RouteProfile({
    super.key,
    required this.trackKey,
    required this.route,
    required this.mode,
    this.cursor,
    this.selection,
    this.windLeg,
    this.height = PdlMetrics.detailElevation,
    this.profileKey,
  });

  final TrackKey trackKey;
  final ShownRoute route;
  final RouteColorBy mode;
  final RouteCursorController? cursor;
  final WaypointSelectionController? selection;

  /// Le leg de ce tracé dès qu'une prévision existe, quel que soit le mode.
  final WeatherLegDto? windLeg;
  final double height;
  final Key? profileKey;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final MapTone tone = toneOfBrightness(Theme.of(context).brightness);
    final WeatherLegDto? leg = windLeg;
    return TraceProfile(
      samples: ref.watch(routeElevationSamplesProvider(trackKey)),
      mode: mode,
      onRetry: () => invalidateShownRoute(ref, trackKey),
      grades: ref
          .watch(routeGradeBarsProvider((key: trackKey, tone: tone)))
          .value,
      surfaces: ref.watch(routeSurfaceBarsProvider(trackKey)).value,
      windLegend: profileWindLegend(leg, mode),
      wind: leg == null
          ? null
          : ref
                .watch(
                  routeWindBarsProvider(
                    WindBarsKey<TrackKey>(
                      trackKey,
                      leg,
                      tone: tone,
                      coloring: windColoringOf(mode) ?? WindColoring.wind,
                    ),
                  ),
                )
                .value,
      waypoints: route.waypoints,
      selection: selection,
      cursor: cursor?.distance,
      height: height,
      profileKey: profileKey,
    );
  }
}

/// La carte du bas d'un plein écran, à passer à `PdlMapHero.bottomLayer` : le
/// tiroir « Profil » avec [profile], l'interrupteur de mode seul sans lui,
/// `null` sans rien. [modeSwitch] se construit avec `overMap: true`. Replier le
/// tiroir efface [cursor], le réticule que le profil pose sur la carte.
Widget? traceMapBottomLayer({
  Widget? modeSwitch,
  WidgetBuilder? profile,
  ValueNotifier<double?>? cursor,
}) {
  if (profile != null) {
    return PdlMapDrawer(
      key: keys.routeDetail.profileDrawer,
      handleKey: keys.routeDetail.profileDrawerHandle,
      label: 'rides.routeSection.profile'.tr(),
      header: modeSwitch,
      onFolded: () => cursor?.value = null,
      child: profile,
    );
  }
  if (modeSwitch == null) return null;
  return PdlMapFloatingCard(
    padding: const EdgeInsets.all(PdlSpacing.chipGap),
    child: modeSwitch,
  );
}

/// La hauteur du profil dans le tiroir : celle de la page, moins à
/// l'horizontale, où elle chasserait les boutons de la carte.
double drawerProfileHeight(BuildContext context) =>
    MediaQuery.sizeOf(context).height < 500
    ? PdlMetrics.elevationCompact
    : PdlMetrics.detailElevation;

/// Le bouton « Légende » d'un plein écran et son panneau, au ton du fond :
/// les [traces] d'une carte qui en a plusieurs, puis ce qui les colore. `null`
/// sans rien à expliquer. Masquer l'unique tracé d'une carte n'a pas de sens :
/// en dessous de deux, pas de liste — sauf avec [minTraces] à 1, quand les
/// [traces] ne sont que les **autres** tracés, celui de la vue restant
/// toujours dessiné (la vue d'une étape d'un voyage, ledger `MOB-261`).
PdlMapLegend? traceMapLegend(
  TraceLegendContent? content,
  MapTone tone, {
  List<TraceOption> traces = const <TraceOption>[],
  ValueChanged<String>? onTraceToggle,
  List<TraceLayerOption> layers = const <TraceLayerOption>[],
  int minTraces = 2,
}) {
  final bool several = traces.length >= minTraces && onTraceToggle != null;
  if (!several && content == null && layers.isEmpty) return null;
  return PdlMapLegend(
    label: 'map.legend.title'.tr(),
    builder: (BuildContext context) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (several)
          TraceList(traces: traces, onToggle: onTraceToggle, tone: tone),
        if (several && content != null)
          const SizedBox(height: PdlSpacing.cardTight),
        if (content != null) TraceLegend(content: content, tone: tone),
        if (layers.isNotEmpty) ...<Widget>[
          if (several || content != null)
            const SizedBox(height: PdlSpacing.cardTight),
          TraceLayerList(layers: layers),
        ],
      ],
    ),
  );
}
