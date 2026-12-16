import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/config/config_provider.dart';
import '../../../../core/config/map_style_options.dart';
import '../../../../core/geo/polyline_index.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/units/unit_system.dart';
import '../../../../keys.dart';
import '../../../routes/domain/route_color_mode.dart';
import '../../../routes/domain/route_wind.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/trace_legend.dart';
import '../../../routes/domain/track_key.dart';
import '../../../routes/domain/track_slope_colors.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/drawer_cursor.dart';
import '../../../routes/presentation/widgets/route_climb_overlay.dart';
import '../../../routes/presentation/widgets/route_color_mode_switch.dart';
import '../../../routes/presentation/widgets/trace_legend.dart';
import '../../../routes/presentation/widgets/trace_profile.dart';
import '../../../routes/presentation/widgets/waypoint_selection.dart';
import '../../../routes/presentation/widgets/waypoint_sheet.dart';
import '../../domain/ride_climb_columns.dart';
import '../../domain/ride_route_layers.dart';
import '../../domain/ride_weather_map.dart';
import '../../domain/solo_group.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_group_selection_provider.dart';
import 'ride_route_profile.dart';
import 'ride_weather_map_markers.dart';
import 'weather_map_layer.dart';

/// La carte multi-tracés de l'écran 12, et la moitié cartographique de la
/// sélection croisée.
///
/// **Une couche par parcours distinct** ([rideRouteLayers]) — plus jamais une
/// par groupe : trois groupes sur un même parcours sont une trace, une
/// couleur, une case de la légende. Toutes adossées à une même
/// source : le SDK MapLibre rend `queryLayers` sans les propriétés de
/// l'entité touchée, donc seul le `layerId` porte l'identité d'un tracé
/// (§1.0.3-7) — ici le `routeSlug`. `PdlMap` s'en charge ; ce widget lui donne
/// les tracés, la couleur de chacun, et reçoit le tap.
///
/// La sélection est **un parcours**. Toucher une trace la sélectionne (mise en
/// évidence, profil) et n'ouvre aucune page. Le widget lit et écrit lui-même
/// la sélection de l'écran ([resolvedRideRouteSlug], [selectRideRoute]) :
/// c'est ce qui la garde vivante dans la page plein écran, que l'écran masqué
/// ne peut plus nourrir (voir `PdlMapHero`).
///
/// Avec [focusGroup] — la vue d'un groupe sur la page de la sortie (ledger
/// `MOB-244`, comme `WEB-310` au site) —, la carte garde **tous** les tracés,
/// cadrée sur l'emprise de la sortie : celui du groupe coloré par le calque
/// choisi, porté devant, avec ses bornes et ses points ; les autres en bleu
/// neutre (`slopeNeutral`). Ni cases, ni pilule : la barre des groupes de la
/// page nomme le groupe. Toucher un autre tracé appelle [onGroupTapped] avec
/// le groupe qui le roule.
///
/// Les géométries sont **dédoublonnées par `routeSlug`** en amont : dix groupes
/// sur trois parcours coûtent trois appels.
///
/// Avec [focusGroup] — ou sur le détail d'une **sortie solo à un seul
/// parcours** ([rideMapColorsLikeRoute]) —, le tracé se colore **comme celui
/// d'un parcours** (ledger `MOB-105`) : la pente des montées, le revêtement,
/// ou le vent relatif de [weatherLeg] (mode « Météo », ledgers `MOB-91`,
/// `MOB-94`) — dos, travers, face, les pastilles et la goutte, encastrée comme
/// en plein écran (ledger `MOB-107`) ; la légende est derrière son bouton, en
/// plein écran (ledger `MOB-223`). Le choix est [rideMapColorModeProvider], sur la pente par
/// défaut ; il se fait sous la carte encastrée (`RouteColorModeSwitch`) et,
/// en plein écran, par le même interrupteur, dans le tiroir « Profil ». Les
/// modes proposés sont ceux de [rideMapColorModes].
///
/// Une sortie à **plusieurs groupes** garde une couleur par couche — comme ses
/// légendes et sa pilule. Une **sortie solo dont le groupe roule un autre
/// parcours** que la sortie aussi, comme au site. Ces cartes n'ont que
/// « Parcours | Météo | Difficulté » ([RideMapColorSwitch], ledgers `MOB-224`,
/// `WEB-247`), et Météo ou Difficulté n'y colore qu'**un** parcours ([rideMapWeatherGroup]) : celui du groupe unique,
/// ou, à plusieurs groupes, celui du groupe où la personne est inscrite (ledger
/// `MOB-152`) ; les autres passent au bleu neutre, deux couleurs de parcours
/// étant celles du vent. Inscrite nulle part, ni « Météo » ni « Difficulté », chaque
/// groupe l'a sur sa carte. En plein écran, la légende nomme les parcours, une
/// case chacun, et le tiroir « Profil » déroule celui en évidence.
///
/// Le réticule d'un point de la frise météo touché ([cursorDistance], ledger
/// `MOB-93`) se pose sur le parcours du groupe.
class RideGroupsMap extends ConsumerWidget {
  const RideGroupsMap({
    super.key,
    required this.rideKey,
    required this.ride,
    this.focusGroup,
    this.onGroupTapped,
    this.fullscreen = false,
    this.seedExtent,
    this.weatherLeg,
    this.weatherAttribution,
    this.cursorDistance,
  });

  final RideKey rideKey;
  final RideDto ride;

  /// Le groupe que la page de la sortie montre (sa vue, ledger `MOB-244`) :
  /// son tracé se colore comme un parcours, les autres passent au bleu
  /// neutre. `null` sur la vue « Tous ».
  final RideGroupDto? focusGroup;

  /// Sur la vue d'un groupe ([focusGroup]), le toucher d'un autre tracé : le
  /// groupe qui le roule (le premier, dans l'ordre de la sortie). Pas en plein
  /// écran, construit pour le groupe d'alors : la vue changerait dessous.
  final ValueChanged<RideGroupDto>? onGroupTapped;

