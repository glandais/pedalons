import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/config/config_provider.dart';
import '../../../../core/config/map_style_options.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/units/unit_system.dart';
import '../../../../keys.dart';
import '../../domain/route_climbs.dart';
import '../../domain/shown_route.dart';
import '../../domain/trace_legend.dart';
import '../../domain/track_key.dart';
import '../../domain/track_slope_colors.dart';
import '../../domain/track_surfaces.dart';
import '../../providers/route_climb_layer_provider.dart';
import '../../providers/route_elevation_provider.dart';
import 'climb_detail_sheet.dart';
import 'route_climbs_section.dart' show climbCategoryLabel;
import 'route_color_mode_switch.dart';
import 'route_cursor_controller.dart';
import 'trace_legend.dart' show TraceLayerOption;
import 'trace_profile.dart';
import 'waypoint_selection.dart';
import 'waypoint_sheet.dart';

/// Ce qu'un écran pose **en plus** sur la carte d'un parcours — le détail d'une
/// étape, un aperçu GPX (ledgers `MOB-94`, `MOB-105`) : le mode qu'il tient et
/// ceux qu'il propose, des couleurs de tracé prioritaires sur la pente et le
/// revêtement (le vent), des marqueurs, un interrupteur de la feuille des
/// couches. La carte en tire, en plein écran, la légende et le tiroir
/// « Profil » (ledger `MOB-223`).
@immutable
class RouteMapLayer {
  const RouteMapLayer({
    this.colorBy,
    this.modes = const <RouteColorBy>[],
    this.onColorByChanged,
    this.windLeg,
    this.attribution,
    this.segmentColors,
    this.markers = const <PdlMapMarker>[],
    this.onMarkerTapped,
    this.switches = const <PdlMapHeroSwitch>[],
  });

  /// Ce qui colore le tracé, **relu à chaque build** — plein écran compris,
  /// où le `RouteMap.colorBy` reçu à l'ouverture resterait figé : le choix
  /// fait sur l'interrupteur du plein écran s'y voit tout de suite. `null` :
  /// `RouteMap.colorBy`.
  final RouteColorBy? colorBy;

  /// Les modes de l'interrupteur du plein écran ; moins de deux, pas
  /// d'interrupteur.
  final List<RouteColorBy> modes;
  final ValueChanged<RouteColorBy>? onColorByChanged;

  /// Le leg météo de ce tracé **dès qu'une prévision existe**, quel que soit le
  /// mode, et le crédit des prévisions.
  final WeatherLegDto? windLeg;
  final WeatherAttributionDto? attribution;

  /// Une couleur par intervalle des lignes brutes (`PdlMapTrack`), à la place
  /// de la pente ou du revêtement. `null` : la coloration de la carte. Les
  /// bornes kilométriques s'effacent quand elle est posée : le tracé dit
  /// déjà autre chose.
  final List<Color>? segmentColors;

  final List<PdlMapMarker> markers;

  /// Le toucher d'un marqueur, avec le contexte de la carte qui l'a rendu.
  final void Function(BuildContext context, String id)? onMarkerTapped;

  /// Les interrupteurs de la feuille des couches, sous l'ombrage.
  final List<PdlMapHeroSwitch> switches;
}

/// Construit la [RouteMapLayer] d'une carte de parcours. Appelé au `build`
/// de **chaque** carte — l'encastrée, puis le plein écran, qui est une autre
/// instance : c'est ce qui garde ses `ref.watch` vivants là où l'écran
/// recouvert ne se reconstruit plus (voir `PdlMapHero`). `null` : rien.
typedef RouteMapLayerBuilder = RouteMapLayer? Function(
  BuildContext context,
  WidgetRef ref,
  ShownRoute route, {
  required bool fullscreen,
});

