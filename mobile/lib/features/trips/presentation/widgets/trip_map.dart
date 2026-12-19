import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/config/config_provider.dart';
import '../../../../core/config/map_style_options.dart';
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
import '../../../routes/domain/route_color_mode.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/route_wind.dart';
import '../../../routes/domain/trace_legend.dart';
import '../../../routes/domain/track_key.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/drawer_cursor.dart';
import '../../../routes/presentation/widgets/route_climb_overlay.dart';
import '../../../routes/presentation/widgets/route_color_mode_switch.dart';
import '../../../routes/presentation/widgets/route_cursor_controller.dart';
import '../../../routes/presentation/widgets/route_map.dart'
    show RouteMapEndpoints;
import '../../../routes/presentation/widgets/trace_legend.dart';
import '../../../routes/presentation/widgets/trace_profile.dart';
import '../../../routes/presentation/widgets/waypoint_selection.dart';
import '../../../routes/presentation/widgets/waypoint_sheet.dart';
import '../../../routes/providers/route_elevation_provider.dart';
import '../../domain/trip_layer_stage.dart';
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
/// encastrée, et le même en bas du plein écran, sur « Étapes » par défaut.
/// Sous la carte encastrée de « Tous », avec [onOpenLayer], Pente et
/// Revêtement s'y ajoutent (ledger `MOB-261`, `WEB-329` au site) : ils
/// ouvrent l'étape du calque ([tripLayerStage]) dans ce mode, et ne se
/// montrent jamais choisis — Revêtement seulement quand la géométrie de
/// cette étape, chargée, a un revêtement connu. Pas en plein écran, figé au
/// push : la vue changerait dessous. Le choix est [tripMapColorModeProvider], partagé avec le détail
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
///
/// **Avec [focusStage]** — l'étape choisie sur la page du voyage (ledger
/// `MOB-261`, plan `2026-12-18-voyage-etapes-app.md` §3) —, la carte montre
/// l'étape comme la page d'un parcours : son tracé au calque choisi
/// ([tripStageColorModes], Pente par défaut ; Revêtement avec ses tirets,
/// Météo et Difficulté sur son seul leg), ses bornes hors Météo et Difficulté,
/// ses points ([tripWaypointSelectionProvider]), ses montées, ses pastilles de
/// vent à l'heure de sa zone, et le réticule de [cursor], partagé avec le
/// profil. Les autres étapes sont absentes, sauf cochées dans la légende
/// ([shownTripStagesProvider]), alors en bleu neutre. Pas de pilule : la barre
/// de la page nomme l'étape. La carte se cadre sur le tracé de l'étape (sa
/// géométrie, `TripTracksState.geometryOf`, y compris au-delà du plafond) ;
/// sous elle, `RouteColorModeSwitch` (`keys.trip.stageMapColorBy`). Une
/// étape **sans parcours** laisse toutes les étapes visibles en bleu neutre,
/// cadrées sur l'emprise du voyage, sans interrupteur ni profil.
class TripMap extends ConsumerWidget {
  const TripMap({
    super.key,
    required this.tripKey,
    required this.trip,
    required this.selectedStageId,
    required this.onSelect,
    this.focusStage,
    this.onStageTapped,
    this.onOpenLayer,
    this.cursor,
    this.now,
    this.fullscreen = false,
  });

  final TripKey tripKey;
  final TripDto trip;
  final String? selectedStageId;
  final ValueChanged<String> onSelect;

  /// L'étape que la page montre (sa vue, ledger `MOB-261`) ; `null` sur
  /// « Tous ».
  final TripStageDto? focusStage;

  /// Sur la vue d'une étape ([focusStage]), le toucher d'un autre tracé : son
  /// étape. Pas en plein écran, figé au push : la vue changerait dessous.
  final ValueChanged<TripStageDto>? onStageTapped;

  /// Sur « Tous », un calque d'un parcours (Pente, Revêtement) choisi sous la
  /// carte encastrée : l'étape du calque ([tripLayerStage]) et ce mode, déjà
  /// écrit dans [tripMapColorModeProvider] — la page ouvre la vue de
  /// l'étape. Sans lui, l'interrupteur n'offre ni Pente ni Revêtement.
  final void Function(TripStageDto stage, RouteColorBy mode)? onOpenLayer;

