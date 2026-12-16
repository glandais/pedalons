import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../core/widgets/detail_source_button.dart';
import '../../../../keys.dart';
import '../../domain/elevation_refresh.dart';
import '../../domain/route_color_mode.dart';
import '../../domain/shown_route.dart';
import '../../domain/track_surfaces.dart';
import '../../providers/route_detail_provider.dart';
import '../../providers/route_elevation_provider.dart';
import 'route_color_mode_switch.dart';
import 'route_cursor_controller.dart';
import 'route_map.dart';
import 'route_surface_section.dart';
import 'trace_profile.dart';
import 'waypoint_selection.dart';

/// La section « Parcours » d'un écran qui montre **un seul** parcours (ledger
/// `MOB-134`, KIT §8, maquettes `parcours-mobile-cible` et
/// `etape-mobile-cible`) — la fiche parcours, et l'étape d'un voyage (lot 11) :
///
/// 1. le titre [title] s'il est donné (« Parcours » sur l'étape ; la fiche
///    parcours n'en a pas : la carte suit les tuiles) ;
/// 2. la carte pleine largeur, à `PdlMetrics.detailMapHeight`, avec son plein
///    écran ([RouteMap], `allowFullscreen`) ;
/// 3. l'interrupteur Pente | Revêtement (| Météo | Difficulté avec [offersWind]), partagé
///    par la carte, son plein écran et le profil (ledger `MOB-105`) ;
/// 4. « Profil » et son ⓘ (la source des altitudes), la mention « Profil
///    d'altitude provisoire » tant qu'elle vaut (ledger `MOB-76`), l'échelle du
///    mode (ledger `MOB-223`) et le profil à `PdlMetrics.detailElevation` ;
/// 5. la barre de revêtement, sa légende et son ⓘ (OpenStreetMap) ;
/// 6. avec [showDetailsAction], « Détails », qui pousse la fiche du parcours.
///
/// « GPS » n'est pas ici : il est dans la barre du haut de l'écran
/// (`GpsAppBarAction`, docs/LEDGER_*.md MOB-184).
///
/// Les points du parcours et les cols ne sont **pas** ici : la fiche les pose
/// en sections dépliées, l'étape en blocs repliés. La sélection d'un point
/// ([selection]) et le réticule ([cursor]) se partagent donc avec l'écran
/// hôte ; sans eux, la section tient les siens.
///
/// Elle a remplacé, sur l'étape, la fiche parcours embarquée
/// (`EmbeddedRouteSheet`, retirée au lot 11 de `MOB-134`), et sert aussi la
/// fiche d'un aperçu des outils GPX ([GpxPreviewKey], ledger `MOB-178`) : la
/// carte et le profil lisent un `ShownRoute`, le bouton « GPS » vise
/// l'aperçu, et « Détails » n'existe que pour un parcours d'équipe.
class RouteSection extends ConsumerStatefulWidget {
  const RouteSection({
    super.key,
    required this.trackKey,
    this.title,
    this.selection,
    this.cursor,
    this.mapLayer,
    this.colorBy,
    this.onColorByChanged,
    this.offersWind = false,
    this.windLeg,
    this.colorBySwitchKey,
    this.showDetailsAction = false,
    this.mapKey,
    this.climbs = false,
  });

  /// Le parcours d'équipe ([RouteKey]) ou l'aperçu GPX ([GpxPreviewKey])
  /// affiché.
  final TrackKey trackKey;

  /// Le titre de section ; `null` : aucun, la carte vient d'abord.
  final String? title;

  /// Le point de parcours choisi, partagé par la carte, le profil et la liste
  /// de l'écran hôte (ledger `MOB-84`) ; `null` : la section tient le sien.
  final WaypointSelectionController? selection;

  /// Le réticule partagé par la carte et le profil, que l'écran hôte déplace
  /// aussi (une montée touchée) ; `null` : la section tient le sien. Il doit
  /// être bâti sur la géométrie du tracé de [trackKey].
  final RouteCursorController? cursor;

  /// Ce que l'écran hôte pose en plus sur la carte — le mode « Météo » d'une
  /// étape (ledger `MOB-94`) —, transmis au plein écran.
  final RouteMapLayerBuilder? mapLayer;

  /// Le mode choisi par l'écran hôte, avec [onColorByChanged] ; `null` : la
  /// section garde son propre choix.
  final RouteColorBy? colorBy;
  final ValueChanged<RouteColorBy>? onColorByChanged;

  /// L'interrupteur propose « Météo » et « Difficulté » (ledger `WEB-247`) :
  /// l'écran hôte colore alors le tracé par le vent ou la pente équivalente
  /// (via [mapLayer]).
  final bool offersWind;