/// L'adaptateur entre un tracé affiché ([ShownRoute] : un parcours d'équipe
/// ou un aperçu GPX) et [PdlMap].
///
/// C'est tout ce qu'il reste des 276 lignes d'origine : la conversion du DTO
/// vers les types simples de `core/pdl/map`, et le branchement des fonds servis
/// par `ConfigDto.mapStyles[]`. **Aucune URL de style, aucun
/// `Future.delayed`, aucune couleur en dur.**
class RouteMap extends ConsumerStatefulWidget {
  const RouteMap({
    super.key,
    required this.route,
    this.trackKey,
    this.cursor,
    this.onMapTapped,
    this.fitPadding = const EdgeInsets.all(50),
    this.allowFullscreen = false,
    this.fullscreen = false,
    this.colorBy = RouteColorBy.grade,
    this.selection,
    this.layer,
    this.bottomInset = 0,
    this.climbs = false,
  });

  final ShownRoute route;

  /// D'où vient [route] : le profil du tiroir du plein écran s'y lit. `null` :
  /// pas de tiroir.
  final TrackKey? trackKey;

  /// Le réticule partagé avec le profil altimétrique. `null` : en plein écran,
  /// la carte tient celui de son tiroir.
  final RouteCursorController? cursor;

  /// Tap sur la carte, converti en distance cumulée par [cursor]. `null`
  /// signifie « hors du tracé », ce qui efface le réticule.
  final ValueChanged<double?>? onMapTapped;

  /// Marge de cadrage. La fiche parcours y réserve la hauteur de sa feuille :
  /// sans cela le tracé est cadré sur toute la carte, dont la feuille masque la
  /// moitié — « bien cadré » et pourtant à moitié invisible.
  final EdgeInsets fitPadding;

  /// Vrai quand la carte est une vignette dans une page qui défile (détail
  /// d'une étape) : elle offre alors le plein écran, et ne se laisse ni
  /// déplacer ni zoomer tant qu'elle n'y est pas — même repli que les groupes
  /// d'une sortie. La toucher l'y ouvre, sans poser le réticule
  /// (docs/LEDGER_*.md MOB-227). La fiche parcours, elle, **est** déjà la carte plein écran,
  /// et un bouton de plus n'y mènerait nulle part.
  final bool allowFullscreen;

  /// Vrai dans la page plein écran, que ce widget construit lui-même — voir
  /// `PdlMapHero.fullscreenBuilder`.
  final bool fullscreen;

  /// Ce qui colore le tracé : la pente des montées, ou le revêtement quand il
  /// est connu (`MOB-81`) — la pente sinon. Le vent et la difficulté (`RouteColorBy.wind`, `RouteColorBy.difficulty`) viennent
  /// des [layer] de l'écran, qui seul connaît le leg ; sans eux, la pente.
  final RouteColorBy colorBy;

  /// Le point de parcours choisi, partagé avec le profil et la liste (ledger
  /// `MOB-84`). `null` : les points s'affichent, sans interaction.
  final WaypointSelectionController? selection;

  /// Ce que l'écran pose en plus sur la carte ([RouteMapLayer]), transmis au
  /// plein écran. `null` : rien.
  final RouteMapLayerBuilder? layer;

  /// Ce qui couvre le bas de la carte hors d'elle — la feuille de la fiche
  /// parcours —, compté depuis son bord bas : l'échelle, le crédit ⓘ et
  /// Calques se posent au-dessus (`PdlMapHero.bottomInset`, ledger
  /// `docs/LEDGER_*.md MOB-129`). Pas transmis au plein écran, qui n'a pas de
  /// feuille.
  final double bottomInset;

  /// La carte d'un parcours qui offre sa couche « Cols et montées » (ledger
  /// `MOB-264`) : la case de la légende du plein écran, le liseré des montées
  /// et leurs pastilles, et le détail d'une montée au toucher. Transmis au
  /// plein écran. Faux : aucune montée sur la carte.
  final bool climbs;