  /// Le réticule de l'étape montrée, partagé avec son profil, ses montées et
  /// la frise météo de la page ; ignoré sur « Tous ». En plein écran sans lui,
  /// la carte tient le sien.
  final RouteCursorController? cursor;

  /// Un instant, pour les tests : il choisit l'étape du jour d'un voyage en
  /// cours ([tripLayerStage]) ; maintenant sinon.
  final DateTime? now;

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
    final TripStageDto? focus = focusStage;
    // Encastrée, la même enveloppe sur « Tous » et sur une étape : changer de
    // vue ne recrée pas la vue native. Elle tient le contrôleur qui pousse le
    // réticule de l'étape à la carte, sans reconstruire l'arbre.
    if (!fullscreen || focus != null) {
      final RouteDetailDto? route = _focusRoute(ref);
      return _StageCursor(
        cursor: route == null ? null : cursor,
        // En plein écran sans réticule reçu, celui de la carte.
        ownLines: fullscreen && route != null ? routeLinesOf(route) : null,
        builder: (
          PdlMapController controller,
          RouteCursorController? stageCursor,
        ) => _build(context, ref, controller, null, stageCursor),
      );
    }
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
          _build(context, ref, controller, cursor, null),
    );
  }

  /// La géométrie de l'étape montrée, du lot ou chargée à la demande ; `null`
  /// sur « Tous », pour une étape sans parcours ou tant qu'elle n'est pas là.
  RouteDetailDto? _focusRoute(WidgetRef ref) {
    final String? slug = focusStage?.route?.slug;
    if (slug == null) return null;
    return ref.watch(
      tripTracksProvider(tripKey)
          .select((TripTracksState s) => s.geometryOf(slug)),
    );
  }

  Widget _build(
    BuildContext context,
    WidgetRef ref,
    PdlMapController? controller,
    ValueNotifier<double?>? cursor,
    RouteCursorController? stageCursor,
  ) {
    if (focusStage case final TripStageDto focus) {
      return _buildFocus(context, ref, focus, controller, stageCursor);
    }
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
    // L'étape qu'ouvrent Pente et Revêtement, sous la carte encastrée
    // seulement ; Revêtement quand sa géométrie — du lot, ou chargée à la
    // demande par la page — a un revêtement connu.
    final TripStageDto? layer = fullscreen || onOpenLayer == null
        ? null
        : tripLayerStage(trip, now: now);
    final RouteDetailDto? layerRoute = layer == null
        ? null
        : tracks.geometryOf(layer.route!.slug);
    final bool layerSurface =
        layerRoute != null && hasTrackSurfaces(layerRoute.tracks);

    final Widget? hero = resolved == null
        ? null
        : _hero(
            context,
            ref,
            resolved,
            mapHeight: mapHeight,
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
                            wind: true,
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
            mapBuilder: (BuildContext context) => _withSelection(
              ref,
              (WaypointSelection? _) => _native(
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
                  start: _point(visible.firstOrNull?.startPlace),
                  end: _point(visible.lastOrNull?.endPlace),
                  initialCenter: _defaultCenter(ref),
                  // L'emprise servie, jamais une boîte recalculée sur les sommets
                  // déjà chargés : elle arrive avec le premier lot et couvre les
                  // étapes encore en vol, là où la seconde recadrait la carte à
                  // chaque étape qui atterrissait.
                  fitBox:
                      _fitBox(tracks.extent) ?? PdlMapBox.ofTracks(mapTracks),
                  selectedTrackId: selectedStageId,
                  onTrackSelected: (String? id) {
                    if (id != null) onSelect(id);
                  },
                ),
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
        if (windLegs.isNotEmpty || layer != null)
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
              wind: windLegs.isNotEmpty,
              layer: layer,
              surface: layerSurface,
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
                              'shown':
                                  '${tracedStageCount(trip, tracks.requested)}',
                              'total': '${tracedStageCount(trip)}',
                            },
                          )
                        : 'trips.missingTracks'.plural(tracks.failed.length),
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

  /// L'interrupteur Étapes | Pente | Revêtement | Météo | Difficulté
  /// (ledgers `WEB-247`, `MOB-261`), sous la carte encastrée ou dans la
  /// carte du bas du plein écran ([overMap]). Chaque segment s'il a un sens :
  /// Pente avec une étape du calque ([layer]), Revêtement si elle a un
  /// revêtement connu ([surface]), Météo et Difficulté avec une prévision
  /// ([wind]). « Étapes » éteint Météo ou Difficulté sans toucher un
  /// Revêtement choisi sur une étape ([setTripMapColorBy]) ; Pente et
  /// Revêtement écrivent leur mode puis ouvrent l'étape ([onOpenLayer]).
  Widget _colorBySwitch(
    WidgetRef ref, {
    required WindColoring? coloring,
    required Key key,
    required bool wind,
    TripStageDto? layer,
    bool surface = false,
    bool overMap = false,
  }) {
    MapColorModeOption<TripMapColorBy> option(
      TripMapColorBy value,
      String label,
    ) => MapColorModeOption<TripMapColorBy>(
      key: keys.trip.mapColorByMode(value.name),
      value: value,
      label: label,
    );
    return MapColorModeSwitch<TripMapColorBy>(
      key: key,
      options: <MapColorModeOption<TripMapColorBy>>[
        option(TripMapColorBy.stages, 'trips.stages'.tr()),
        if (layer != null)
          option(TripMapColorBy.grade, 'routes.surfaceDetail.grade'.tr()),
        if (layer != null && surface)
          option(TripMapColorBy.surface, 'routes.surfaceDetail.surface'.tr()),
        if (wind) ...<MapColorModeOption<TripMapColorBy>>[
          option(TripMapColorBy.wind, 'rides.weather.mapMode'.tr()),
          option(
            TripMapColorBy.difficulty,
            'rides.weather.difficultyMode'.tr(),
          ),
        ],
      ],
      value: tripMapColorByOf(coloring),
      onChanged: (TripMapColorBy v) {
        setTripMapColorBy(ref, tripKey, v);
        if (layer == null) return;
        switch (v) {
          case TripMapColorBy.grade:
            onOpenLayer?.call(layer, RouteColorBy.grade);
          case TripMapColorBy.surface:
            onOpenLayer?.call(layer, RouteColorBy.surface);
          case TripMapColorBy.stages ||
              TripMapColorBy.wind ||
              TripMapColorBy.difficulty:
            break;
        }
      },
      semanticLabel: 'trips.mapColorBy'.tr(),
      overMap: overMap,
    );
  }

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

  /// La coquille de la carte, **la même sur « Tous » et sur une étape** :
  /// seuls la légende, le tiroir, la pilule et la carte changent d'une vue à
  /// l'autre, si bien que le `PdlMap` dessous reste le même élément.
  PdlMapHero _hero(
    BuildContext context,
    WidgetRef ref,
    ResolvedMapStyle resolved, {
    required double mapHeight,
    required PdlMapLegend? legend,
    required Widget? bottomLayer,
    required Widget? pill,
    required WidgetBuilder mapBuilder,
  }) {
    final Brightness brightness = Theme.of(context).brightness;
    return PdlMapHero(
      tone: resolved.tone,
      height: fullscreen ? null : mapHeight,
      isFullscreen: fullscreen,
      // Encastrée, une vignette : « Agrandir » seul, les couches se
      // règlent en plein écran (ledger `docs/LEDGER_*.md MOB-129`).
      vignette: !fullscreen,
      // Le plein écran est figé au push : la vue d'alors, son réticule.
      fullscreenBuilder: fullscreen
          ? null
          : (BuildContext context) => TripMap(
              tripKey: tripKey,
              trip: trip,
              selectedStageId: selectedStageId,
              onSelect: onSelect,
              focusStage: focusStage,
              onOpenLayer: onOpenLayer,
              cursor: cursor,
              now: now,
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
      legend: legend,
      bottomLayer: bottomLayer,
      pill: pill,
      mapBuilder: mapBuilder,
    );
  }

  /// Écoute le point choisi ([tripWaypointSelectionProvider]) : seule la carte
  /// se reconstruit quand il change. Sur « Tous » aussi, qui n'a pas de points,
  /// pour que la carte garde la même place dans l'arbre d'une vue à l'autre.
  Widget _withSelection(
    WidgetRef ref,
    Widget Function(WaypointSelection? picked) builder,
  ) => ValueListenableBuilder<WaypointSelection?>(
    valueListenable: ref.watch(tripWaypointSelectionProvider(tripKey)),
    builder: (BuildContext context, WaypointSelection? picked, _) =>
        builder(picked),
  );

  // ── La vue d'une étape (ledger `MOB-261`) ───────────────────────────────

  /// La carte de [focus], choisie sur la page du voyage : son tracé au calque,
  /// ou, sans parcours, toutes les étapes en bleu neutre. [stageCursor] est le
  /// réticule de l'étape (celui de [cursor], ou celui que la carte tient en
  /// plein écran).
  Widget _buildFocus(
    BuildContext context,
    WidgetRef ref,
    TripStageDto focus,
    PdlMapController? controller,
    RouteCursorController? stageCursor,
  ) {
    if (!shows(trip)) return const SizedBox.shrink();
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final Brightness brightness = Theme.of(context).brightness;
    final ResolvedMapStyle? resolved = ref
        .watch(mapStyleProvider(brightness))
        .value;
    final TripTracksState tracks = ref.watch(tripTracksProvider(tripKey));
    final List<TripStageDto> stages = trip.orderedStages;
    final double mapHeight = PdlMetrics.detailMapHeight(
      MediaQuery.sizeOf(context).height,
    );
    final MapTone tone = resolved?.tone ?? MapTone.light;
    final MapPalette palette = MapPalette.of(tone);
    final UnitSystem units = ref.watch(unitSystemProvider);

    final String? slug = focus.route?.slug;
    final RouteDetailDto? route = slug == null ? null : tracks.geometryOf(slug);
    final TripRouteKey? trackKey = slug == null
        ? null
        : TripRouteKey(
            teamSlug: tripKey.teamSlug,
            tripSlug: tripKey.tripSlug,
            routeSlug: slug,
          );

    // Le calque de l'étape, partagé avec « Tous » et son profil (ledger
    // `MOB-105`) : un mode qu'elle n'offre pas se lit comme la pente.
    final TripWeatherDto? weather = watchTripMapWeather(ref, tripKey, trip);
    final Map<String, WeatherLegDto> windLegs = tripMapWindLegs(trip, weather);
    final List<RouteColorBy> modes = tripStageColorModes(
      focus,
      route,
      windLegs,
    );
    final RouteColorBy colorBy = resolveRouteColorBy(
      ref.watch(tripMapColorModeProvider(tripKey)),
      modes,
    );
    final WeatherLegDto? leg = windLegs[focus.id];
    final WeatherLegDto? windLeg = colorBy.usesWind ? leg : null;

    // Les autres étapes cochées dans la légende ; sans parcours, toutes.
    final Set<String> shown = slug == null
        ? const <String>{}
        : ref.watch(shownTripStagesProvider(tripKey));
    final List<PdlMapTrack> others = <PdlMapTrack>[
      for (final TripStageDto s in stages)
        if (s.id != focus.id && (slug == null || shown.contains(s.id)))
          if (tracks.geometries[s.route?.slug] case final RouteDetailDto r)
            PdlMapTrack(
              id: s.id,
              lines: routeLinesOf(r),
              color: palette.slopeNeutral,
              label: s.name,
            ),
    ];

    // Ses montées, sous son tracé (ledger `MOB-266`), sur la clé de sa
    // géométrie : la même que celle de son profil et de sa liste.
    final RouteClimbOverlay climbs = route == null || trackKey == null
        ? RouteClimbOverlay.none
        : watchRouteClimbOverlay(
            context,
            ref,
            route: route.shown,
            trackKey: trackKey,
            palette: palette,
          );
    final PdlMapTrack? own = route == null
        ? null
        : PdlMapTrack(
            id: focus.id,
            lines: routeLinesOf(route),
            color: palette.slopeNeutral,
            label: focus.name,
            segmentColors: routeLayerSegmentColors(
              route,
              colorBy,
              windLeg: windLeg,
              palette: palette,
            ),
            dashedSegments: colorBy == RouteColorBy.surface
                ? surfaceSegmentDashes(route.tracks)
                : null,
          );
    // L'étape est dessinée **en dernier** : MapLibre n'a pas de `zIndex`.
    final List<PdlMapTrack> mapTracks = <PdlMapTrack>[
      ...others,
      ...climbs.tracks,
      ?own,
    ];

    final List<PdlMapMarker> weatherMarkers = route != null && windLeg != null
        ? weatherMarkersOnRoute(
            route.shown,
            windLeg,
            units: units,
            timezone: focus.timezone,
            idPrefix: _markerPrefix(focus),
          )
        : const <PdlMapMarker>[];
    // Ses bornes, hors Météo et Difficulté où les pastilles prennent la place.
    final List<PdlKmMarker> kmMarkers = route == null || windLeg != null
        ? const <PdlKmMarker>[]
        : _routeKmMarkers(route, units);
    final List<WaypointDto> waypoints =
        route?.waypoints ?? const <WaypointDto>[];
    final WaypointSelectionController selection = ref.watch(
      tripWaypointSelectionProvider(tripKey),
    );

    // Cadrée sur son tracé ; sans lui (pas de parcours, ou pas encore là),
    // sur l'emprise du voyage (§7, point 3).
    final PdlMapBox? fitBox = own != null
        ? _ownBox(route!, own)
        : _fitBox(tracks.extent) ?? PdlMapBox.ofTracks(mapTracks);

    final bool failed =
        slug != null &&
        (tracks.failed.contains(slug) || tracks.onDemandFailed.contains(slug));

    final Widget? hero = resolved == null
        ? null
        : _hero(
            context,
            ref,
            resolved,
            mapHeight: mapHeight,
            legend: fullscreen && trackKey != null
                ? traceMapLegend(
                    route == null
                        ? null
                        : traceLegendOf(
                            colorBy,
                            route.shown,
                            windLeg: leg,
                            attribution: weather?.attribution,
                          ),
                    tone,
                    traces: _otherTraces(stages, focus, tracks, shown, palette),
                    onTraceToggle: (String id) {
                      final StateController<Set<String>> s = ref.read(
                        shownTripStagesProvider(tripKey).notifier,
                      );
                      s.state = TraceOption.toggled(s.state, id);
                    },
                    // L'étape reste dessinée : une seule autre se coche aussi.
                    minTraces: 1,
                    layers: <TraceLayerOption>[
                      ?climbs.legendOption(ref, trackKey),
                    ],
                  )
                : null,
            bottomLayer: fullscreen && route != null && trackKey != null
                ? _focusDrawer(
                    ref,
                    route,
                    trackKey,
                    modes: modes,
                    colorBy: colorBy,
                    windLeg: leg,
                    cursor: stageCursor,
                    selection: selection,
                  )
                : null,
            pill: null,
            mapBuilder: (BuildContext context) => _withSelection(
              ref,
              (WaypointSelection? picked) => _native(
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
                  onMarkerTapped:
                      weatherMarkers.isEmpty && climbs.markers.isEmpty
                      ? null
                      : (String id) => _tapFocusMarker(
                          context,
                          ref,
                          id,
                          focus,
                          route,
                          trackKey,
                          windLegs,
                          units,
                          controller,
                        ),
                  onHighlightTapped:
                      !fullscreen || climbs.tracks.isEmpty || route == null
                      ? null
                      : (String id) {
                          final int? n = RouteClimbOverlay.trackNumber(id);
                          if (n == null) return;
                          openRouteClimbOnMap(
                            context,
                            ref,
                            route: route.shown,
                            trackKey: trackKey,
                            number: n,
                            fitController: controller,
                          );
                        },
                  // Plein écran : un toucher sur le tracé y pose le réticule.
                  onMapTapped: fullscreen && stageCursor != null
                      ? (double lon, double lat) => stageCursor.moveTo(
                          stageCursor.distanceNear(lon, lat),
                        )
                      : null,
                  hillshade: servedHillshade(context, ref),
                  styleUrl: resolved.url,
                  credit: servedMapCredit(resolved),
                  scale: servedMapScale(ref),
                  interactive: fullscreen,
                  onUnclaimedTap: fullscreen
                      ? null
                      : () => PdlMapHero.openFullscreen(context),
                  tracks: mapTracks,
                  start: route == null
                      ? _point(stages.firstOrNull?.startPlace)
                      : _point(focus.startPlace) ?? route.shown.firstPoint,
                  end: route == null
                      ? _point(stages.lastOrNull?.endPlace)
                      : _point(focus.endPlace) ?? route.shown.lastPoint,
                  initialCenter: _defaultCenter(ref),
                  fitBox: fitBox,
                  selectedTrackId: own == null ? null : focus.id,
                  onTrackSelected: fullscreen || onStageTapped == null
                      ? null
                      : (String? id) => _tapFocusTrack(context, id, focus),
                ),
              ),
            ),
          );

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
        // L'interrupteur de la carte, de son plein écran et du profil
        // (ledger `MOB-105`) ; une étape sans parcours n'en a pas.
        if (slug != null && modes.length > 1)
          Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.chipGap,
              PdlSpacing.section,
              0,
            ),
            child: RouteColorModeSwitch(
              key: keys.trip.stageMapColorBy,
              modes: modes,
              value: colorBy,
              onChanged: (RouteColorBy v) =>
                  ref.read(tripMapColorModeProvider(tripKey).notifier).state =
                      v,
            ),
          ),
        if (failed)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: Row(
              children: <Widget>[
                Icon(PdlIcons.info, size: 15, color: c.textDimmed),
                const SizedBox(width: 6),
                Expanded(
                  child: Text('trips.missingTracks'.plural(1), style: t.xs),
                ),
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

  /// La boîte du tracé de l'étape, mémorisée par géométrie : la calculer
  /// parcourt tous ses sommets, et la carte se reconstruit à chaque mode.
  PdlMapBox? _ownBox(RouteDetailDto route, PdlMapTrack track) =>
      (_boxMemo[route] ??= (PdlMapBox.ofTracks(<PdlMapTrack>[track]),)).$1;

  static final Expando<(PdlMapBox?,)> _boxMemo = Expando<(PdlMapBox?,)>(
    'tripMapStageBox',
  );

  /// Les autres étapes tracées, à cocher dans la légende de la vue d'une
  /// étape : en bleu neutre, comme la carte les dessine.
  List<TraceOption> _otherTraces(
    List<TripStageDto> stages,
    TripStageDto focus,
    TripTracksState state,
    Set<String> shown,
    MapPalette palette,
  ) => <TraceOption>[
    for (final TripStageDto s in stages)
      if (s.id != focus.id)
        if (state.geometries[s.route?.slug] case final RouteDetailDto route)
          TraceOption(
            id: s.id,
            label: s.name,
            distance: route.distance,
            color: palette.slopeNeutral,
            visible: shown.contains(s.id),
          ),
  ];

  /// Le tiroir du plein écran de l'étape : l'interrupteur de ses calques et
  /// son profil, sur son réticule — sauf sans altitude exploitable.
  Widget? _focusDrawer(
    WidgetRef ref,
    RouteDetailDto route,
    TripRouteKey trackKey, {
    required List<RouteColorBy> modes,
    required RouteColorBy colorBy,
    required WeatherLegDto? windLeg,
    required RouteCursorController? cursor,
    required WaypointSelectionController selection,
  }) {
    final AsyncValue<ElevationSamples?> samples = ref.watch(
      routeElevationSamplesProvider(trackKey),
    );
    final bool flat = samples.hasValue && samples.value == null;
    return traceMapBottomLayer(
      cursor: cursor?.distance,
      modeSwitch: modes.length > 1
          ? RouteColorModeSwitch(
              key: keys.routeDetail.fullscreenColorBy,
              modes: modes,
              value: colorBy,
              overMap: true,
              onChanged: (RouteColorBy v) =>
                  ref.read(tripMapColorModeProvider(tripKey).notifier).state =
                      v,
            )
          : null,
      profile: flat
          ? null
          : (BuildContext context) => RouteProfile(
              trackKey: trackKey,
              route: route.shown,
              mode: colorBy,
              cursor: cursor,
              selection: selection,
              windLeg: windLeg,
              height: drawerProfileHeight(context),
              profileKey: keys.routeDetail.drawerProfile,
            ),
    );
  }

  /// Une pastille touchée sur la carte d'une étape : encastrée, le plein
  /// écran (ledger `MOB-227`) ; en plein écran, la feuille du vent ou le
  /// détail de la montée (ledger `MOB-266`).
  void _tapFocusMarker(
    BuildContext context,
    WidgetRef ref,
    String id,
    TripStageDto focus,
    RouteDetailDto? route,
    TripRouteKey? trackKey,
    Map<String, WeatherLegDto> windLegs,
    UnitSystem units,
    PdlMapController? controller,
  ) {
    if (!fullscreen) {
      PdlMapHero.openFullscreen(context);
      return;
    }
    final int? climb = RouteClimbOverlay.markerNumber(id);
    if (climb != null) {
      if (route == null) return;
      openRouteClimbOnMap(
        context,
        ref,
        route: route.shown,
        trackKey: trackKey,
        number: climb,
        fitController: controller,
      );
      return;
    }
    _openMarker(context, id, <TripStageDto>[focus], windLegs, units);
  }

  /// Le toucher d'un tracé sur la vue d'une étape : une autre étape s'ouvre ;
  /// un liseré de montée ouvre le plein écran, sans rien sélectionner (ledger
  /// `MOB-266`).
  void _tapFocusTrack(BuildContext context, String? id, TripStageDto focus) {
    if (id == null || id == focus.id) return;
    if (RouteClimbOverlay.trackNumber(id) != null) {
      PdlMapHero.openFullscreen(context);
      return;
    }
    for (final TripStageDto s in trip.stages) {
      if (s.id == id) {
        onStageTapped?.call(s);
        return;
      }
    }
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

/// L'enveloppe de la carte encastrée — et du plein écran d'une étape — qui
/// tient son `PdlMapController` et y pousse le réticule de l'étape montrée,
/// comme `RouteMap` : la distance de [cursor] devient une position de la
/// source du marqueur, **sans `setState`** ni reconstruction de l'arbre.
///
/// Toujours présente sur la carte encastrée, sur « Tous » comme sur une étape :
/// une enveloppe qui n'apparaîtrait qu'avec une étape recréerait la vue native
/// à chaque changement de vue. Sans [cursor] ni [ownLines], elle ne pousse
/// rien (et efface le réticule de la vue d'avant).
class _StageCursor extends StatefulWidget {
  const _StageCursor({
    required this.cursor,
    required this.ownLines,
    required this.builder,
  });

  /// Le réticule de l'étape, reçu de la page ; `null` sur « Tous ».
  final RouteCursorController? cursor;

  /// Sans [cursor] : les lignes sur lesquelles bâtir le sien (le plein écran
  /// d'une carte ouverte sans page) ; `null` : aucun.
  final List<List<List<double>>>? ownLines;

  final Widget Function(
    PdlMapController controller,
    RouteCursorController? cursor,
  )
  builder;

  @override
  State<_StageCursor> createState() => _StageCursorState();
}

class _StageCursorState extends State<_StageCursor> {
  final PdlMapController _controller = PdlMapController();

  RouteCursorController? _own;
  int? _ownSignature;

  /// Le réticule écouté, celui de la page ou le sien.
  RouteCursorController? _listened;

  @override
  void initState() {
    super.initState();
    _follow();
  }

  @override
  void didUpdateWidget(_StageCursor oldWidget) {
    super.didUpdateWidget(oldWidget);
    _follow();
  }

  /// Écoute le réticule en vigueur, et lui seul ; le sien se refait quand les
  /// lignes changent de tracé.
  void _follow() {
    final List<List<List<double>>>? lines = widget.cursor == null
        ? widget.ownLines
        : null;
    final int? signature = lines == null ? null : routeLinesSignature(lines);
    RouteCursorController? stale;
    if (signature != _ownSignature) {
      stale = _own;
      _own = lines == null ? null : RouteCursorController(lines: lines);
      _ownSignature = signature;
    }
    final RouteCursorController? next = widget.cursor ?? _own;
    if (!identical(next, _listened)) {
      _listened?.distance.removeListener(_push);
      _listened = next;
      next?.distance.addListener(_push);
      _push();
    }
    stale?.dispose();
  }

  void _push() {
    final RouteCursorController? cursor = _listened;
    _controller.setCursor(cursor?.positionFor(cursor.distance.value));
  }

  @override
  void dispose() {
    _listened?.distance.removeListener(_push);
    _own?.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.builder(_controller, _listened);
}
