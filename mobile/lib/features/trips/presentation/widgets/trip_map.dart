import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/config/config_provider.dart';
import '../../../../core/config/map_style_options.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/units/unit_system.dart';
import '../../../../keys.dart';
import '../../../rides/presentation/widgets/ride_weather_map_markers.dart';
import '../../../rides/presentation/widgets/weather_map_layer.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/route_wind.dart';
import '../../../routes/domain/trace_legend.dart';
import '../../../routes/presentation/widgets/drawer_cursor.dart';
import '../../../routes/presentation/widgets/route_color_mode_switch.dart';
import '../../../routes/presentation/widgets/trace_legend.dart';
import '../../../routes/presentation/widgets/trace_profile.dart';
import '../../domain/trip_weather_map.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_elevation_provider.dart';
import '../../providers/trip_stage_selection_provider.dart';
import '../../providers/trip_tracks_provider.dart';
import 'trip_profile.dart';

/// La carte multi-étapes, et la moitié cartographique de la sélection croisée.
///
/// Dans la section « Parcours » du voyage (ledger `MOB-134`, lot 9, KIT §8) :
/// pleine largeur, à `PdlMetrics.detailMapHeight` comme les autres écrans de
/// détail, l'interrupteur Étapes | Météo dessous, et **pas de légende des
/// étapes** — chaque carte d'étape porte la couleur de son tracé. Le titre de
/// section est posé par l'écran ([shows] lui dit s'il y a une carte).
///
/// **Une couche par étape**, toutes adossées à la même source : `queryLayers`
/// rend le `layerId` sans les propriétés de l'entité touchée, si bien que seul
/// le nom de la couche porte l'identité d'un tracé (§1.0.3-7). Sélectionner ne
/// reconstruit donc pas la carte — `PdlMap` repeint deux couches.
///
/// La carte se **remplit progressivement** : le hero porte la vignette statique
/// pendant ce temps, et les étapes apparaissent dans l'ordre du voyage.
///
/// **Le mode « Météo »** (ledger `MOB-94`) colore chaque étape par **son
/// propre vent**, à son jour, et pose en plein écran les pastilles de toutes
/// les étapes, chacune à l'heure de sa zone. Proposé dès qu'une étape a une
/// prévision ([tripMapWindLegs]) : un interrupteur Étapes | Météo | Difficulté
/// (la pente et le vent ensemble, ledger `WEB-247`) ([MapColorModeSwitch], le dessin de `RouteColorModeSwitch`) sous la carte
/// encastrée, et le même en bas du plein écran, sur « Étapes » par défaut. Le choix est [tripMapColorModeProvider], partagé avec le détail
/// d'une étape (ledger `MOB-105`) : la carte d'ensemble ne lit que « Météo »,
/// « Difficulté » ou ni l'un ni l'autre ([watchTripMapWindColoring]), et
/// revenir ici sur « Étapes » laisse un Revêtement choisi sur une étape
/// ([setTripMapColorBy]). En Météo comme en Difficulté, une étape
/// sans prévision — déjà partie, trop lointaine — passe au bleu neutre
/// (`MapPalette.slopeNeutral`), comme un tronçon sans vent connu : ni sa couleur
/// d'étape, qui se lirait comme un vent, ni le gris du travers.
///
/// **En plein écran** (ledger `MOB-224`), la légende nomme les étapes, une case
/// chacune ([hiddenTripStagesProvider]), puis additionne en Météo les parts de
/// celles qui ont une prévision ; le tiroir « Profil » déroule tout le voyage
/// ([TripProfile]), comme la page.
class TripMap extends ConsumerWidget {
  const TripMap({
    super.key,
    required this.tripKey,
    required this.trip,
    required this.selectedStageId,
    required this.onSelect,
    this.fullscreen = false,
  });

  final TripKey tripKey;
  final TripDto trip;
  final String? selectedStageId;
  final ValueChanged<String> onSelect;

  /// Vrai dans la page plein écran, que ce widget construit lui-même : la
  /// carte y prend la page, sans titre ni légende. Le plein écran reconstruit
  /// `TripMap` plutôt que de recopier son hero — voir
  /// `PdlMapHero.fullscreenBuilder`.
  final bool fullscreen;