  /// L'emprise que l'écran connaissait au moment de pousser le plein écran.
  ///
  /// La page est une seconde instance, et le lot de géométries est
  /// `autoDispose` : le temps qu'elle le recharge, `extent` y vaut `null` et
  /// la carte se rabattrait sur le lieu de départ — un cadrage serré, puis un
  /// saut jusqu'à l'emprise réelle une fraction de seconde plus tard. Cette
  /// graine **est** l'emprise du backend, relevée un instant plus tôt.
  final BoundsDto? seedExtent;

  /// Le leg météo du groupe de [rideMapWeatherGroup] — celui de [focusGroup],
  /// le groupe unique d'une sortie solo, ou mon groupe à plusieurs groupes —,
  /// `null` sans prévision chargée. Il n'a d'effet qu'avec
  /// une prévision ([showsWindOnMap]) : il propose alors le mode « Météo ».
  final WeatherLegDto? weatherLeg;

  /// Le crédit des prévisions (`RideWeatherDto.attribution`), porté par la
  /// légende du mode « Météo ».
  final WeatherAttributionDto? weatherAttribution;

  /// Le réticule, en mètres le long du parcours du groupe, **distance chaînée
  /// des DTO météo** (traces bout à bout, saut nul : [pointsAtDistances]) —
  /// le point de la frise météo touché. `null` : aucun.
  final double? cursorDistance;