  /// Le leg météo de ce parcours, dès qu'une prévision existe : l'info-bulle du
  /// profil dit le vent et la pente équivalente dans tous les modes
  /// (`MOB-222`). En Météo ou en Difficulté, le profil gagne aussi la bande du
  /// vent ou ses barres recolorées (ledger `MOB-106`, `WEB-247`).
  final WeatherLegDto? windLeg;

  /// La clé de l'interrupteur ; `keys.routeDetail.surfaceColorBy` par défaut.
  final Key? colorBySwitchKey;

  /// « Détails », qui pousse la fiche du parcours — rien sur la fiche
  /// elle-même, ni pour un aperçu GPX.
  final bool showDetailsAction;

  /// Posée sur la carte : l'ancre d'un défilement qui la remonte à l'écran
  /// (un point touché dans la liste de l'écran hôte).
  final Key? mapKey;

  /// La carte offre sa couche « Cols et montées » (ledger `MOB-264`) : la
  /// fiche d'un parcours seulement.
  final bool climbs;

  @override
  ConsumerState<RouteSection> createState() => _RouteSectionState();
}

class _RouteSectionState extends ConsumerState<RouteSection> {
  RouteCursorController? _ownCursor;
  ({String id, int lines})? _ownCursorKey;
  WaypointSelectionController? _ownSelection;

  WaypointSelectionController get _selection =>
      widget.selection ?? (_ownSelection ??= WaypointSelectionController());

  @override
  void dispose() {
    _ownCursor?.dispose();
    _ownSelection?.dispose();
    super.dispose();
  }

  /// Le réticule de l'écran hôte, sinon le sien, reconstruit quand — et
  /// seulement quand — le parcours change.
  RouteCursorController _cursorFor(ShownRoute route) {
    if (widget.cursor != null) return widget.cursor!;
    final ({String id, int lines}) key = (
      id: route.id,
      lines: routeLinesSignature(route.lines),
    );
    if (_ownCursor != null && _ownCursorKey == key) return _ownCursor!;
    _ownCursor?.dispose();
    _ownCursorKey = key;
    return _ownCursor = RouteCursorController(lines: route.lines);
  }

  @override
  Widget build(BuildContext context) {
    final AsyncValue<ShownRoute> detail = ref.watch(
      shownRouteProvider(widget.trackKey),
    );
    final Widget body = detail.when(
      data: _body,
      loading: () => const Padding(
        padding: EdgeInsets.symmetric(horizontal: PdlSpacing.section),
        child: PdlSkeletonCard(variant: PdlSkeletonCardVariant.media),
      ),
      error: (Object error, StackTrace stack) => PdlEmptyState(
        variant: PdlEmptyVariant.error,
        title: 'routes.loadErrorTitle'.tr(),
        message: 'errors.offline.message'.tr(),
        actions: <Widget>[
          PdlButton(
            label: 'common.retry'.tr(),
            variant: PdlButtonVariant.outline,
            onPressed: () => invalidateShownRoute(ref, widget.trackKey),
          ),
        ],
      ),
    );

    final String? title = widget.title;
    if (title != null) {
      return DetailSection(title: title, bleed: true, child: body);
    }
    return Padding(
      padding: const EdgeInsets.only(top: PdlSpacing.section),
      child: body,
    );
  }