  /// Vrai dans un test de widget : MapLibre n'y a pas de vue native, et la
  /// carte y est remplacée par [RouteMapProbe], qui garde le `PdlMap`
  /// construit pour qu'on lise ses tracés et ses marqueurs.
  @visibleForTesting
  static bool debugSkipNativeMap = false;

  @override
  ConsumerState<RouteMap> createState() => _RouteMapState();
}

class _RouteMapState extends ConsumerState<RouteMap> {
  final PdlMapController _controller = PdlMapController();

  ShownRoute get route => widget.route;

  /// Le réticule du tiroir d'un plein écran ouvert sans page (le lien
  /// `…/carte` d'un aperçu).
  RouteCursorController? _ownCursor;

  RouteCursorController? get _cursor => widget.cursor ?? _ownCursor;

  /// La montée dont la feuille de détail est ouverte (à partir de 1) quand la
  /// carte n'a pas de [RouteMap.trackKey] — sinon c'est
  /// `routeOpenClimbProvider`, que les deux cartes de la fiche partagent.
  int? _localOpenClimb;

  @override
  void initState() {
    super.initState();
    if (widget.fullscreen && widget.cursor == null) {
      _ownCursor = RouteCursorController(lines: _lines)
        ..distance.addListener(_pushCursor);
    }
    widget.cursor?.distance.addListener(_pushCursor);
  }