  /// Vrai dans la page plein écran, que ce widget construit lui-même : la
  /// carte y prend tout l'écran et le bouton devient une sortie. C'est **la**
  /// raison pour laquelle le plein écran reconstruit `RideGroupsMap` au lieu
  /// de recopier son hero — voir `PdlMapHero.fullscreenBuilder`.
  final bool fullscreen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Encastrée, la carte n'a pas de tiroir, donc pas de réticule à suivre.
    if (!fullscreen) return _build(context, ref, null, null);
    final String? slug = _shownSlug(ref);
    final RouteDetailDto? route = slug == null
        ? null
        : ref.watch(rideRouteGeometryProvider(_routeRef(slug))).value;
    return DrawerCursor(
      traces: <DrawerTrace>[if (route != null) (start: 0, route: route.shown)],
      builder: (PdlMapController controller, ValueNotifier<double?>? cursor) =>
          _build(context, ref, controller, cursor),
    );
  }

  RouteRef _routeRef(String slug) => RouteRef(
    teamSlug: ride.team.slug,
    rideSlug: rideKey.rideSlug,
    routeSlug: slug,
  );

  /// Le parcours en évidence, que nomme la pilule et que déroule le tiroir :
  /// celui de la sélection ou, masqué dans la légende, le premier encore
  /// dessiné, comme au site.
  String? _shownSlug(WidgetRef ref) {
    final RideGroupDto? focus = focusGroup;
    if (focus != null) return focus.routeSlug;
    final String? selected = resolvedRideRouteSlug(ref, rideKey, ride);
    final List<RideRouteLayer> layers = rideRouteLayers(ride);
    if (layers.length < 2) return selected;
    final Set<String> hidden = ref.watch(hiddenRideRoutesProvider(rideKey));
    if (!hidden.contains(selected)) return selected;
    for (final RideRouteLayer l in layers) {
      if (!hidden.contains(l.routeSlug)) return l.routeSlug;
    }
    return null;
  }

  Widget _build(
    BuildContext context,
    WidgetRef ref,
    PdlMapController? controller,
    ValueNotifier<double?>? drawerCursor,
  ) {
    final double height = PdlMetrics.detailMapHeight(
      MediaQuery.sizeOf(context).height,
    );
    final Brightness brightness = Theme.of(context).brightness;
    final AsyncValue<ResolvedMapStyle?> style = ref.watch(
      mapStyleProvider(brightness),
    );

    final RideGroupDto? focus = focusGroup;
    // Toutes les couches, sur la vue d'un groupe aussi : son tracé se détache
    // des autres, qui restent pour situer les groupes entre eux.
    final List<RideRouteLayer> layers = rideRouteLayers(ride);
    if (layers.isEmpty) {
      return PdlCard(
        child: PdlEmptyState(
          variant: PdlEmptyVariant.empty,
          icon: PdlIcons.route,
          title: 'rides.noRouteTitle'.tr(),
          message: 'rides.noRouteMessage'.tr(),
        ),
      );
    }

    // Une entrée de cache par parcours distinct, et une seule.
    final Map<String, RouteDetailDto> geometries = <String, RouteDetailDto>{};
    for (final RideRouteLayer layer in layers) {
      final RouteDetailDto? route = ref
          .watch(rideRouteGeometryProvider(_routeRef(layer.routeSlug)))
          .value;
      if (route != null) geometries[layer.routeSlug] = route;
    }

    final bool multi = layers.length > 1;
    final String? selectedSlug = _shownSlug(ref);
    // Sur la vue d'un groupe, pas de cases dans la légende : rien n'est masqué.
    final Set<String> hidden = multi && focus == null
        ? ref.watch(hiddenRideRoutesProvider(rideKey))
        : const <String>{};

    // Le vent sur le tracé : le parcours d'un groupe (sa page, le détail
    // d'une sortie solo, ou mon groupe à plusieurs groupes), une prévision,
    // et le mode choisi. Sinon le trait habituel, même si le mode reste
    // allumé.
    final RideGroupDto? weatherGroup = rideMapWeatherGroup(ride, focus);
    final String? weatherSlug = weatherGroup?.routeSlug;
    // Un parcours masqué dans la légende ne porte plus le vent :
    // ni légende, ni crédit, ni bascule pour un tracé qui n'est pas dessiné.
    final WeatherLegDto? windLeg =
        weatherSlug != null &&
            !hidden.contains(weatherSlug) &&
            showsWindOnMap(weatherLeg)
        ? weatherLeg
        : null;
    // Ce qui colore le parcours du groupe : le choix fait sous la carte,
    // ramené sur la pente quand il n'est pas proposé.
    final List<RouteColorBy> modes = rideMapColorModes(
      ref,
      rideKey: rideKey,
      ride: ride,
      focusGroup: focusGroup,
      weatherLeg: weatherLeg,
    );
    final RouteColorBy colorBy = resolveRouteColorBy(
      ref.watch(rideMapColorModeProvider(rideKey)),
      modes,
    );
    final bool windMode = windLeg != null && colorBy.usesWind;
    // Le parcours du groupe se colore comme un parcours — pente, revêtement,
    // vent, difficulté —, ou, sur une carte à plusieurs couches, par le mode
    // du vent choisi (Météo ou Difficulté, `docs/LEDGER_*.md WEB-247`)
    // seulement.
    final bool likeRoute = rideMapColorsLikeRoute(ride, focusGroup);
    final RouteColorBy? groupColorBy = weatherGroup == null
        ? null
        : likeRoute || windMode
        ? colorBy
        : null;
    // La rampe que suivent l'échantillon de la légende et la pastille.
    final WindColoring? windColoring = windMode
        ? windColoringOf(colorBy)
        : null;

    // Le ton du fond rendu, pas celui du thème : il choisit la palette des
    // tracés, des pastilles et de la légende (BRAND-12).
    final MapTone tone = style.value?.tone ?? MapTone.light;
    final MapPalette palette = MapPalette.of(tone);

    final List<PdlMapTrack> tracks = _tracks(
      layers,
      geometries,
      selectedSlug,
      hidden,
      groupColorBy,
      windMode ? windLeg : null,
      weatherSlug,
      context.pdl,
      palette,
      // En Météo ou en Difficulté, une couleur de parcours se lirait comme un
      // vent ou une pente ; sur la vue d'un groupe, les autres tracés sont en
      // bleu neutre.
      neutral: (windMode && !likeRoute) || focus != null,
    );

    // La couche « Cols et montées » du parcours de la vue (ledger `MOB-266`) :
    // ses liserés passent sous le tracé, ses pastilles s'ajoutent aux autres.
    final String? climbSlug = rideClimbSlug(ride, focus);
    final RouteDetailDto? climbRoute = climbSlug == null
        ? null
        : geometries[climbSlug];
    final RouteClimbOverlay climbs = climbRoute == null
        ? RouteClimbOverlay.none
        : watchRouteClimbOverlay(
            context,
            ref,
            route: climbRoute.shown,
            trackKey: RouteKey(teamSlug: ride.team.slug, routeSlug: climbSlug!),
            palette: palette,
          );
    if (climbs.tracks.isNotEmpty) {
      final int at = tracks.indexWhere((PdlMapTrack t) => t.id == climbSlug);
      tracks.insertAll(at < 0 ? 0 : at, climbs.tracks);
    }

    // L'emprise vient du serveur (`RoutesBulkResponse.extent`), pas d'un
    // parcours des sommets : elle arrive **avec** le premier lot, et couvre
    // déjà tous les parcours demandés — y compris ceux dont la géométrie est
    // encore en vol. La vue d'un groupe garde ce cadrage : changer de groupe ne
    // fait pas bouger la carte.
    final BoundsDto? extent =
        ref.watch(rideRouteGeometriesProvider(rideKey)).extent ?? seedExtent;
    final PdlMapBox? fitBox = extent == null
        ? null
        : PdlMapBox(
            minLon: extent.minLon,
            minLat: extent.minLat,
            maxLon: extent.maxLon,
            maxLat: extent.maxLat,
          );

    final String? styleUrl = style.value?.url;
    if (styleUrl == null) {
      return PdlSkeleton(height: height, borderRadius: PdlRadii.mdAll);
    }

    RideRouteLayer? selectedLayer;
    for (final RideRouteLayer l in layers) {
      if (l.routeSlug == selectedSlug) selectedLayer = l;
    }

    // Le parcours du groupe, celui que la légende décrit.
    final ShownRoute? shown = geometries[weatherSlug]?.shown;

    final Widget hero = PdlMapHero(
      tone: tone,
      isFullscreen: fullscreen,
      // Encastrée, une vignette : « Agrandir » seul, les couches se règlent
      // en plein écran (ledger `docs/LEDGER_*.md MOB-129`).
      vignette: !fullscreen,
      // La pilule du parcours sélectionné, dans la coquille et non dans les
      // `overlays` de la carte : en plein écran, le hero l'écarte de
      // « Fermer », en haut à gauche.
      pill: multi && focus == null && selectedLayer != null
          ? _pill(
              selectedLayer,
              palette,
              windColoring: windColoring,
              colored: selectedLayer.routeSlug == weatherSlug,
            )
          : null,
      fullscreenBuilder: fullscreen
          ? null
          : (BuildContext context) => RideGroupsMap(
              rideKey: rideKey,
              ride: ride,
              focusGroup: focusGroup,
              fullscreen: true,
              seedExtent: extent,
              weatherLeg: weatherLeg,
              weatherAttribution: weatherAttribution,
              cursorDistance: cursorDistance,
            ),
      labels: PdlMapHeroLabels(
        enterFullscreen: 'map.enlarge'.tr(),
        exitFullscreen: 'map.exitFullscreen'.tr(),
        chooseBackground: 'map.background'.tr(),
        backgroundSheetTitle: 'map.background'.tr(),
        hillshade: 'map.hillshade'.tr(),
      ),
      styles: servedMapStyleOptions(ref),
      hillshadeEnabled: servedHillshadeEnabled(ref),
      hillshadeHint: servedHillshadeHint(context, ref),
      onHillshadeChanged: (bool on) =>
          ref.read(hillshadeEnabledProvider.notifier).set(on),
      switches: servedLightMapSwitch(ref, brightness),
      selectedStyleId: style.value?.selectedId,
      onStyleSelected: (String id) =>
          ref.read(mapStyleIdProvider.notifier).select(id),
      // Une carte à une couleur par parcours les nomme, avec une case chacun,
      // et n'explique que le vent, en Météo ou en Difficulté (ledgers
      // `MOB-224`, `WEB-247`).
      legend: fullscreen
          ? traceMapLegend(
              _legend(colorBy, windLeg, windMode, shown),
              tone,
              traces: multi && focus == null
                  ? _traces(
                      layers,
                      geometries,
                      hidden,
                      windColoring,
                      weatherSlug,
                      palette,
                    )
                  : const <TraceOption>[],
              onTraceToggle: (String slug) {
                final StateController<Set<String>> c = ref.read(
                  hiddenRideRoutesProvider(rideKey).notifier,
                );
                c.state = TraceOption.toggled(c.state, slug);
              },
              layers: <TraceLayerOption>[
                if (climbSlug != null)
                  ?climbs.legendOption(
                    ref,
                    RouteKey(teamSlug: ride.team.slug, routeSlug: climbSlug),
                  ),
              ],
            )
          : null,
      // En plein écran, le tiroir « Profil » et le même interrupteur que sous
      // la carte encastrée, sur le même état (ledgers `MOB-105`, `MOB-223`).
      // Posé par la coquille, pas dans les `overlays` de la carte : ceux-ci
      // n'apparaissent qu'une fois la vue native prête.
      bottomLayer: fullscreen
          ? _drawer(
              ref,
              modes: modes,
              colorBy: colorBy,
              // Le vent n'est connu que sur le parcours du groupe.
              windLeg: selectedSlug == weatherSlug ? windLeg : null,
              routeSlug: selectedSlug,
              cursor: drawerCursor,
            )
          : null,
      mapBuilder: (BuildContext context) => _map(
        context,
        styleUrl,
        servedMapCredit(style.value),
        tracks,
        selectedSlug,
        fitBox,
        ref,
        geometries,
        windMode ? windLeg : null,
        weatherSlug == null || hidden.contains(weatherSlug)
            ? null
            : geometries[weatherSlug],
        _cursor(geometries[selectedSlug]),
        tone,
        controller,
        climbs,
        climbRoute,
      ),
    );

    // En plein écran la carte prend la page : pas de hauteur imposée.
    return fullscreen ? hero : SizedBox(height: height, child: hero);
  }

  /// Ce qui colore le parcours du groupe ; sur une carte à une couleur par
  /// parcours, le vent seulement.
  TraceLegendContent? _legend(
    RouteColorBy colorBy,
    WeatherLegDto? windLeg,
    bool windMode,
    ShownRoute? route,
  ) {
    if (route == null) return null;
    if (!rideMapColorsLikeRoute(ride, focusGroup) && !windMode) return null;
    return traceLegendOf(
      colorBy,
      route,
      windLeg: windLeg,
      attribution: weatherAttribution,
    );
  }

  /// Les parcours à cocher dans la légende ; l'échantillon est le trait de la
  /// carte : en Météo ou en Difficulté ([windColoring]), la rampe du mode pour
  /// le parcours du groupe, le bleu neutre pour les autres.
  List<TraceOption> _traces(
    List<RideRouteLayer> layers,
    Map<String, RouteDetailDto> geometries,
    Set<String> hidden,
    WindColoring? windColoring,
    String? weatherSlug,
    MapPalette palette,
  ) {
    final bool windMode = windColoring != null;
    return <TraceOption>[
      for (final RideRouteLayer l in layers)
        TraceOption(
          id: l.routeSlug,
          label: l.label,
          distance: geometries[l.routeSlug]?.distance,
          color: windMode
              ? palette.slopeNeutral
              : palette.multiTrackStroke(l.colorIndex).color,
          dashed: !windMode && palette.multiTrackStroke(l.colorIndex).dashed,
          ramp: windMode && l.routeSlug == weatherSlug
              ? windColoringRamp(windColoring, palette)
              : null,
          visible: !hidden.contains(l.routeSlug),
        ),
    ];
  }

  Widget? _drawer(
    WidgetRef ref, {
    required List<RouteColorBy> modes,
    required RouteColorBy colorBy,
    required WeatherLegDto? windLeg,
    required String? routeSlug,
    required ValueNotifier<double?>? cursor,
  }) {
    final RouteRef? routeRef = routeSlug == null ? null : _routeRef(routeSlug);
    final AsyncValue<ElevationSamples?>? samples = routeRef == null
        ? null
        : ref.watch(rideRouteElevationProvider(routeRef));
    final bool flat =
        samples == null || (samples.hasValue && samples.value == null);
    return traceMapBottomLayer(
      cursor: cursor,
      modeSwitch: modes.length > 1
          ? RideMapColorSwitch(
              key: keys.routeDetail.fullscreenColorBy,
              rideKey: rideKey,
              ride: ride,
              focusGroup: focusGroup,
              modes: modes,
              value: colorBy,
              overMap: true,
            )
          : null,
      profile: flat
          ? null
          : (BuildContext context) => RideRouteProfile(
              routeRef: routeRef!,
              mode: colorBy,
              windLeg: windLeg,
              cursor: cursor,
              height: drawerProfileHeight(context),
              profileKey: keys.routeDetail.drawerProfile,
            ),
    );
  }

  Widget _map(
    BuildContext context,
    String styleUrl,
    PdlMapCredit credit,
    List<PdlMapTrack> tracks,
    String? selectedSlug,
    PdlMapBox? fitBox,
    WidgetRef ref,
    Map<String, RouteDetailDto> geometries,
    WeatherLegDto? windLeg,
    RouteDetailDto? windRoute,
    PdlMapPoint? cursor,
    MapTone tone,
    PdlMapController? controller,
    RouteClimbOverlay climbs,
    RouteDetailDto? climbRoute,
  ) {
    // **La carte encastrée ne se manipule pas.** Elle vit au milieu d'une liste
    // qui défile : un pan y dispute le doigt au défilement de la page, et le
    // geste part à moitié dans l'un, à moitié dans l'autre. Le tap reste : il
    // ouvre un point ou sélectionne un autre parcours et, partout ailleurs,
    // mène au plein écran, où plus rien ne se dispute le doigt (ledger
    // `docs/LEDGER_*.md MOB-227`).
    final bool fullscreen = PdlMapHero.isFullscreenOf(context);

    // Les points du parcours sélectionné.
    final List<WaypointDto> waypoints = selectedSlug == null
        ? const <WaypointDto>[]
        : (geometries[selectedSlug]?.waypoints ?? const <WaypointDto>[]);
    final WaypointSelectionController selection = ref.watch(
      rideWaypointSelectionProvider(rideKey),
    );

    // Les pastilles météo et la goutte, en mode « Météo », encastrée comme
    // en plein écran (ledger `MOB-107`, qui revient sur `MOB-92`). La
    // vignette ne se manipule pas : toucher une pastille y ouvre le plein
    // écran, jamais sa feuille — celle-ci est pour le plein écran. Le
    // réticule de la frise, une couche de la carte, passe sous les pastilles
    // sans les déplacer.
    final UnitSystem units = ref.watch(unitSystemProvider);
    final List<PdlMapMarker> weatherMarkers =
        windLeg != null && windRoute != null
        ? weatherMarkersOnRoute(
            windRoute.shown,
            windLeg,
            units: units,
            timezone: ride.timezone,
          )
        : const <PdlMapMarker>[];

    // Les bornes kilométriques d'une carte à un seul tracé (ledgers `MOB-120`,
    // `MOB-121`). Pas en mode « Météo », où les pastilles prennent la place.
    final String? kmSlug =
        selectedSlug ?? (tracks.isEmpty ? null : tracks.first.id);
    final List<PdlKmMarker> kmMarkers =
        windLeg == null && rideMapShowsKmMarkers(ride, focusGroup)
        ? _kmMarkers(geometries[kmSlug], units)
        : const <PdlKmMarker>[];

    return ValueListenableBuilder<WaypointSelection?>(
      valueListenable: selection,
      builder: (BuildContext context, WaypointSelection? picked, _) => _native(
        PdlMap(
          tone: tone,
          controller: controller,
          waypoints: mapWaypointsOf(waypoints),
          focusedWaypoint: picked?.focus,
          onWaypointTapped: (String key) {
            final WaypointDto? w = waypointByKey(waypoints, key);
            if (w == null) return;
            openWaypoint(
              context,
              w,
              selection,
              key,
              units: ref.read(unitSystemProvider),
            );
          },
          kmMarkers: kmMarkers,
          markers: <PdlMapMarker>[...weatherMarkers, ...climbs.markers],
          revealTappedMarker: fullscreen,
          onMarkerTapped: weatherMarkers.isEmpty && climbs.markers.isEmpty
              ? null
              : (String id) {
                  // Une pastille de montée : la vignette n'a que « Agrandir »,
                  // le plein écran ouvre le détail (ledger `MOB-266`).
                  final int? climb = RouteClimbOverlay.markerNumber(id);
                  if (climb != null) {
                    if (!fullscreen) {
                      PdlMapHero.openFullscreen(context);
                    } else if (climbRoute != null) {
                      openRouteClimbOnMap(
                        context,
                        ref,
                        route: climbRoute.shown,
                        trackKey: _climbKey(climbRoute),
                        number: climb,
                        fitController: controller,
                      );
                    }
                    return;
                  }
                  if (!fullscreen) {
                    PdlMapHero.openFullscreen(context);
                  } else if (windLeg != null) {
                    openWeatherMapMarker(
                      context,
                      id,
                      leg: windLeg,
                      units: units,
                      timezone: ride.timezone,
                    );
                  }
                },
          onHighlightTapped: !fullscreen || climbs.tracks.isEmpty
              ? null
              : (String id) {
                  final int? climb = RouteClimbOverlay.trackNumber(id);
                  if (climb == null || climbRoute == null) return;
                  openRouteClimbOnMap(
                    context,
                    ref,
                    route: climbRoute.shown,
                    trackKey: _climbKey(climbRoute),
                    number: climb,
                    fitController: controller,
                  );
                },
          cursor: cursor,
          styleUrl: styleUrl,
          credit: credit,
          scale: servedMapScale(ref),
          hillshade: servedHillshade(context, ref),
          interactive: fullscreen,
          onUnclaimedTap: fullscreen
              ? null
              : () => PdlMapHero.openFullscreen(context),
          tracks: tracks,
          start: _point(ride.startPlace),
          end: _point(ride.endPlace),
          initialCenter: _defaultCenter(ref),
          fitBox: fitBox,
          selectedTrackId: selectedSlug,
          // Un tap sur une trace **sélectionne son parcours** — il n'ouvre plus
          // la page d'un groupe. La page d'un groupe n'a qu'un tracé : rien à
          // sélectionner.
          // Sur la vue d'un groupe, il ouvre celle du groupe qui roule le
          // tracé touché (ledger `MOB-244`).
          onTrackSelected: focusGroup != null
              ? (fullscreen ? null : (String? slug) => _tapFocused(slug))
              : (String? slug) {
                  if (slug == null) return;
                  // Un liseré de montée n'est pas un parcours : sur la
                  // vignette il ouvre le plein écran, il ne sélectionne rien.
                  if (RouteClimbOverlay.trackNumber(slug) != null) {
                    if (!fullscreen) PdlMapHero.openFullscreen(context);
                    return;
                  }
                  selectRideRoute(ref, rideKey, ride, slug);
                },
        ),
      ),
    );
  }

  /// La clé d'état du parcours des montées : celle de sa fiche (ledger
  /// `MOB-266`).
  RouteKey _climbKey(RouteDetailDto route) =>
      RouteKey(teamSlug: ride.team.slug, routeSlug: route.slug);

  /// Le toucher d'un tracé sur la vue d'un groupe : le groupe qui le roule,
  /// s'il n'est pas déjà celui de la vue.
  void _tapFocused(String? slug) {
    final RideGroupDto? focus = focusGroup;
    if (slug == null || focus == null || slug == focus.routeSlug) return;
    final String? id = groupForRoute(ride, slug, current: focus.id);
    for (final RideGroupDto g in ride.groups) {
      if (g.id == id) {
        onGroupTapped?.call(g);
        return;
      }
    }
  }

  /// Vrai dans un test de widget : MapLibre n'y a pas de vue native, et la
  /// carte y est remplacée par [RideGroupsMapProbe], qui garde le `PdlMap`
  /// construit pour qu'on lise ses tracés.
  @visibleForTesting
  static bool debugSkipNativeMap = false;

  Widget _native(PdlMap map) =>
      debugSkipNativeMap ? RideGroupsMapProbe(map: map) : map;

  /// Le trait de la pastille est celui de la carte, comme dans la légende.
  Widget _pill(
    RideRouteLayer layer,
    MapPalette palette, {
    required WindColoring? windColoring,
    required bool colored,
  }) {
    final bool windMode = windColoring != null;
    final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(
      layer.colorIndex,
    );
    return PdlMapPill(
      key: keys.ride.groupsMapPill,
      label: layer.label,
      leading: PdlColorTrack(
        color: windMode ? palette.slopeNeutral : stroke.color,
        dashed: !windMode && stroke.dashed,
        ramp: windMode && colored
            ? windColoringRamp(windColoring, palette)
            : null,
        casing: palette.casing,
        shape: windMode && colored
            ? PdlColorTrackShape.sample
            : PdlColorTrackShape.legend,
      ),
    );
  }

  /// Un tracé par parcours — **pas** un par groupe : les groupes qui le
  /// partagent s'allument ensemble, puisque leur trace est la même.
  List<PdlMapTrack> _tracks(
    List<RideRouteLayer> layers,
    Map<String, RouteDetailDto> geometries,
    String? selectedSlug,
    Set<String> hidden,
    RouteColorBy? colorBy,
    WeatherLegDto? windLeg,
    String? weatherSlug,
    PdlColors c,
    MapPalette palette, {
    required bool neutral,
  }) {
    final List<PdlMapTrack> tracks = <PdlMapTrack>[];
    for (final RideRouteLayer layer in layers) {
      if (hidden.contains(layer.routeSlug)) continue;
      final RouteDetailDto? route = geometries[layer.routeSlug];
      if (route == null) continue;
      final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(
        layer.colorIndex,
      );
      final bool isColored = colorBy != null && layer.routeSlug == weatherSlug;
      tracks.add(
        PdlMapTrack(
          id: layer.routeSlug,
          lines: <List<List<double>>>[
            for (final TrackDto t in route.tracks) t.line.coordinates,
          ],
          color: neutral ? palette.slopeNeutral : stroke.color,
          dashed: !neutral && stroke.dashed && !(isColored && colorBy.usesWind),
          label: layer.label,
          // Seul le parcours du groupe se colore : une sortie à plusieurs
          // groupes garde une couleur par couche.
          segmentColors: !isColored
              ? null
              : _segmentColors(route, colorBy, windLeg, c, palette),
          dashedSegments: isColored && colorBy == RouteColorBy.surface
              ? surfaceSegmentDashes(route.tracks)
              : null,
        ),
      );
    }
    // Le tracé sélectionné est dessiné **en dernier** : MapLibre n'a pas de
    // `zIndex` sur les lignes, c'est l'ordre d'ajout qui décide.
    final int index = tracks.indexWhere(
      (PdlMapTrack t) => t.id == selectedSlug,
    );
    if (index >= 0) tracks.add(tracks.removeAt(index));
    return tracks;
  }

  /// Les couleurs du parcours du groupe dans le mode [colorBy] — déjà résolu :
  /// le vent seulement avec un leg, le revêtement seulement s'il est connu.
  static List<Color> _segmentColors(
    RouteDetailDto route,
    RouteColorBy colorBy,
    WeatherLegDto? windLeg,
    PdlColors c,
    MapPalette palette,
  ) => switch (colorBy) {
    RouteColorBy.wind when windLeg != null => weatherTrackColors(
      route.shown,
      windLeg,
      palette: palette,
      coloring: WindColoring.wind,
    ),
    RouteColorBy.difficulty when windLeg != null => weatherTrackColors(
      route.shown,
      windLeg,
      palette: palette,
      coloring: WindColoring.difficulty,
    ),
    RouteColorBy.surface =>
      surfaceSegmentColors(route.tracks, palette) ??
          gradeSegmentColors(route.tracks, palette: palette),
    _ => gradeSegmentColors(route.tracks, palette: palette),
  };

  /// Le réticule de [cursorDistance] sur le parcours, mémorisé par
  /// (parcours, distance) : il chaîne toutes les distances du tracé.
  PdlMapPoint? _cursor(RouteDetailDto? route) {
    final double? distance = cursorDistance;
    if (route == null || distance == null) return null;
    final _CursorPoint? memo = _cursorMemo[route];
    if (memo != null && memo.distance == distance) return memo.point;
    final LngLat? at = pointsAtDistances(routeLinesOf(route), <double>[
      distance,
    ]).single;
    final PdlMapPoint? point = at == null
        ? null
        : PdlMapPoint(lon: at.lng, lat: at.lat);
    _cursorMemo[route] = _CursorPoint(distance, point);
    return point;
  }

  /// Les bornes de [route], mémorisées : la carte se reconstruit à chaque
  /// mouvement du réticule, et les calculer parcourt tout le tracé.
  List<PdlKmMarker> _kmMarkers(RouteDetailDto? route, UnitSystem units) {
    if (route == null) return const <PdlKmMarker>[];
    final (UnitSystem, List<PdlKmMarker>)? memo = _kmMemo[route];
    if (memo != null && memo.$1 == units) return memo.$2;
    final List<PdlKmMarker> markers = computePdlKmMarkers(
      routeLinesOf(route),
      totalMeters: route.distance,
      unitMeters: units.longDistanceUnitMeters,
    );
    _kmMemo[route] = (units, markers);
    return markers;
  }

  static final Expando<(UnitSystem, List<PdlKmMarker>)> _kmMemo =
      Expando<(UnitSystem, List<PdlKmMarker>)>('rideMapKmMarkers');

  static final Expando<_CursorPoint> _cursorMemo = Expando<_CursorPoint>(
    'rideMapCursor',
  );

  PdlMapPoint? _point(PlaceDetailDto? place) {
    final List<double>? c = place?.geometry?.coordinates;
    if (c == null || c.length < 2) return null;
    return PdlMapPoint(lon: c[0], lat: c[1], label: place!.name);
  }

  PdlMapPoint? _defaultCenter(WidgetRef ref) {
    final MapCenterDto? center = ref.watch(defaultCenterProvider).value;
    if (center == null) return null;
    return PdlMapPoint(lon: center.lon, lat: center.lat);
  }
}

