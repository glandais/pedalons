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
import '../../../routes/domain/track_slope_colors.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/route_color_mode_switch.dart';
import '../../../routes/presentation/widgets/route_cursor_controller.dart';
import '../../../routes/presentation/widgets/trace_profile.dart';
import '../../../routes/presentation/widgets/waypoint_selection.dart';
import '../../../routes/presentation/widgets/waypoint_sheet.dart';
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
/// couleur, une case de la feuille des couches. Toutes adossées à une même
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
/// Avec [onlyGroup] — la page d'un groupe —, la carte ne montre que le
/// parcours de ce groupe : ni cases, ni pilule, ni sélection.
///
/// Les géométries sont **dédoublonnées par `routeSlug`** en amont : dix groupes
/// sur trois parcours coûtent trois appels.
///
/// Avec [onlyGroup] — ou sur le détail d'une **sortie solo à un seul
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
/// Une sortie à **plusieurs groupes** garde une couleur par couche — comme
/// ses légendes et sa pilule. Une **sortie solo dont le groupe roule un autre
/// parcours** que la sortie aussi, comme au site : deux couches à leur
/// couleur. Sur ces cartes à plusieurs couches, seul le mode « Météo » reste,
/// et il ne colore qu'**un** parcours ([rideMapWeatherGroup]) : celui du
/// groupe unique, ou, à plusieurs groupes, celui du groupe où la personne est
/// inscrite (ledger `MOB-152`) — inscrite nulle part, pas de mode « Météo »,
/// chaque groupe l'a sur sa carte. Il se choisit sous la carte (la puce d'une
/// sortie solo, l'interrupteur Pente | Revêtement | Météo d'une sortie à
/// plusieurs groupes) et, en plein écran, dans la feuille des couches.
///
/// Le réticule d'un point de la frise météo touché ([cursorDistance], ledger
/// `MOB-93`) se pose sur le parcours du groupe.
class RideGroupsMap extends ConsumerWidget {
  const RideGroupsMap({
    super.key,
    required this.rideKey,
    required this.ride,
    this.onlyGroup,
    this.fullscreen = false,
    this.seedExtent,
    this.weatherLeg,
    this.weatherAttribution,
    this.cursorDistance,
  });

  final RideKey rideKey;
  final RideDto ride;

  /// Le groupe dont la page affiche la carte : seul son parcours est dessiné.
  /// `null` sur la page de la sortie.
  final RideGroupDto? onlyGroup;

  /// L'emprise que l'écran connaissait au moment de pousser le plein écran.
  ///
  /// La page est une seconde instance, et le lot de géométries est
  /// `autoDispose` : le temps qu'elle le recharge, `extent` y vaut `null` et
  /// la carte se rabattrait sur le lieu de départ — un cadrage serré, puis un
  /// saut jusqu'à l'emprise réelle une fraction de seconde plus tard. Cette
  /// graine **est** l'emprise du backend, relevée un instant plus tôt.
  final BoundsDto? seedExtent;

  /// Le leg météo du groupe de [rideMapWeatherGroup] — celui de [onlyGroup],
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
    final String? slug = rideMapWeatherGroup(ride, onlyGroup)?.routeSlug;
    // Encastrée, la carte n'a pas de tiroir, donc pas de réticule à suivre.
    if (!fullscreen || slug == null) return _build(context, ref, null, null);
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
    return _DrawerCursor(
      route: route?.shown,
      builder: (PdlMapController controller, ValueNotifier<double?>? cursor) =>
          _build(context, ref, controller, cursor),
    );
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