  /// Le voyage a-t-il une carte ? Pas sans aucune étape tracée.
  static bool shows(TripDto trip) =>
      trip.stages.any((TripStageDto s) => s.route != null);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Encastrée, la carte n'a pas de tiroir, donc pas de réticule à suivre.
    if (!fullscreen) return _build(context, ref, null, null);
    final TripElevation? profile = ref
        .watch(tripElevationProvider(tripKey))
        .value;
    return DrawerCursor(
      traces: <DrawerTrace>[
        if (profile != null)
          for (final TripElevationStage s in profile.stages)
            (start: s.start, route: s.route),
      ],
      builder: (PdlMapController controller, ValueNotifier<double?>? cursor) =>
          _build(context, ref, controller, cursor),
    );
  }

  Widget _build(
    BuildContext context,
    WidgetRef ref,
    PdlMapController? controller,
    ValueNotifier<double?>? cursor,
  ) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final Brightness brightness = Theme.of(context).brightness;
    final AsyncValue<ResolvedMapStyle?> style = ref.watch(
      mapStyleProvider(brightness),
    );
    final TripTracksState tracks = ref.watch(tripTracksProvider(tripKey));
    final List<TripStageDto> stages = trip.orderedStages;
    final Map<String, int> paletteIndexes = trip.stagePaletteIndexes;
    // Les étapes décochées dans la légende : ni tracé, ni bornes, ni pastilles.
    final Set<String> hidden = ref.watch(hiddenTripStagesProvider(tripKey));
    final List<TripStageDto> visible = <TripStageDto>[
      for (final TripStageDto s in stages)
        if (!hidden.contains(s.id)) s,
    ];

    // Un voyage sans tracé ne rend pas une carte vide : il ne rend pas de
    // carte. Le bloc entier disparaît (§4.1).
    if (!shows(trip)) return const SizedBox.shrink();
    final double mapHeight = PdlMetrics.detailMapHeight(
      MediaQuery.sizeOf(context).height,
    );

    final ResolvedMapStyle? resolved = style.value;
    // Le ton du fond rendu, pas celui du thème : il choisit la palette des
    // tracés, de la pastille et de la légende (BRAND-12).
    final MapTone tone = resolved?.tone ?? MapTone.light;
    final MapPalette palette = MapPalette.of(tone);
    // Le vent, étape par étape : une prévision, et le mode choisi.
    final Map<String, WeatherLegDto> windLegs = tripMapWindLegs(
      trip,
      watchTripMapWeather(ref, tripKey, trip),
    );
    // Météo ou Difficulté (ledger `WEB-247`) : ce que le vent colore.
    final WindColoring? coloring = windLegs.isEmpty
        ? null
        : watchTripMapWindColoring(ref, tripKey);
    final bool windMode = coloring != null;
    final List<PdlMapTrack> mapTracks = _tracks(
      visible,
      tracks,
      paletteIndexes,
      windMode ? windLegs : const <String, WeatherLegDto>{},
      palette,
      coloring: coloring,
    );
    final TripStageDto? selected = _selectedStage(visible);
    final int? selectedIndex = paletteIndexes[selected?.id];
    final UnitSystem units = ref.watch(unitSystemProvider);
    final List<PdlMapMarker> weatherMarkers = fullscreen && windMode
        ? _weatherMarkers(visible, tracks, windLegs, units)
        : const <PdlMapMarker>[];
    // Les bornes de chaque étape, comptées depuis son départ (ledger
    // `MOB-122`). Pas en Météo ni en Difficulté, où les pastilles prennent la
    // place.
    final List<PdlKmMarker> kmMarkers = windMode
        ? const <PdlKmMarker>[]
        : _kmMarkers(visible, tracks, units);

    final WindLegend? wind = windMode
        ? watchTripWindLegend(
            ref,
            tripKey,
            trip,
            hidden: hidden,
            coloring: coloring,
          )
        : null;
    final AsyncValue<TripElevation?> profile = ref.watch(
      tripElevationProvider(tripKey),
    );

    final Widget? hero = resolved == null
        ? null
        : PdlMapHero(
            tone: tone,
            height: fullscreen ? null : mapHeight,
            isFullscreen: fullscreen,
            // Encastrée, une vignette : « Agrandir » seul, les couches se
            // règlent en plein écran (ledger `docs/LEDGER_*.md MOB-129`).
            vignette: !fullscreen,
            fullscreenBuilder: fullscreen
                ? null
                : (BuildContext context) => TripMap(
                    tripKey: tripKey,
                    trip: trip,
                    selectedStageId: selectedStageId,
                    onSelect: onSelect,
                    fullscreen: true,
                  ),
            labels: PdlMapHeroLabels(
              enterFullscreen: 'map.enlarge'.tr(),
              exitFullscreen: 'map.exitFullscreen'.tr(),
              chooseBackground: 'map.chooseBackground'.tr(),
              backgroundSheetTitle: 'map.background'.tr(),
              hillshade: 'map.hillshade'.tr(),
            ),
            styles: servedMapStyleOptions(ref),
            switches: servedLightMapSwitch(ref, brightness),
            hillshadeEnabled: servedHillshadeEnabled(ref),
            hillshadeHint: servedHillshadeHint(context, ref),
            onHillshadeChanged: (bool on) =>
                ref.read(hillshadeEnabledProvider.notifier).set(on),
            selectedStyleId: resolved.selectedId,
            onStyleSelected: (String id) =>
                ref.read(mapStyleIdProvider.notifier).select(id),
            // Les étapes à cocher puis, en Météo, la légende du vent, derrière
            // le bouton (ledgers `MOB-223`, `MOB-224`).
            legend: fullscreen
                ? traceMapLegend(
                    wind,
                    tone,
                    traces: _traces(
                      stages,
                      tracks,
                      paletteIndexes,
                      hidden,
                      windLegs,
                      palette,
                      coloring: coloring,
                    ),
                    onTraceToggle: (String id) {
                      final StateController<Set<String>> c = ref.read(
                        hiddenTripStagesProvider(tripKey).notifier,
                      );
                      c.state = TraceOption.toggled(c.state, id);
                    },
                  )
                : null,
            // Le tiroir « Profil », et le même interrupteur que sous la carte
            // encastrée, sur le même état (ledger `MOB-105`).
            bottomLayer: fullscreen
                ? traceMapBottomLayer(
                    cursor: cursor,
                    modeSwitch: windLegs.isEmpty
                        ? null
                        : _colorBySwitch(
                            ref,
                            coloring: coloring,
                            key: keys.trip.fullscreenMapColorBy,
                            overMap: true,
                          ),
                    profile: profile.hasValue && profile.value == null
                        ? null
                        : (BuildContext context) => TripProfile(
                            tripKey: tripKey,
                            trip: trip,
                            cursor: cursor,
                            height: drawerProfileHeight(context),
                            profileKey: keys.routeDetail.drawerProfile,
                          ),
                  )
                : null,
            pill: selected == null
                ? null
                : PdlMapPill(
                    label: _pillLabel(selected),
                    // Sans parcours, pas de tracé sur la carte, donc pas de
                    // trait, quel que soit le mode (ledger `MOB-267`).
                    leading: selectedIndex == null
                        ? null
                        : PdlColorTrack(
                            color: windMode
                                ? palette.slopeNeutral
                                : palette.multiTrackStroke(selectedIndex).color,
                            dashed:
                                !windMode &&
                                palette.multiTrackStroke(selectedIndex).dashed,
                            ramp: windMode && windLegs.containsKey(selected.id)
                                ? windColoringRamp(coloring, palette)
                                : null,
                            casing: palette.casing,
                            shape: windMode && windLegs.containsKey(selected.id)
                                ? PdlColorTrackShape.sample
                                : PdlColorTrackShape.legend,
                          ),
                  ),
            mapBuilder: (BuildContext context) => _native(
              PdlMap(
                tone: tone,
                controller: controller,
                kmMarkers: kmMarkers,
                markers: weatherMarkers,
                revealTappedMarker: fullscreen,
                onMarkerTapped: weatherMarkers.isEmpty
                    ? null
                    : (String id) =>
                          _openMarker(context, id, stages, windLegs, units),
                hillshade: servedHillshade(context, ref),
                styleUrl: resolved.url,
                credit: servedMapCredit(resolved),
                scale: servedMapScale(ref),
                // Encastrée dans la page qui défile : ni déplacement ni zoom hors
                // plein écran. Le tap choisit une autre étape et, partout ailleurs,
                // ouvre le plein écran (ledger `docs/LEDGER_*.md MOB-227`).
                interactive: fullscreen,
                onUnclaimedTap: fullscreen
                    ? null
                    : () => PdlMapHero.openFullscreen(context),
                tracks: mapTracks,
                start: _point(stages.first.startPlace),
                end: _point(stages.last.endPlace),
                initialCenter: _defaultCenter(ref),
                // L'emprise servie, jamais une boîte recalculée sur les sommets
                // déjà chargés : elle arrive avec le premier lot et couvre les
                // étapes encore en vol, là où la seconde recadrait la carte à
                // chaque étape qui atterrissait.
                fitBox: _fitBox(tracks.extent) ?? PdlMapBox.ofTracks(mapTracks),
                selectedTrackId: selectedStageId,
                onTrackSelected: (String? id) {
                  if (id != null) onSelect(id);
                },
              ),
            ),
          );

    // La page plein écran n'est que la carte : ni avertissement de
    // troncature, ni interrupteur sous la carte — la page qui l'a poussée les
    // porte déjà.
    if (fullscreen) return hero ?? const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        SizedBox(
          height: mapHeight,
          child:
              hero ??
              PdlSkeleton(height: mapHeight, borderRadius: PdlRadii.mdAll),
        ),
        if (windLegs.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.chipGap,
              PdlSpacing.section,
              0,
            ),
            child: _colorBySwitch(
              ref,
              coloring: coloring,
              key: keys.trip.mapColorBy,
            ),
          ),
        // La page n'a pas d'autre endroit où dire ce que l'échelle du vent
        // additionne, ni d'où viennent ses couleurs.
        if (wind != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.chipGap,
              PdlSpacing.section,
              0,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                if (wind.scopeNote case final String note)
                  Text(note, style: t.xs.copyWith(color: c.textDimmed)),
                if (wind.attribution case final WeatherAttributionDto credit)
                  WeatherCreditLink(attribution: credit),
              ],
            ),
          ),
        if (tracks.truncated || tracks.failed.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: Row(
              children: <Widget>[
                Icon(PdlIcons.info, size: 15, color: c.textDimmed),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    tracks.truncated
                        ? 'trips.partialTrack'.tr(
                            namedArgs: <String, String>{
                              'shown': '${tracks.requested}',
                              'total': '${tracks.total}',
                            },
                          )
                        : 'trips.missingTracks'.tr(
                            namedArgs: <String, String>{
                              'count': '${tracks.failed.length}',
                            },
                          ),
                    style: t.xs,
                  ),
                ),
                if (tracks.failed.isNotEmpty)
                  PdlButton(
                    label: 'common.retry'.tr(),
                    variant: PdlButtonVariant.text,
                    size: PdlButtonSize.sm,
                    onPressed: ref
                        .read(tripTracksProvider(tripKey).notifier)
                        .retryFailed,
                  ),
              ],
            ),
          ),
      ],
    );
  }

  /// L'interrupteur Étapes | Météo | Difficulté (ledger `WEB-247`), sous la
  /// carte encastrée ou dans la carte du bas du plein écran ([overMap]).
  /// « Étapes » éteint Météo ou Difficulté sans toucher un Revêtement choisi
  /// sur une étape ([setTripMapColorBy]).
  Widget _colorBySwitch(
    WidgetRef ref, {
    required WindColoring? coloring,
    required Key key,
    bool overMap = false,
  }) => MapColorModeSwitch<TripMapColorBy>(
    key: key,
    options: <MapColorModeOption<TripMapColorBy>>[
      MapColorModeOption<TripMapColorBy>(
        key: keys.trip.mapColorByMode(TripMapColorBy.stages.name),
        value: TripMapColorBy.stages,
        label: 'trips.stages'.tr(),
      ),
      MapColorModeOption<TripMapColorBy>(
        key: keys.trip.mapColorByMode(TripMapColorBy.wind.name),
        value: TripMapColorBy.wind,
        label: 'rides.weather.mapMode'.tr(),
      ),
      MapColorModeOption<TripMapColorBy>(
        key: keys.trip.mapColorByMode(TripMapColorBy.difficulty.name),
        value: TripMapColorBy.difficulty,
        label: 'rides.weather.difficultyMode'.tr(),
      ),
    ],
    value: tripMapColorByOf(coloring),
    onChanged: (TripMapColorBy v) => setTripMapColorBy(ref, tripKey, v),
    semanticLabel: 'trips.mapColorBy'.tr(),
    overMap: overMap,
  );

  /// Un tracé par **étape**, pas par parcours : deux étapes qui partagent un
  /// parcours doivent chacune être sélectionnables, et chacune porte sa couleur
  /// ([paletteIndexes], `TripDto.stagePaletteIndexes`).
  ///
  /// En Météo ou en Difficulté ([coloring]), une étape de [windLegs] est
  /// colorée par son propre vent, ou par sa pente et son vent ensemble ; les
  /// autres prennent le bleu neutre, comme au site : leur couleur d'étape
  /// pourrait se lire comme un vent (ledgers `MOB-105`, `WEB-247`).
  List<PdlMapTrack> _tracks(
    List<TripStageDto> stages,
    TripTracksState state,
    Map<String, int> paletteIndexes,
    Map<String, WeatherLegDto> windLegs,
    MapPalette palette, {
    required WindColoring? coloring,
  }) {
    final bool windMode = coloring != null;
    final List<PdlMapTrack> tracks = <PdlMapTrack>[];
    for (final TripStageDto stage in stages) {
      final String? slug = stage.route?.slug;
      final RouteDetailDto? route = slug == null
          ? null
          : state.geometries[slug];
      final int? index = paletteIndexes[stage.id];
      if (route == null || index == null) continue;
      final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(
        index,
      );
      final WeatherLegDto? leg = windLegs[stage.id];
      tracks.add(
        PdlMapTrack(
          id: stage.id,
          lines: routeLinesOf(route),
          color: windMode ? palette.slopeNeutral : stroke.color,
          // En Météo ou en Difficulté, une étape sans prévision garde le bleu neutre
          // plein : seul le tracé coloré par couleur d'étape reboucle.
          dashed: !windMode && stroke.dashed,
          label: stage.name,
          segmentColors: leg == null || coloring == null
              ? null
              : weatherTrackColors(
                  route.shown,
                  leg,
                  palette: palette,
                  coloring: coloring,
                ),
        ),
      );
    }
    // L'étape sélectionnée est dessinée **en dernier** : MapLibre n'a pas de
    // `zIndex` sur les lignes, c'est l'ordre d'ajout qui décide.
    final int last = tracks.indexWhere(
      (PdlMapTrack t) => t.id == selectedStageId,
    );
    if (last >= 0) tracks.add(tracks.removeAt(last));
    return tracks;
  }

  /// Les bornes de toutes les étapes dessinées. `PdlMap` masque celles qui
  /// se toucheraient, y compris d'une étape à l'autre.
  List<PdlKmMarker> _kmMarkers(
    List<TripStageDto> stages,
    TripTracksState state,
    UnitSystem units,
  ) => <PdlKmMarker>[
    for (final TripStageDto stage in stages)
      if (state.geometries[stage.route?.slug] case final RouteDetailDto route)
        ..._routeKmMarkers(route, units),
  ];

  List<PdlKmMarker> _routeKmMarkers(RouteDetailDto route, UnitSystem units) {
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

  /// Calculer des bornes parcourt tout le tracé : mémorisées par parcours,
  /// pour ne pas recommencer à chaque changement d'étape sélectionnée.
  static final Expando<(UnitSystem, List<PdlKmMarker>)> _kmMemo =
      Expando<(UnitSystem, List<PdlKmMarker>)>('tripMapKmMarkers');

  /// Le préfixe des marqueurs météo d'une étape : les pastilles de toutes
  /// les étapes partagent la carte, leurs ids doivent rester distincts.
  static String _markerPrefix(TripStageDto stage) => 'stage.${stage.id}/';

  /// Les pastilles de **toutes** les étapes colorées, chacune sur son
  /// parcours et à l'heure de **sa** zone (`TripStageDto.timezone`).
  List<PdlMapMarker> _weatherMarkers(
    List<TripStageDto> stages,
    TripTracksState state,
    Map<String, WeatherLegDto> windLegs,
    UnitSystem units,
  ) => <PdlMapMarker>[
    for (final TripStageDto stage in stages)
      if (windLegs[stage.id] case final WeatherLegDto leg)
        if (state.geometries[stage.route?.slug] case final RouteDetailDto route)
          ...weatherMarkersOnRoute(
            route.shown,
            leg,
            units: units,
            timezone: stage.timezone,
            idPrefix: _markerPrefix(stage),
          ),
  ];

  /// Ouvre le détail d'une pastille : celle de l'étape dont l'id porte le
  /// préfixe, dans la zone de cette étape.
  void _openMarker(
    BuildContext context,
    String id,
    List<TripStageDto> stages,
    Map<String, WeatherLegDto> windLegs,
    UnitSystem units,
  ) {
    for (final TripStageDto stage in stages) {
      final String prefix = _markerPrefix(stage);
      final WeatherLegDto? leg = windLegs[stage.id];
      if (leg == null || !id.startsWith(prefix)) continue;
      openWeatherMapMarker(
        context,
        id,
        leg: leg,
        units: units,
        timezone: stage.timezone,
        idPrefix: prefix,
      );
      return;
    }
  }

  /// Les étapes tracées, à cocher dans la légende ; l'échantillon est le trait
  /// de la carte : en Météo ou en Difficulté ([coloring]), la rampe du mode ou
  /// le bleu neutre.
  List<TraceOption> _traces(
    List<TripStageDto> stages,
    TripTracksState state,
    Map<String, int> paletteIndexes,
    Set<String> hidden,
    Map<String, WeatherLegDto> windLegs,
    MapPalette palette, {
    required WindColoring? coloring,
  }) => <TraceOption>[
    for (final TripStageDto stage in stages)
      if ((state.geometries[stage.route?.slug], paletteIndexes[stage.id]) case (
        final RouteDetailDto route,
        final int index,
      ))
        TraceOption(
          id: stage.id,
          label: stage.name,
          distance: route.distance,
          color: coloring != null
              ? palette.slopeNeutral
              : palette.multiTrackStroke(index).color,
          dashed: coloring == null && palette.multiTrackStroke(index).dashed,
          ramp: coloring != null && windLegs.containsKey(stage.id)
              ? windColoringRamp(coloring, palette)
              : null,
          visible: !hidden.contains(stage.id),
        ),
  ];

  /// Vrai dans un test de widget : MapLibre n'y a pas de vue native, et la
  /// carte y est remplacée par [TripMapProbe], qui garde le `PdlMap`
  /// construit pour qu'on lise ses tracés et ses marqueurs.
  @visibleForTesting
  static bool debugSkipNativeMap = false;

  Widget _native(PdlMap map) =>
      debugSkipNativeMap ? TripMapProbe(map: map) : map;

  /// « J1 · Clermont-Ferrand → Issoire ».
  String _pillLabel(TripStageDto stage) {
    final String? from = stage.startPlace?.name;
    final String? to = stage.endPlace?.name;
    if (from == null || to == null) return stage.name;
    return '${stage.name} · $from → $to';
  }

  TripStageDto? _selectedStage(List<TripStageDto> stages) {
    for (final TripStageDto s in stages) {
      if (s.id == selectedStageId) return s;
    }
    return null;
  }

  PdlMapPoint? _point(PlaceDetailDto? place) {
    final List<double>? c = place?.geometry?.coordinates;
    if (c == null || c.length < 2) return null;
    return PdlMapPoint(lon: c[0], lat: c[1], label: place!.name);
  }

  /// L'emprise servie, convertie pour la carte. `null` tant que le premier lot
  /// n'est pas revenu — le repli sur les tracés tient alors le cadrage.
  PdlMapBox? _fitBox(BoundsDto? extent) => extent == null
      ? null
      : PdlMapBox(
          minLon: extent.minLon,
          minLat: extent.minLat,
          maxLon: extent.maxLon,
          maxLat: extent.maxLat,
        );

  PdlMapPoint? _defaultCenter(WidgetRef ref) {
    final MapCenterDto? center = ref.watch(defaultCenterProvider).value;
    if (center == null) return null;
    return PdlMapPoint(lon: center.lon, lat: center.lat);
  }
}

/// La carte d'un test de widget ([TripMap.debugSkipNativeMap]) : un fond
/// vide qui porte le `PdlMap` que l'écran aurait rendu.
@visibleForTesting
class TripMapProbe extends StatelessWidget {
  const TripMapProbe({super.key, required this.map});

  final PdlMap map;

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}