/// Une entrée de la mémoire du réticule d'un parcours.
class _CursorPoint {
  const _CursorPoint(this.distance, this.point);

  final double distance;
  final PdlMapPoint? point;
}

/// La carte d'un test de widget ([RideGroupsMap.debugSkipNativeMap]) : un
/// fond vide qui porte le `PdlMap` que l'écran aurait rendu.
@visibleForTesting
class RideGroupsMapProbe extends StatelessWidget {
  const RideGroupsMapProbe({super.key, required this.map});

  final PdlMap map;

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

/// Vrai quand la carte colore le parcours du groupe **comme un parcours**
/// (ledger `MOB-105`) : la vue d'un groupe ([focusGroup]), ou une sortie solo
/// dont le groupe roule un parcours — la règle du site (`soloRouteSlug` de
/// `RideDetailPage.tsx`). Une sortie à plusieurs groupes garde une couleur par
/// couche.
bool rideMapColorsLikeRoute(RideDto ride, RideGroupDto? focusGroup) =>
    focusGroup != null ||
    (soloGroupOf(ride) != null && rideRouteLayers(ride).length == 1);

/// Le groupe dont la carte montre la météo (son vent sur son parcours) : celui
/// de la vue d'un groupe ([focusGroup]), le groupe unique d'une sortie solo,
/// ou, à plusieurs groupes, **celui où la personne est inscrite** (ledger
/// `MOB-152`). `null` : pas de mode « Météo ».
RideGroupDto? rideMapWeatherGroup(RideDto ride, RideGroupDto? focusGroup) =>
    focusGroup ?? soloGroupOf(ride) ?? ride.joinedGroup;

/// Le groupe qu'un calque d'un parcours (Pente, Revêtement) ouvre depuis la
/// vue « Tous » (ledger `MOB-245`) : celui de la personne s'il a un parcours,
/// sinon le premier de la sortie qui en a un — la règle du site
/// (`layerGroupDto`, `RideDetailPage.tsx`). `null` : aucun groupe n'a de
/// parcours.
RideGroupDto? rideMapLayerGroup(RideDto ride) {
  final String? mine = ride.joinedGroup?.id;
  for (final RideGroupDto g in ride.groups) {
    if (g.id == mine && g.routeSlug != null) return g;
  }
  for (final RideGroupDto g in ride.groups) {
    if (g.routeSlug != null) return g;
  }
  return null;
}

/// Les calques que propose l'interrupteur de la vue « Tous » à côté de son
/// segment « Parcours » (ledger `MOB-245`, plan 2026-12-11 §3) : la pente
/// dès qu'un groupe a un parcours ([rideMapLayerGroup]), le revêtement quand
/// le parcours de ce groupe-là l'a — ces deux-là ouvrent son groupe —, puis
/// Météo et Difficulté de [modes] (`rideMapColorModes`), qui colorent mon
/// parcours sans quitter « Tous » (ledgers `MOB-219`, `MOB-224`).
List<RouteColorBy> rideMapAllViewModes(
  WidgetRef ref, {
  required RideKey rideKey,
  required RideDto ride,
  required List<RouteColorBy> modes,
}) {
  final String? slug = rideMapLayerGroup(ride)?.routeSlug;
  final RouteDetailDto? route = slug == null
      ? null
      : ref
            .watch(
              rideRouteGeometryProvider(
                RouteRef(
                  teamSlug: ride.team.slug,
                  rideSlug: rideKey.rideSlug,
                  routeSlug: slug,
                ),
              ),
            )
            .value;
  return <RouteColorBy>[
    if (slug != null) RouteColorBy.grade,
    if (route != null && hasTrackSurfaces(route.tracks)) RouteColorBy.surface,
    for (final RouteColorBy m in modes)
      if (m.usesWind) m,
  ];
}

/// Vrai quand la carte porte des bornes kilométriques : la vue d'un groupe
/// (sur son seul tracé),
/// ou une sortie dont tous les groupes roulent le même parcours — un seul
/// tracé, quel que soit le nombre de groupes (ledger `MOB-121`). Sur plusieurs
/// tracés, des bornes de parcours différents ne voudraient rien dire.
bool rideMapShowsKmMarkers(RideDto ride, RideGroupDto? focusGroup) =>
    focusGroup != null || rideRouteLayers(ride).length == 1;

/// Les modes que propose la carte d'une sortie (ledger `MOB-105`), pour son
/// interrupteur et pour la carte elle-même, qui doivent dire la même chose.
///
/// Carte colorée comme un parcours ([rideMapColorsLikeRoute]) : la pente
/// toujours ; le revêtement quand le parcours du groupe l'a ; Météo quand
/// [weatherLeg] a une prévision à montrer, puis Difficulté (ledger `WEB-247`),
/// qui l'accompagne. Sortie à plusieurs couches : la
/// pente — c'est-à-dire la couleur des couches —, Météo et Difficulté, quand
/// le parcours du groupe a une prévision et est dessiné (pas décoché dans la
/// légende) ; pas de revêtement, la carte ne le montre pas. De même, pour le parcours du groupe où la personne est
/// inscrite ([rideMapWeatherGroup]) ; inscrite nulle part, la pente seule.
List<RouteColorBy> rideMapColorModes(
  WidgetRef ref, {
  required RideKey rideKey,
  required RideDto ride,
  RideGroupDto? focusGroup,
  WeatherLegDto? weatherLeg,
}) {
  final RideGroupDto? group = rideMapWeatherGroup(ride, focusGroup);
  final String? slug = group?.routeSlug;
  if (slug == null) return const <RouteColorBy>[RouteColorBy.grade];
  final RouteDetailDto? route = ref
      .watch(
        rideRouteGeometryProvider(
          RouteRef(
            teamSlug: ride.team.slug,
            rideSlug: rideKey.rideSlug,
            routeSlug: slug,
          ),
        ),
      )
      .value;
  // La légende n'a de cases que sur une carte à plusieurs tracés,
  // et jamais sur la vue d'un groupe.
  final bool hidden =
      focusGroup == null &&
      rideRouteLayers(ride).length > 1 &&
      ref.watch(hiddenRideRoutesProvider(rideKey)).contains(slug);
  return routeColorModes(
    surfaces:
        rideMapColorsLikeRoute(ride, focusGroup) &&
        route != null &&
        hasTrackSurfaces(route.tracks),
    wind: !hidden && showsWindOnMap(weatherLeg),
  );
}

/// L'interrupteur de la carte d'une sortie, sous elle et dans le tiroir de son
/// plein écran, sur le même état ([rideMapColorModeProvider]) : Pente |
/// Revêtement | Météo | Difficulté quand elle se colore comme un parcours,
/// « Parcours | Météo | Difficulté » quand elle garde une couleur par parcours
/// (ledgers `MOB-224`, `WEB-247`).
///
/// Avec [onOpenLayer] — sous la carte encastrée de la vue « Tous », seulement
/// (ledger `MOB-245`) —, [modes] sont ceux de [rideMapAllViewModes] et un
/// segment « Parcours » distinct les précède : Pente ou Revêtement pose le
/// calque et ouvre la vue de [rideMapLayerGroup], Météo et Difficulté restent
/// sur « Tous ». Le tiroir du plein écran n'en a pas : sa route est figée au
/// moment du push, la vue ne pourrait pas changer dessous.
class RideMapColorSwitch extends ConsumerWidget {
  const RideMapColorSwitch({
    super.key,
    required this.rideKey,
    required this.ride,
    required this.focusGroup,
    required this.modes,
    required this.value,
    this.overMap = false,
    this.onOpenLayer,
  });