    final RideGroupDto? only = onlyGroup;
    final String? onlySlug = only?.routeSlug;
    final List<RideRouteLayer> allLayers = rideRouteLayers(ride);
    // Sur la page d'un groupe, la seule couche de son parcours — qui garde la
    // couleur qu'elle a sur la carte de la sortie.
    final List<RideRouteLayer> layers = only == null
        ? allLayers
        : <RideRouteLayer>[
            for (final RideRouteLayer l in allLayers)
              if (l.routeSlug == onlySlug) l,
          ];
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
          .watch(
            rideRouteGeometryProvider(
              RouteRef(
                teamSlug: ride.team.slug,
                rideSlug: rideKey.rideSlug,
                routeSlug: layer.routeSlug,
              ),
            ),
          )
          .value;
      if (route != null) geometries[layer.routeSlug] = route;
    }

    final bool multi = layers.length > 1;
    final String? selectedSlug = only == null
        ? resolvedRideRouteSlug(ref, rideKey, ride)
        : onlySlug;
    final Set<String> hidden = multi
        ? ref.watch(hiddenRideRoutesProvider(rideKey))
        : const <String>{};

    // Le vent sur le tracé : le parcours d'un groupe (sa page, le détail
    // d'une sortie solo, ou mon groupe à plusieurs groupes), une prévision,
    // et le mode choisi. Sinon le trait habituel, même si le mode reste
    // allumé.
    final RideGroupDto? weatherGroup = rideMapWeatherGroup(ride, only);
    final String? weatherSlug = weatherGroup?.routeSlug;
    // Un parcours masqué dans la feuille des couches ne porte plus le vent :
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
      onlyGroup: onlyGroup,
      weatherLeg: weatherLeg,
    );
    final RouteColorBy colorBy = resolveRouteColorBy(
      ref.watch(rideMapColorModeProvider(rideKey)),
      modes,
    );
    final bool windMode = windLeg != null && colorBy.usesWind;
    // Le parcours du groupe se colore comme un parcours — pente, revêtement,
    // vent —, ou, sur une carte à deux couches, par le vent seulement.
    final bool likeRoute = rideMapColorsLikeRoute(ride, onlyGroup);
    final RouteColorBy? groupColorBy = weatherGroup == null
        ? null
        : likeRoute
        ? colorBy
        : windMode
        ? RouteColorBy.wind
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
    );

    // L'emprise vient du serveur (`RoutesBulkResponse.extent`), pas d'un
    // parcours des sommets : elle arrive **avec** le premier lot, et couvre
    // déjà tous les parcours demandés — y compris ceux dont la géométrie est
    // encore en vol. La page d'un groupe, elle, cadre sur son seul tracé :
    // l'emprise du lot couvrirait les parcours des autres groupes.
    final BoundsDto? extent = only == null
        ? ref.watch(rideRouteGeometriesProvider(rideKey)).extent ?? seedExtent
        : null;
    final PdlMapBox? fitBox = only != null
        ? PdlMapBox.ofTracks(tracks)
        : extent == null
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

    // Le parcours du groupe, celui que la légende et le tiroir décrivent.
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
      pill: multi && selectedLayer != null
          ? _pill(selectedLayer, palette)
          : null,
      fullscreenBuilder: fullscreen
          ? null
          : (BuildContext context) => RideGroupsMap(
              rideKey: rideKey,
              ride: ride,
              onlyGroup: onlyGroup,
              fullscreen: true,
              seedExtent: extent,
              weatherLeg: weatherLeg,
              weatherAttribution: weatherAttribution,
              cursorDistance: cursorDistance,
            ),
      labels: PdlMapHeroLabels(
        enterFullscreen: 'map.fullscreen'.tr(),
        exitFullscreen: 'map.exitFullscreen'.tr(),
        chooseBackground: 'map.background'.tr(),
        backgroundSheetTitle: 'map.background'.tr(),
        hillshade: 'map.hillshade'.tr(),
        tracks: 'map.tracks'.tr(),
      ),
      styles: servedMapStyleOptions(ref),
      hillshadeEnabled: servedHillshadeEnabled(ref),
      hillshadeHint: servedHillshadeHint(context, ref),
      onHillshadeChanged: (bool on) =>
          ref.read(hillshadeEnabledProvider.notifier).set(on),
      // Une carte à une couleur par couche (sortie solo dont le groupe roule
      // un autre parcours, sortie à plusieurs groupes) n'a que « Météo » à
      // basculer : en plein écran, dans la feuille, comme l'ombrage. Une
      // carte colorée comme un parcours a
      // l'interrupteur dans la carte du bas (`bottomLayer`, ledger `MOB-105`).
      switches: <PdlMapHeroSwitch>[
        ...servedLightMapSwitch(ref, brightness),
        if (fullscreen && !likeRoute && windLeg != null)
          weatherMapModeSwitch(
            value: windMode,
            onChanged: (bool on) => setRideMapWindMode(ref, rideKey, on),
          ),
      ],
      selectedStyleId: style.value?.selectedId,
      onStyleSelected: (String id) =>
          ref.read(mapStyleIdProvider.notifier).select(id),
      // Une case par parcours, seulement quand il y en a plusieurs : masquer
      // l'unique tracé d'une carte n'a pas de sens.
      trackToggles: multi
          ? <PdlMapTrackToggle>[
              for (final RideRouteLayer l in layers)
                PdlMapTrackToggle(
                  id: l.routeSlug,
                  label: l.label,
                  color: palette.multiTrackStroke(l.colorIndex).color,
                  dashed: palette.multiTrackStroke(l.colorIndex).dashed,
                  casing: palette.casing,
                  visible: !hidden.contains(l.routeSlug),
                ),
            ]
          : const <PdlMapTrackToggle>[],
      onTrackVisibilityChanged: multi
          ? (String slug, bool visible) {
              final StateController<Set<String>> c = ref.read(
                hiddenRideRoutesProvider(rideKey).notifier,
              );
              c.state = visible
                  ? (<String>{...c.state}..remove(slug))
                  : <String>{...c.state, slug};
            }
          : null,
      // Une carte à une couleur par couche n'explique que le vent, en Météo :
      // ses parcours se nomment dans la feuille des couches (ledger `MOB-224`).
      legend: fullscreen
          ? _legend(colorBy, windLeg, windMode, shown, tone)
          : null,
      // En plein écran, le tiroir « Profil » et le même interrupteur que sous
      // la carte encastrée, sur le même état (ledgers `MOB-105`, `MOB-223`).
      // Posé par la coquille, pas dans les `overlays` de la carte : ceux-ci
      // n'apparaissent qu'une fois la vue native prête.
      bottomLayer: fullscreen && likeRoute
          ? _drawer(
              ref,
              modes: modes,
              colorBy: colorBy,
              windLeg: windLeg,
              routeSlug: weatherSlug,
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
      ),
    );

    // En plein écran la carte prend la page : pas de hauteur imposée.
    return fullscreen ? hero : SizedBox(height: height, child: hero);
  }

  /// La légende du parcours du groupe, au ton du fond ; sur une carte à
  /// plusieurs couches, celle du vent seulement.
  PdlMapLegend? _legend(
    RouteColorBy colorBy,
    WeatherLegDto? windLeg,
    bool windMode,
    ShownRoute? route,
    MapTone tone,
  ) {
    if (route == null) return null;
    if (!rideMapColorsLikeRoute(ride, onlyGroup) && !windMode) return null;
    return traceMapLegend(
      traceLegendOf(
        colorBy,
        route,
        windLeg: windLeg,
        attribution: weatherAttribution,
      ),
      tone,
    );
  }

  Widget? _drawer(
    WidgetRef ref, {
    required List<RouteColorBy> modes,
    required RouteColorBy colorBy,
    required WeatherLegDto? windLeg,
    required String? routeSlug,
    required ValueNotifier<double?>? cursor,
  }) {
    final RouteRef? routeRef = routeSlug == null
        ? null
        : RouteRef(
            teamSlug: ride.team.slug,
            rideSlug: rideKey.rideSlug,
            routeSlug: routeSlug,
          );
    final AsyncValue<ElevationSamples?>? samples = routeRef == null
        ? null
        : ref.watch(rideRouteElevationProvider(routeRef));
    final bool flat =
        samples == null || (samples.hasValue && samples.value == null);
    return traceMapBottomLayer(
      cursor: cursor,
      modeSwitch: modes.length > 1
          ? RouteColorModeSwitch(
              key: keys.routeDetail.fullscreenColorBy,
              modes: modes,
              value: colorBy,
              overMap: true,
              onChanged: (RouteColorBy v) =>
                  ref.read(rideMapColorModeProvider(rideKey).notifier).state =
                      v,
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
  ) {
    // **La carte encastrée ne se manipule pas.** Elle vit au milieu d'une liste
    // qui défile : un pan y dispute le doigt au défilement de la page, et le
    // geste part à moitié dans l'un, à moitié dans l'autre. Le tap reste — il
    // sélectionne un parcours, et n'est pas un geste de caméra. Pour explorer,
    // le bouton plein écran, où plus rien ne se dispute le doigt.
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
        windLeg == null && rideMapShowsKmMarkers(ride, onlyGroup)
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
          markers: weatherMarkers,
          revealTappedMarker: fullscreen,
          onMarkerTapped: weatherMarkers.isEmpty
              ? null
              : fullscreen
              ? (String id) => openWeatherMapMarker(
                  context,
                  id,
                  leg: windLeg!,
                  units: units,
                  timezone: ride.timezone,
                )
              : (String _) => PdlMapHero.openFullscreen(context),
          cursor: cursor,
          styleUrl: styleUrl,
          credit: credit,
          scale: servedMapScale(ref),
          hillshade: servedHillshade(context, ref),
          interactive: fullscreen,
          tracks: tracks,
          start: _point(ride.startPlace),
          end: _point(ride.endPlace),
          initialCenter: _defaultCenter(ref),
          fitBox: fitBox,
          selectedTrackId: selectedSlug,
          // Un tap sur une trace **sélectionne son parcours** — il n'ouvre plus
          // la page d'un groupe. La page d'un groupe n'a qu'un tracé : rien à
          // sélectionner.
          onTrackSelected: onlyGroup != null
              ? null
              : (String? slug) {
                  if (slug != null) selectRideRoute(ref, rideKey, ride, slug);
                },
        ),
      ),
    );
  }

  /// Vrai dans un test de widget : MapLibre n'y a pas de vue native, et la
  /// carte y est remplacée par [RideGroupsMapProbe], qui garde le `PdlMap`
  /// construit pour qu'on lise ses tracés.
  @visibleForTesting
  static bool debugSkipNativeMap = false;

  Widget _native(PdlMap map) =>
      debugSkipNativeMap ? RideGroupsMapProbe(map: map) : map;

  Widget _pill(RideRouteLayer layer, MapPalette palette) {
    final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(
      layer.colorIndex,
    );
    return PdlMapPill(
      key: keys.ride.groupsMapPill,
      label: layer.label,
      leading: PdlColorTrack(
        color: stroke.color,
        dashed: stroke.dashed,
        casing: palette.casing,
        shape: PdlColorTrackShape.legend,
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
    MapPalette palette,
  ) {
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
          color: stroke.color,
          dashed: stroke.dashed && !(isColored && colorBy.usesWind),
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

/// Relie le réticule du profil du tiroir à la carte plein écran, comme
/// `RouteMap` : une distance poussée à la source du marqueur, sans
/// reconstruire l'arbre.
class _DrawerCursor extends StatefulWidget {
  const _DrawerCursor({required this.route, required this.builder});

  final ShownRoute? route;
  final Widget Function(
    PdlMapController controller,
    ValueNotifier<double?>? cursor,
  )
  builder;

  @override
  State<_DrawerCursor> createState() => _DrawerCursorState();
}

class _DrawerCursorState extends State<_DrawerCursor> {
  final PdlMapController _controller = PdlMapController();
  RouteCursorController? _cursor;

  @override
  void initState() {
    super.initState();
    _follow();
  }

  @override
  void didUpdateWidget(_DrawerCursor oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.route, widget.route)) _follow();
  }

  void _follow() {
    final RouteCursorController? old = _cursor;
    final ShownRoute? route = widget.route;
    _cursor = route == null
        ? null
        : (RouteCursorController(lines: route.lines)
            ..distance.addListener(_push));
    // L'ancien est encore écouté par le profil jusqu'à la fin de ce `build`.
    if (old != null) {
      WidgetsBinding.instance.addPostFrameCallback(
        (Duration _) => old.dispose(),
      );
    }
  }

  void _push() {
    final RouteCursorController? cursor = _cursor;
    if (cursor == null) return;
    _controller.setCursor(cursor.positionFor(cursor.distance.value));
  }

  @override
  void dispose() {
    _cursor?.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      widget.builder(_controller, _cursor?.distance);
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
/// (ledger `MOB-105`) : la page d'un groupe ([onlyGroup]), ou une sortie solo
/// dont le groupe roule un parcours — la règle du site (`soloRouteSlug` de
/// `RideDetailPage.tsx`). Une sortie à plusieurs groupes garde une couleur par
/// couche.
bool rideMapColorsLikeRoute(RideDto ride, RideGroupDto? onlyGroup) =>
    onlyGroup != null ||
    (soloGroupOf(ride) != null && rideRouteLayers(ride).length == 1);

/// Le groupe dont la carte montre la météo (son vent sur son parcours) : celui
/// de la page d'un groupe ([onlyGroup]), le groupe unique d'une sortie solo,
/// ou, à plusieurs groupes, **celui où la personne est inscrite** (ledger
/// `MOB-152`). `null` : pas de mode « Météo ».
RideGroupDto? rideMapWeatherGroup(RideDto ride, RideGroupDto? onlyGroup) =>
    onlyGroup ?? soloGroupOf(ride) ?? ride.joinedGroup;

/// Vrai quand la carte porte des bornes kilométriques : la page d'un groupe,
/// ou une sortie dont tous les groupes roulent le même parcours — un seul
/// tracé, quel que soit le nombre de groupes (ledger `MOB-121`). Sur plusieurs
/// tracés, des bornes de parcours différents ne voudraient rien dire.
bool rideMapShowsKmMarkers(RideDto ride, RideGroupDto? onlyGroup) =>
    onlyGroup != null || rideRouteLayers(ride).length == 1;

/// Les modes que propose la carte d'une sortie (ledger `MOB-105`), pour son
/// interrupteur et pour la carte elle-même, qui doivent dire la même chose.
///
/// Carte colorée comme un parcours ([rideMapColorsLikeRoute]) : la pente
/// toujours ; le revêtement quand le parcours du groupe l'a ; Météo quand
/// [weatherLeg] a une prévision à montrer, puis Difficulté (ledger `WEB-247`),
/// qui l'accompagne. Sortie à plusieurs groupes : la
/// pente — c'est-à-dire la couleur des couches — et Météo, quand le parcours
/// du groupe a une prévision et est dessiné (pas décoché dans la feuille des
/// couches) ; pas de revêtement ni de Difficulté, la carte ne les montre pas. De même, pour le parcours du groupe où la personne est
/// inscrite ([rideMapWeatherGroup]) ; inscrite nulle part, la pente seule.
List<RouteColorBy> rideMapColorModes(
  WidgetRef ref, {
  required RideKey rideKey,
  required RideDto ride,
  RideGroupDto? onlyGroup,
  WeatherLegDto? weatherLeg,
}) {
  final RideGroupDto? group = rideMapWeatherGroup(ride, onlyGroup);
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
  // La feuille des couches n'a de cases que sur une carte à plusieurs tracés,
  // et jamais sur la page d'un groupe.
  final bool hidden =
      onlyGroup == null &&
      rideRouteLayers(ride).length > 1 &&
      ref.watch(hiddenRideRoutesProvider(rideKey)).contains(slug);
  return routeColorModes(
    layered: !rideMapColorsLikeRoute(ride, onlyGroup),
    surfaces:
        rideMapColorsLikeRoute(ride, onlyGroup) &&
        route != null &&
        hasTrackSurfaces(route.tracks),
    wind: !hidden && showsWindOnMap(weatherLeg),
  );
}
