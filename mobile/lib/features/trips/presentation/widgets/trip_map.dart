import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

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
import '../../../routes/domain/trace_legend.dart';
import '../../../routes/presentation/widgets/route_color_mode_switch.dart';
import '../../../routes/presentation/widgets/trace_legend.dart';
import '../../../routes/presentation/widgets/trace_profile.dart';
import '../../domain/trip_weather_map.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_tracks_provider.dart';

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
/// prévision ([tripMapWindLegs]) : un interrupteur Étapes | Météo
/// ([MapColorModeSwitch], le dessin de `RouteColorModeSwitch`) sous la carte
/// encastrée, et le même en bas du plein écran, sur « Étapes » par défaut. Le choix est [tripMapColorModeProvider], partagé avec le détail
/// d'une étape (ledger `MOB-105`) : la carte d'ensemble ne lit que « Météo »
/// ou non ([watchTripMapWindMode]), et l'éteindre ici laisse un Revêtement
/// choisi sur une étape ([setTripMapWindMode]). En mode « Météo », une étape
/// sans prévision — déjà partie, trop lointaine — passe au bleu neutre
/// (`MapPalette.slopeNeutral`), comme un tronçon sans vent connu : ni sa couleur
/// d'étape, qui se lirait comme un vent, ni le gris du travers ; la légende
/// additionne les parts des étapes colorées et dit lesquelles.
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
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final Brightness brightness = Theme.of(context).brightness;
    final AsyncValue<ResolvedMapStyle?> style = ref.watch(
      mapStyleProvider(brightness),
    );
    final TripTracksState tracks = ref.watch(tripTracksProvider(tripKey));
    final List<TripStageDto> stages = trip.orderedStages;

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
    final bool windMode =
        windLegs.isNotEmpty && watchTripMapWindMode(ref, tripKey);
    final List<PdlMapTrack> mapTracks = _tracks(
      stages,
      tracks,
      windMode ? windLegs : const <String, WeatherLegDto>{},
      palette,
      windMode: windMode,
    );
    final TripStageDto? selected = _selectedStage(stages);
    final UnitSystem units = ref.watch(unitSystemProvider);
    final List<PdlMapMarker> weatherMarkers = fullscreen && windMode
        ? _weatherMarkers(stages, tracks, windLegs, units)
        : const <PdlMapMarker>[];
    // Les bornes de chaque étape, comptées depuis son départ (ledger
    // `MOB-122`). Pas en mode « Météo », où les pastilles prennent la place.
    final List<PdlKmMarker> kmMarkers = windMode
        ? const <PdlKmMarker>[]
        : _kmMarkers(stages, tracks, units);

    // Pas de légende tant qu'aucune étape colorée n'est dessinée (géométries
    // encore en vol, ou en échec) : elle n'aurait aucune part à montrer.
    final WindLegend? legend = windMode
        ? _legend(stages, tracks, windLegs, ref)
        : null;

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
              enterFullscreen: 'map.fullscreen'.tr(),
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
            // En plein écran, le même interrupteur que sous la carte
            // encastrée, sur le même état (ledger `MOB-105`), et la légende
            // derrière son bouton (ledger `MOB-223`) : le hero la mesure et pose l'échelle et le
            // crédit au-dessus (ledger `docs/LEDGER_*.md MOB-129`).
            legend: fullscreen && legend != null
                ? traceMapLegend(legend, tone)
                : null,
            bottomLayer: traceMapBottomLayer(
              modeSwitch: fullscreen && windLegs.isNotEmpty
                  ? _colorBySwitch(
                      ref,
                      windMode: windMode,
                      key: keys.trip.fullscreenMapColorBy,
                      overMap: true,
                    )
                  : null,
            ),
            pill: selected == null
                ? null
                : PdlMapPill(
                    label: _pillLabel(selected),
                    leading: PdlColorTrack(
                      color: palette
                          .multiTrackStroke(selected.paletteIndex)
                          .color,
                      dashed: palette
                          .multiTrackStroke(selected.paletteIndex)
                          .dashed,
                      casing: palette.casing,
                      shape: PdlColorTrackShape.legend,
                    ),
                  ),
            mapBuilder: (BuildContext context) => _native(
              PdlMap(
                tone: tone,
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
                // plein écran. Le tap, qui choisit l'étape, reste actif.
                interactive: fullscreen,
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
              windMode: windMode,
              key: keys.trip.mapColorBy,
            ),
          ),
        // Le vent n'a pas de profil où poser son échelle : la légende sous la
        // carte, au ton du fond, jusqu'au graphe du voyage (ledger `MOB-224`).
        if (legend != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.chipGap,
              PdlSpacing.section,
              0,
            ),
            child: TraceLegend(content: legend, tone: tone),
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

  /// L'interrupteur Étapes | Météo, sous la carte encastrée ou dans la carte
  /// du bas du plein écran ([overMap]). « Étapes » éteint la Météo sans toucher un
  /// Revêtement choisi sur une étape ([setTripMapWindMode]).
  Widget _colorBySwitch(
    WidgetRef ref, {
    required bool windMode,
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
    ],
    value: windMode ? TripMapColorBy.wind : TripMapColorBy.stages,
    onChanged: (TripMapColorBy v) =>
        setTripMapWindMode(ref, tripKey, v == TripMapColorBy.wind),
    semanticLabel: 'trips.mapColorBy'.tr(),
    overMap: overMap,
  );

  /// Un tracé par **étape**, pas par parcours : deux étapes qui partagent un
  /// parcours doivent chacune être sélectionnables, et chacune porte la couleur
  /// de son rang.
  ///
  /// En mode « Météo », une étape de [windLegs] est colorée par son propre
  /// vent ; les autres prennent le bleu neutre, comme au site : leur couleur
  /// d'étape pourrait se lire comme un vent (ledger `MOB-105`).
  List<PdlMapTrack> _tracks(
    List<TripStageDto> stages,
    TripTracksState state,
    Map<String, WeatherLegDto> windLegs,
    MapPalette palette, {
    required bool windMode,
  }) {
    final List<PdlMapTrack> tracks = <PdlMapTrack>[];
    for (final TripStageDto stage in stages) {
      final String? slug = stage.route?.slug;
      final RouteDetailDto? route = slug == null
          ? null
          : state.geometries[slug];
      if (route == null) continue;
      final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(
        stage.paletteIndex,
      );
      final WeatherLegDto? leg = windLegs[stage.id];
      tracks.add(
        PdlMapTrack(
          id: stage.id,
          lines: routeLinesOf(route),
          color: windMode ? palette.slopeNeutral : stroke.color,
          // En mode « Météo », une étape sans prévision garde le bleu neutre
          // plein : seul le tracé coloré par couleur d'étape reboucle.
          dashed: !windMode && stroke.dashed,
          label: stage.name,
          segmentColors: leg == null
              ? null
              : weatherTrackColors(route.shown, leg, palette: palette),
        ),
      );
    }
    // L'étape sélectionnée est dessinée **en dernier** : MapLibre n'a pas de
    // `zIndex` sur les lignes, c'est l'ordre d'ajout qui décide.
    final int index = tracks.indexWhere(
      (PdlMapTrack t) => t.id == selectedStageId,
    );
    if (index >= 0) tracks.add(tracks.removeAt(index));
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

  /// La légende des étapes colorées : leurs parts **additionnées**, et ce
  /// qu'elles recouvrent — toutes les étapes tracées, ou seulement celles
  /// qui ont une prévision (une étape partie ou trop lointaine n'en a pas).
  /// `null` quand aucune étape colorée n'est encore dessinée.
  WindLegend? _legend(
    List<TripStageDto> stages,
    TripTracksState state,
    Map<String, WeatherLegDto> windLegs,
    WidgetRef ref,
  ) {
    final List<TripStageDto> drawn = <TripStageDto>[
      for (final TripStageDto s in stages)
        if (state.geometries.containsKey(s.route?.slug)) s,
    ];
    final List<TripStageDto> colored = <TripStageDto>[
      for (final TripStageDto s in drawn)
        if (windLegs.containsKey(s.id)) s,
    ];
    if (colored.isEmpty) return null;
    final String? scope = colored.length == drawn.length
        ? (colored.length > 1
              ? 'trips.weather.mapSharesAll'.tr(
                  namedArgs: <String, String>{'count': '${colored.length}'},
                )
              : null)
        : colored.length == 1
        ? 'trips.weather.mapSharesOne'.tr(
            namedArgs: <String, String>{'stage': colored.single.name},
          )
        : 'trips.weather.mapSharesSome'.tr(
            namedArgs: <String, String>{
              'count': '${colored.length}',
              'total': '${drawn.length}',
            },
          );
    return WindLegend.combined(
      <WeatherLegDto>[for (final TripStageDto s in colored) windLegs[s.id]!],
      scopeNote: scope,
      unknownWind:
          colored.length < drawn.length ||
          colored.any(
            (TripStageDto s) => hasUnknownWind(
              state.geometries[s.route!.slug]!.shown,
              windLegs[s.id]!,
            ),
          ),
      attribution: watchTripMapWeather(ref, tripKey, trip)?.attribution,
    );
  }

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