  final RideKey rideKey;
  final RideDto ride;
  final RideGroupDto? focusGroup;

  /// Voir [rideMapColorModes] et [resolveRouteColorBy] — ou
  /// [rideMapAllViewModes] avec [onOpenLayer].
  final List<RouteColorBy> modes;
  final RouteColorBy value;
  final bool overMap;

  /// Ouvre la vue d'un groupe dans un calque, depuis « Tous » ; le mode est
  /// déjà écrit dans [rideMapColorModeProvider]. Ignoré sur la vue d'un
  /// groupe.
  final void Function(RideGroupDto group, RouteColorBy mode)? onOpenLayer;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bool layered = !rideMapColorsLikeRoute(ride, focusGroup);
    final void Function(RideGroupDto, RouteColorBy)? open = onOpenLayer;
    if (open != null && focusGroup == null && layered) {
      return RouteColorModeSwitch(
        modes: modes,
        // Pente ou Revêtement ne colorent rien sur « Tous » : « Parcours ».
        value: value.usesWind && modes.contains(value) ? value : null,
        overMap: overMap,
        onRoutes: () => setRideMapLayeredMode(ref, rideKey, RouteColorBy.grade),
        onChanged: (RouteColorBy v) {
          if (v.usesWind) {
            _layeredWind(ref, v);
            return;
          }
          final RideGroupDto? group = rideMapLayerGroup(ride);
          if (group == null) return;
          ref.read(rideMapColorModeProvider(rideKey).notifier).state = v;
          open(group, v);
        },
      );
    }
    return RouteColorModeSwitch(
      modes: modes,
      value: value,
      overMap: overMap,
      layered: layered,
      onChanged: (RouteColorBy v) {
        if (!layered) {
          ref.read(rideMapColorModeProvider(rideKey).notifier).state = v;
          return;
        }
        _layeredWind(ref, v);
      },
    );
  }

  /// Un mode choisi sur une carte à une couleur par parcours : Météo ou
  /// Difficulté colorent mon parcours, et la sélection va à mon groupe.
  void _layeredWind(WidgetRef ref, RouteColorBy v) {
    setRideMapLayeredMode(ref, rideKey, v);
    // Le vent est celui de mon groupe : son profil sous les yeux.
    final RideGroupDto? group = rideMapWeatherGroup(ride, focusGroup);
    if (v.usesWind && group != null) {
      selectRideGroup(ref, rideKey, group.id);
    }
  }
}