  Widget _body(ShownRoute route) {
    final RouteCursorController cursor = _cursorFor(route);
    final List<RouteColorBy> modes = routeColorModes(
      surfaces: hasTrackSurfaces(route.tracks),
      wind: widget.offersWind,
    );
    final RouteColorBy colorBy = resolveRouteColorBy(
      widget.colorBy ?? ref.watch(routeColorModeProvider(widget.trackKey)),
      modes,
    );
    const EdgeInsets side = EdgeInsets.symmetric(
      horizontal: PdlSpacing.section,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (route.hasGeometry) ...<Widget>[
          KeyedSubtree(
            key: widget.mapKey,
            child: SizedBox(
              key: keys.routeDetail.map,
              height: PdlMetrics.detailMapHeight(
                MediaQuery.sizeOf(context).height,
              ),
              child: RouteMap(
                route: route,
                trackKey: widget.trackKey,
                cursor: cursor,
                onMapTapped: cursor.moveTo,
                allowFullscreen: true,
                colorBy: colorBy,
                selection: _selection,
                layer: widget.mapLayer ?? _ownLayer,
                climbs: widget.climbs,
              ),
            ),
          ),
          if (modes.length > 1)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                PdlSpacing.section,
                PdlSpacing.chipGap,
                PdlSpacing.section,
                0,
              ),
              child: RouteColorModeSwitch(
                key: widget.colorBySwitchKey ?? keys.routeDetail.surfaceColorBy,
                modes: modes,
                value: colorBy,
                onChanged: widget.onColorByChanged ?? _setOwnColorBy,
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.section,
              PdlSpacing.section,
              0,
            ),
            child: _profileBlock(route, cursor, colorBy),
          ),
          // L'espace n'est posé que si la section rend quelque chose : la
          // plupart des parcours n'ont pas (encore) de revêtement.
          if (hasTrackSurfaces(route.tracks) ||
              trackSurfacesPending(route.tracks))
            Padding(
              padding: const EdgeInsets.fromLTRB(
                PdlSpacing.section,
                PdlSpacing.section,
                PdlSpacing.section,
                0,
              ),
              child: RouteSurfaceSection(
                tracks: route.tracks,
                sourceInfoKey: keys.routeDetail.surfaceSource,
              ),
            ),
        ] else
          PdlEmptyState(
            variant: PdlEmptyVariant.empty,
            icon: PdlIcons.route,
            title: 'routes.noTrackTitle'.tr(),
            message: 'routes.noTrackMessage'.tr(),
          ),
        if (_actions() case final Widget actions)
          Padding(padding: side, child: actions),
      ],
    );
  }

  void _setOwnColorBy(RouteColorBy mode) =>
      ref.read(routeColorModeProvider(widget.trackKey).notifier).state = mode;

  /// La couche d'un écran qui n'en pose pas — la fiche d'un parcours : Pente |
  /// Revêtement, relus par le plein écran.
  RouteMapLayer _ownLayer(
    BuildContext context,
    WidgetRef ref,
    ShownRoute route, {
    required bool fullscreen,
  }) {
    final List<RouteColorBy> modes = routeColorModes(
      surfaces: hasTrackSurfaces(route.tracks),
      wind: false,
    );
    final TrackKey key = widget.trackKey;
    return RouteMapLayer(
      colorBy: resolveRouteColorBy(
        ref.watch(routeColorModeProvider(key)),
        modes,
      ),
      modes: modes,
      onColorByChanged: (RouteColorBy v) =>
          ref.read(routeColorModeProvider(key).notifier).state = v,
    );
  }

  /// « Détails », sur l'étape. Rien sans lui.
  Widget? _actions() {
    final TrackKey key = widget.trackKey;
    if (!widget.showDetailsAction || key is! RouteKey) return null;
    return Padding(
      padding: const EdgeInsets.only(top: PdlSpacing.section),
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: PdlButton(
          key: keys.routeDetail.details,
          label: 'common.details'.tr(),
          icon: PdlIcons.route,
          variant: PdlButtonVariant.text,
          size: PdlButtonSize.sm,
          onPressed: () =>
              context.push(Paths.route(key.teamSlug, key.routeSlug)),
        ),
      ),
    );
  }

  /// « Profil » et son ⓘ, la mention provisoire, puis le profil.
  Widget _profileBlock(
    ShownRoute route,
    RouteCursorController cursor,
    RouteColorBy colorBy,
  ) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Row(
          children: <Widget>[
            Flexible(
              child: Text(
                'rides.routeSection.profile'.tr(),
                style: t.bodyStrong,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            DetailSourceButton(
              key: keys.routeDetail.profileSource,
              semanticLabel: 'rides.routeSection.profileSourceTitle'.tr(),
              onPressed: () => showDetailSourceSheet(
                context,
                key: keys.routeDetail.profileSourceSheet,
                title: 'rides.routeSection.profileSourceTitle'.tr(),
                text: 'routes.elevationCredit'.tr(),
              ),
            ),
          ],
        ),
        // « Profil d'altitude provisoire » tant que c'est l'altitude rapide
        // (`PENDING`) : comme au site, la mention se tait en `FAST` et `HD`.
        if (isElevationPending(route.elevationState))
          Padding(
            key: keys.routeDetail.elevationRefining,
            padding: const EdgeInsets.only(bottom: PdlSpacing.badgeGap),
            child: Text(
              'routes.elevationRefining'.tr(),
              style: t.xs.copyWith(color: c.textDimmed),
            ),
          ),
        RouteProfile(
          trackKey: widget.trackKey,
          route: route,
          mode: colorBy,
          cursor: cursor,
          selection: _selection,
          windLeg: widget.windLeg,
          profileKey: keys.routeDetail.elevationProfile,
        ),
      ],
    );
  }
}