  @override
  void didUpdateWidget(RouteMap oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.cursor != widget.cursor) {
      oldWidget.cursor?.distance.removeListener(_pushCursor);
      widget.cursor?.distance.addListener(_pushCursor);
    }
  }

  @override
  void dispose() {
    widget.cursor?.distance.removeListener(_pushCursor);
    _ownCursor?.dispose();
    _controller.dispose();
    super.dispose();
  }

  /// Profil → carte. **Aucun `setState`** : on pousse la source GeoJSON du
  /// marqueur, l'arbre Flutter ne bouge pas d'un widget.
  void _pushCursor() {
    final RouteCursorController? cursor = _cursor;
    if (cursor == null) return;
    _controller.setCursor(cursor.positionFor(cursor.distance.value));
  }

  /// Les LineStrings du parcours, telles quelles.
  List<List<List<double>>> get _lines => route.lines;

  @override
  Widget build(BuildContext context) {
    final Brightness brightness = Theme.of(context).brightness;
    final AsyncValue<ResolvedMapStyle?> style = ref.watch(
      mapStyleProvider(brightness),
    );
    final AsyncValue<MapCenterDto> center = ref.watch(defaultCenterProvider);
    final ResolvedMapStyle? resolved = style.value;

    if (resolved == null) {
      // Pas de style servi, pas de carte : on n'invente pas d'URL de repli.
      return ColoredBox(
        color: context.pdl.surfaceAlt,
        child: Center(
          child: style.hasError
              ? Text('map.unavailable'.tr())
              : const CircularProgressIndicator(),
        ),
      );
    }

    final RouteMapLayer? layer = widget.layer?.call(
      context,
      ref,
      route,
      fullscreen: widget.fullscreen,
    );

    final RouteColorBy mode = layer?.colorBy ?? widget.colorBy;

    // Les couleurs du tracé suivent le **fond rendu**, jamais le thème.
    final MapPalette palette = MapPalette.of(resolved.tone);

    final List<RouteClimbRef> climbRefs = widget.climbs
        ? routeClimbRefs(route.tracks)
        : const <RouteClimbRef>[];
    final TrackKey? trackKey = widget.trackKey;
    // Dessinée case cochée ou non (docs/LEDGER_*.md MOB-264).
    final int? openClimb = trackKey == null
        ? _localOpenClimb
        : ref.watch(routeOpenClimbProvider(trackKey));
    final bool climbLayer =
        climbRefs.isNotEmpty &&
        trackKey != null &&
        ref.watch(routeClimbLayerProvider(trackKey));
    final List<RouteClimbRef> shownClimbs = <RouteClimbRef>[
      for (final RouteClimbRef r in climbRefs)
        if (climbLayer || r.number == openClimb) r,
    ];
    final List<PdlMapTrack> climbTracks = <PdlMapTrack>[];
    final List<PdlMapMarker> climbMarkers = <PdlMapMarker>[];
    for (final RouteClimbRef r in shownClimbs) {
      final List<List<double>> points = climbLine(
        route.tracks[r.trackIndex],
        r.climb,
      );
      if (points.length < 2) continue;
      final bool selected = r.number == openClimb;
      climbTracks.add(
        PdlMapTrack(
          id: 'climb-${r.number}',
          lines: _linesOf(points),
          color: selected ? palette.climbSelected : palette.climb,
          stroke: selected
              ? PdlTrackStroke.climbSelected
              : PdlTrackStroke.climb,
        ),
      );
      climbMarkers.add(_climbMarker(r, points.last));
    }

    final List<PdlMapTrack> tracks = <PdlMapTrack>[
      // Sous le tracé : le liseré d'une montée ne cache pas sa pente.
      ...climbTracks,
      PdlMapTrack(
        id: route.id,
        lines: _lines,
        color: palette.track,
        label: route.name,
        // Colorisation **par segment** : la pente lissée sur tout le tracé, la
        // règle du site (ledger `MOB-222`). Les couleurs de l'écran passent devant (le
        // vent sur le tracé) ; sans elles, les modes Météo et Difficulté se
        // lisent comme la pente.
        segmentColors:
            layer?.segmentColors ??
            switch (mode) {
              RouteColorBy.surface =>
                surfaceSegmentColors(route.tracks, palette) ??
                    gradeSegmentColors(route.tracks, palette: palette),
              RouteColorBy.grade ||
              RouteColorBy.wind ||
              RouteColorBy.difficulty => gradeSegmentColors(
                route.tracks,
                palette: palette,
              ),
            },
        dashedSegments:
            layer?.segmentColors == null &&
                mode == RouteColorBy.surface &&
                surfaceSegmentColors(route.tracks, palette) != null
            ? surfaceSegmentDashes(route.tracks)
            : null,
      ),
    ];

    final MapCenterDto? defaultCenter = center.value;

    return PdlMapHero(
      tone: resolved.tone,
      labels: PdlMapHeroLabels(
        enterFullscreen: 'map.enlarge'.tr(),
        exitFullscreen: 'map.exitFullscreen'.tr(),
        chooseBackground: 'map.chooseBackground'.tr(),
        backgroundSheetTitle: 'map.background'.tr(),
        hillshade: 'map.hillshade'.tr(),
      ),
      showFullscreenButton: widget.allowFullscreen || widget.fullscreen,
      isFullscreen: widget.fullscreen,
      // La vignette d'une page qui défile ne garde qu'« Agrandir » : le fond
      // et l'ombrage se règlent en plein écran (ledger
      // `docs/LEDGER_*.md MOB-129`).
      vignette: widget.allowFullscreen && !widget.fullscreen,
      bottomInset: widget.bottomInset,
      fullscreenBuilder: widget.allowFullscreen && !widget.fullscreen
          ? (BuildContext context) => RouteMap(
              route: route,
              trackKey: widget.trackKey,
              cursor: widget.cursor,
              onMapTapped: widget.onMapTapped,
              fullscreen: true,
              colorBy: widget.colorBy,
              selection: widget.selection,
              layer: widget.layer,
              climbs: widget.climbs,
            )
          : null,
      switches: <PdlMapHeroSwitch>[
        ...servedLightMapSwitch(ref, brightness),
        ...?layer?.switches,
      ],
      legend: widget.fullscreen
          ? traceMapLegend(
              traceLegendOf(
                mode,
                route,
                windLeg: layer?.windLeg,
                attribution: layer?.attribution,
              ),
              resolved.tone,
              layers: <TraceLayerOption>[
                if (climbRefs.isNotEmpty && trackKey != null)
                  TraceLayerOption(
                    id: 'climbs',
                    label: 'routes.climbLayer'.tr(
                      args: <String>['${climbRefs.length}'],
                    ),
                    value: climbLayer,
                    checkboxKey: keys.routeDetail.climbLayerToggle,
                    onChanged: (bool on) =>
                        ref
                                .read(
                                  routeClimbLayerProvider(trackKey).notifier,
                                )
                                .state =
                            on,
                  ),
              ],
            )
          : null,
      bottomLayer: widget.fullscreen ? _drawer(mode, layer) : null,
      styles: servedMapStyleOptions(ref),
      hillshadeEnabled: servedHillshadeEnabled(ref),
      hillshadeHint: servedHillshadeHint(context, ref),
      onHillshadeChanged: (bool on) =>
          ref.read(hillshadeEnabledProvider.notifier).set(on),
      selectedStyleId: resolved.selectedId,
      onStyleSelected: (String id) =>
          ref.read(mapStyleIdProvider.notifier).select(id),
      mapBuilder: (BuildContext context) => _selectionBuilder(
        (WaypointSelection? focus) => _map(
          context,
          resolved: resolved,
          tracks: tracks,
          defaultCenter: defaultCenter,
          focus: focus?.focus,
          layer: layer,
          climbMarkers: climbMarkers,
          climbTracks: climbTracks,
        ),
      ),
    );
  }

  /// Le tiroir du plein écran : l'interrupteur de l'écran, et le profil de la
  /// page — sauf sans altitude exploitable.
  Widget? _drawer(RouteColorBy mode, RouteMapLayer? layer) {
    final TrackKey? key = widget.trackKey;
    final List<RouteColorBy> modes = layer?.modes ?? const <RouteColorBy>[];
    final ValueChanged<RouteColorBy>? onChanged = layer?.onColorByChanged;
    final AsyncValue<ElevationSamples?>? samples = key == null
        ? null
        : ref.watch(routeElevationSamplesProvider(key));
    final bool flat =
        samples == null || (samples.hasValue && samples.value == null);
    return traceMapBottomLayer(
      cursor: _cursor?.distance,
      modeSwitch: modes.length > 1 && onChanged != null
          ? RouteColorModeSwitch(
              key: keys.routeDetail.fullscreenColorBy,
              modes: modes,
              value: mode,
              overMap: true,
              onChanged: onChanged,
            )
          : null,
      profile: flat
          ? null
          : (BuildContext context) => RouteProfile(
              trackKey: key!,
              route: route,
              mode: mode,
              cursor: _cursor,
              selection: widget.selection,
              windLeg: layer?.windLeg,
              height: drawerProfileHeight(context),
              profileKey: keys.routeDetail.drawerProfile,
            ),
    );
  }

  /// Écoute la sélection : seule la carte se reconstruit quand elle change.
  Widget _selectionBuilder(Widget Function(WaypointSelection?) builder) {
    final WaypointSelectionController? selection = widget.selection;
    if (selection == null) return builder(null);
    return ValueListenableBuilder<WaypointSelection?>(
      valueListenable: selection,
      builder: (BuildContext context, WaypointSelection? value, _) =>
          builder(value),
    );
  }

  void _openWaypoint(String key) {
    final WaypointDto? w = waypointByKey(route.waypoints, key);
    final WaypointSelectionController? selection = widget.selection;
    if (w == null || selection == null) return;
    openWaypoint(
      context,
      w,
      selection,
      key,
      units: ref.read(unitSystemProvider),
    );
  }

  Widget _map(
    BuildContext context, {
    required ResolvedMapStyle resolved,
    required List<PdlMapTrack> tracks,
    required MapCenterDto? defaultCenter,
    required PdlWaypointFocus? focus,
    required RouteMapLayer? layer,
    required List<PdlMapMarker> climbMarkers,
    required List<PdlMapTrack> climbTracks,
  }) {
    final void Function(BuildContext, String)? onMarker = layer?.onMarkerTapped;
    final bool vignette = widget.allowFullscreen && !widget.fullscreen;
    // Les marqueurs de la couche de l'écran gardent les leurs ; ceux des
    // montées ouvrent leur détail, ou, sur la vignette, le plein écran
    // (MOB-227).
    final List<PdlMapMarker> markers = <PdlMapMarker>[
      ...?layer?.markers,
      ...climbMarkers,
    ];
    final bool tappable = markers.isNotEmpty;
    final ValueChanged<double?>? onTapped = vignette
        ? null
        : widget.onMapTapped ?? _ownCursor?.moveTo;
    return _native(
      PdlMap(
        tone: resolved.tone,
        markers: markers,
        onMarkerTapped: !tappable || (onMarker == null && climbMarkers.isEmpty)
            ? null
            : (String id) {
                if (id.startsWith(_climbMarkerPrefix)) {
                  final int? n = int.tryParse(
                    id.substring(_climbMarkerPrefix.length),
                  );
                  // La vignette n'a que « Agrandir » (MOB-227).
                  if (vignette) {
                    PdlMapHero.openFullscreen(context);
                  } else if (n != null) {
                    _openClimbDetail(n);
                  }
                  return;
                }
                onMarker?.call(context, id);
              },
        onHighlightTapped: vignette || climbTracks.isEmpty
            ? null
            : (String id) {
                final int? n = int.tryParse(id.replaceFirst('climb-', ''));
                if (n != null) _openClimbDetail(n);
              },
        hillshade: servedHillshade(context, ref),
        controller: _controller,
        interactive: !vignette,
        onUnclaimedTap: vignette
            ? () => PdlMapHero.openFullscreen(context)
            : null,
        styleUrl: resolved.url,
        credit: servedMapCredit(resolved),
        scale: servedMapScale(ref),
        onMapTapped: onTapped == null
            ? null
            : (double lon, double lat) =>
                  onTapped(_cursor?.distanceNear(lon, lat)),
        tracks: tracks,
        start: _point(route.start) ?? route.firstPoint,
        end: _point(route.end) ?? route.lastPoint,
        waypoints: mapWaypointsOf(route.waypoints),
        focusedWaypoint: focus,
        onWaypointTapped: widget.selection == null ? null : _openWaypoint,
        kmMarkers: layer?.segmentColors != null
            ? const <PdlKmMarker>[]
            : computePdlKmMarkers(
                _lines,
                totalMeters: route.distance,
                unitMeters: ref
                    .watch(unitSystemProvider)
                    .longDistanceUnitMeters,
              ),
        initialCenter: defaultCenter == null
            ? null
            : PdlMapPoint(lon: defaultCenter.lon, lat: defaultCenter.lat),
        initialZoom: defaultCenter?.zoom ?? 5,
        fitBox: PdlMapBox.ofTracks(tracks),
        fitPadding: widget.fitPadding,
      ),
    );
  }

  static const String _climbMarkerPrefix = 'climb:';

  /// Une ligne par montée, la même `List` d'un `build` à l'autre.
  static final Expando<List<List<List<double>>>> _lineSets =
      Expando<List<List<List<double>>>>('climbLines');

  static List<List<List<double>>> _linesOf(List<List<double>> points) =>
      _lineSets[points] ??= <List<List<double>>>[points];

  /// La pastille du sommet : la catégorie, aux couleurs du badge, ou le numéro
  /// de la montée quand elle n'en a pas.
  PdlMapMarker _climbMarker(RouteClimbRef r, List<double> summit) {
    final PdlColors c = context.pdl;
    final ClimbCategory category = ClimbCategory.fromJson(
      r.climb.category ?? '',
    );
    final bool ranked = r.climb.category != null;
    final String name =
        r.climb.name ??
        'routes.climbNumber'.tr(
          namedArgs: <String, String>{'index': '${r.number}'},
        );
    return PdlMapMarker(
      id: '$_climbMarkerPrefix${r.number}',
      lon: summit[0],
      lat: summit[1],
      size: Size(
        ranked ? PdlMetrics.thumbSm : PdlMetrics.thumbSm / 2,
        PdlMetrics.tapTarget / 2,
      ),
      alignment: Alignment.bottomCenter,
      semanticLabel: 'routes.climbDetail.mapMarker'.tr(
        namedArgs: <String, String>{'name': name},
      ),
      // Le texte agrandi par l'accessibilité rétrécit au lieu de déborder ; la
      // cible tactile, elle, est élargie à 44 dp par `PdlMapMarkerTarget`.
      child: FittedBox(
        child: PdlBadge(
          label: ranked ? climbCategoryLabel(r.climb.category) : '${r.number}',
          tone: category.tone(c),
          filled: true,
          size: PdlBadgeSize.lg,
        ),
      ),
    );
  }

  /// Ouvre le détail de la montée [n] : en plein écran, la caméra se cadre
  /// d'abord sur elle, au-dessus de la feuille ; la montée reste dessinée tant
  /// que la feuille est ouverte.
  Future<void> _openClimbDetail(int n) async {
    final List<RouteClimbRef> refs = routeClimbRefs(route.tracks);
    final TrackKey? key = widget.trackKey;
    final int? open = key == null
        ? _localOpenClimb
        : ref.read(routeOpenClimbProvider(key));
    if (n < 1 || n > refs.length || open != null) return;
    final RouteClimbRef r = refs[n - 1];
    if (widget.fullscreen) {
      final PdlMapBox? box = PdlMapBox.ofPoints(<PdlMapPoint>[
        for (final List<double> p in climbLine(
          route.tracks[r.trackIndex],
          r.climb,
        ))
          if (p.length >= 2) PdlMapPoint(lon: p[0], lat: p[1]),
      ]);
      final Size size = MediaQuery.sizeOf(context);
      if (box != null) {
        await _controller.fitBox(
          box,
          viewSize: size,
          padding: EdgeInsets.fromLTRB(50, 50, 50, size.height / 2),
        );
      }
    }
    if (!mounted) return;
    if (key != null) {
      await showClimbDetail(context, route: route, number: n, trackKey: key);
      return;
    }
    setState(() => _localOpenClimb = n);
    await showClimbDetail(context, route: route, number: n);
    if (mounted) setState(() => _localOpenClimb = null);
  }

  Widget _native(PdlMap map) =>
      RouteMap.debugSkipNativeMap ? RouteMapProbe(map: map) : map;

  /// Le départ et l'arrivée servis par le contrat ; à défaut, les extrémités du
  /// tracé — c'est ce que faisait l'implémentation d'origine.
  PdlMapPoint? _point(GeoJsonPoint? point) {
    if (point != null && point.coordinates.length >= 2) {
      return PdlMapPoint(lon: point.coordinates[0], lat: point.coordinates[1]);
    }
    return null;
  }
}

/// La carte d'un test de widget ([RouteMap.debugSkipNativeMap]) : un fond
/// vide qui porte le `PdlMap` que l'écran aurait rendu.
@visibleForTesting
class RouteMapProbe extends StatelessWidget {
  const RouteMapProbe({super.key, required this.map});

  final PdlMap map;

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

/// Les extrémités du tracé, quand `start` / `end` sont absents du DTO.
extension RouteMapEndpoints on ShownRoute {
  PdlMapPoint? get firstPoint => _endpoint(first: true);
  PdlMapPoint? get lastPoint => _endpoint(first: false);

  PdlMapPoint? _endpoint({required bool first}) {
    for (final TrackDto t in first ? tracks : tracks.reversed) {
      final List<List<double>> line = t.line.coordinates;
      if (line.isEmpty) continue;
      final List<double> c = first ? line.first : line.last;
      if (c.length < 2) continue;
      return PdlMapPoint(lon: c[0], lat: c[1]);
    }
    return null;
  }
}
