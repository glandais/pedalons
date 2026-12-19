import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/rendering.dart' show RenderSliver;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;

import '../../../places/presentation/widgets/place_notes_button.dart';
import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
// `Visibility` est à la fois un widget Flutter et un enum du contrat.
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/directions.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/share_link.dart';
import '../../../../core/widgets/day_box.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../core/widgets/detail_stat_tiles.dart';
import '../../../../core/widgets/markdown_content.dart';
import '../../../../core/widgets/media_attachments.dart';
import '../../../../core/widgets/stable_section_sliver.dart';
import '../../../../core/widgets/team_banner.dart';
import '../../../../core/widgets/zone_mention_line.dart';
import '../../../../keys.dart';
import '../../../auth/domain/auth_state.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../calendar/presentation/widgets/calendar_subscription_card.dart';
import '../../../comments/data/comment_repository.dart';
import '../../../comments/presentation/widgets/comment_thread.dart';
import '../../../feedback/presentation/report_problem_button.dart';
import '../../../moderation/presentation/moderation_menu.dart';
import '../../../participants/presentation/widgets/participants_sheet.dart';
import '../../../tags/presentation/content_tags.dart';
import '../../../routes/presentation/gps_export_runner.dart';
import '../../../routes/presentation/widgets/gps_button.dart';
import '../../../routes/presentation/widgets/route_section.dart';
import '../../../routes/providers/route_detail_provider.dart';
import '../../../teams/domain/publication_timing.dart';
import '../../domain/trip_weather_map.dart';
import '../widgets/trip_climbs_overview.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_participation_controller.dart';
import '../../providers/trip_stage_selection_provider.dart';
import '../../providers/trip_weather_provider.dart';
import '../widgets/stage_card.dart';
import '../widgets/trip_manage_menu.dart';
import '../widgets/trip_map.dart';
import '../widgets/trip_route_section.dart';
import '../widgets/stage_panel.dart';
import '../widgets/trip_stage_bar.dart';
import '../widgets/trip_stages_weather.dart';
import '../widgets/trip_thread_links.dart';
import '../../domain/trip_layer_stage.dart';
import '../../domain/trip_stage_route.dart';
import '../../providers/trip_route_geometry_provider.dart';
import '../../providers/trip_tracks_provider.dart';
import '../../../rides/domain/ride_weather_map.dart';
import '../../../rides/presentation/widgets/weather_map_layer.dart';
import '../../../routes/domain/route_climbs.dart';
import '../../../routes/domain/track_surfaces.dart' show RouteColorBy;
import '../../../routes/domain/shown_route.dart';
import '../../../routes/presentation/widgets/climb_detail_sheet.dart';
import '../../../routes/presentation/widgets/route_cursor_controller.dart';
import '../../../../core/utils/scroll_reveal.dart';

/// L'écran du voyage, **le même pour une ou plusieurs étapes** (ledger
/// `MOB-134`, lot 9, KIT §8, maquettes `voyage-etapes-mobile-cible`,
/// `voyage-une-etape-mobile-cible`) — une page qui défile.
///
/// À plusieurs étapes, une barre épinglée « Tous » + une pastille par étape
/// ([TripStageBar], ledger `MOB-261`, comme `WEB-329` au site) choisit la vue
/// **sur place**, sans navigation ni rechargement de la carte — l'étape n'a
/// plus de page à elle :
///
/// * **« Tous »**, de haut en bas : l'identité (équipe, titre, badges dont la
///   phase, tags) ; les bandeaux (annulé, non-membre) ; la barre ; l'échec
///   d'inscription ; le bloc de départ (dates du voyage, lieu de la première
///   étape en lien d'itinéraire, et l'inscription à droite de l'heure —
///   « Rejoindre », ou le badge « J'y vais ») ; les tuiles Distance |
///   Dénivelé (cumulés), Durée | Étapes ; « Parcours » (la carte de toutes
///   les étapes, l'interrupteur Étapes | Météo et le profil ; sans étapes, la
///   carte et le profil du parcours propre du voyage, ledger `MOB-225`) ;
///   « Description » (les consignes du voyage) ; « Étapes » (une carte par
///   étape, la toucher ouvre sa vue) ; « Cols et montées du voyage » ; la
///   Météo des étapes ([TripStagesWeather], une ligne par étape, qui ouvre
///   l'étape sur sa météo) ; « Personnes inscrites » ; les liens vers les
///   fils des étapes ([TripThreadLinks]) et les commentaires du voyage ;
/// * **une étape** : l'identité, avec sous les badges l'inscription au voyage
///   et son échec (§7, point 1 du plan 2026-12-18-voyage-etapes-app) ; les
///   bandeaux ; la barre ; le nom de l'étape ; son bloc de départ, sans
///   inscription ([StageDepartureBlock]) ; ses tuiles ; « Parcours » (la même
///   carte, sur l'étape) puis « Parcours à venir » ; sa description ;
///   « Personnes inscrites » du voyage ; sa Météo ; le lien vers le fil du
///   voyage et son fil, titré.
///
/// **Le voyage d'une étape** n'a pas de barre : à l'adresse nue comme à celle
/// de l'étape, l'identité et son inscription, les bandeaux, le panneau
/// complet de l'étape, les consignes du voyage, les personnes, la Météo et le
/// fil de l'étape, puis le fil du voyage, chacun titré.
///
/// On arrive sur « Tous » ; [stageSlug] (le lien d'une étape) ouvre cette
/// étape, inconnue « Tous » sous un bandeau. La vue est un état de la page :
/// le retour la quitte, depuis toutes les vues. Pas de barre d'action.
class TripDetailPage extends ConsumerWidget {
  const TripDetailPage({
    super.key,
    required this.teamSlug,
    required this.tripSlug,
    this.stageSlug,
    this.initialClimb,
    this.now,
  });

  final String teamSlug;
  final String tripSlug;

  /// L'étape à montrer d'abord (le lien `…/etapes/{slug}`). Inconnue :
  /// « Tous », sous un bandeau.
  final String? stageSlug;

  /// `?montee=N` : la feuille de cette montée (à partir de 1) du parcours de
  /// l'étape du lien, le même lien que le site (ledger `MOB-266`). Ignoré sur
  /// l'adresse nue d'un voyage à plusieurs étapes, et ne survit pas à un
  /// changement de vue.
  final int? initialClimb;

  /// Un instant, pour les tests ; maintenant sinon.
  final DateTime? now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final TripKey key = TripKey(teamSlug: teamSlug, tripSlug: tripSlug);
    // Le voyage se lit sur le contrôleur, pas sur le détail : c'est lui qui
    // porte la bascule optimiste.
    final TripParticipationState participation = ref.watch(
      tripParticipationProvider(key),
    );

    return participation.trip.when(
      data: (TripDto trip) => _TripDetailContent(
        tripKey: key,
        trip: trip,
        stageSlug: stageSlug,
        initialClimb: initialClimb,
        now: now,
      ),
      loading: () => const _TripDetailSkeleton(),
      error: (Object error, StackTrace stack) =>
          _TripDetailError(tripKey: key, error: error),
    );
  }
}

/// Les tuiles d'un voyage, dans l'ordre du KIT §8 : Distance | Dénivelé
/// (cumulés), puis Durée | Étapes. Une valeur inconnue ôte sa tuile plutôt
/// que d'écrire « 0 km » : un voyage dont aucune étape n'a de parcours n'a
/// pas une distance nulle, il n'en a pas.
List<DetailStatTile> tripStatTiles(TripDto trip, UnitSystem units) {
  final String? duration = tripDurationLabel(trip);
  return <DetailStatTile>[
    if (trip.totalDistance != null)
      DetailStatTile(
        label: 'trips.summary.totalDistance'.tr(),
        value: AppFormatters.formatDistance(trip.totalDistance!, units),
      ),
    if (trip.totalElevationGain != null)
      DetailStatTile(
        label: 'trips.summary.totalElevation'.tr(),
        value: AppFormatters.formatElevation(trip.totalElevationGain!, units),
      ),
    if (duration != null)
      DetailStatTile(label: 'trips.summary.duration'.tr(), value: duration),
    if (trip.stageCount > 0)
      DetailStatTile(label: 'trips.stages'.tr(), value: '${trip.stageCount}'),
  ];
}

/// « 3 jours », « 1 jour » — `endDate` nul signifie un voyage d'un jour, par
/// contrat. Le départ se lit dans le fuseau de la première étape, la fin dans
/// celui de la dernière ([TripTiming.endsAt]) : la durée compte les jours
/// vécus. `null` sans date de départ lisible.
String? tripDurationLabel(TripDto trip) {
  final DateTime? start = trip.startsAt;
  if (start == null) return null;
  final DateTime end = trip.endsAt ?? start;
  // Comptés sur des dates UTC : un écart de minuits locaux perd une heure au
  // passage à l'heure d'été, et `inDays` tomberait d'un jour.
  final int days =
      DateTime.utc(
        end.year,
        end.month,
        end.day,
      ).difference(DateTime.utc(start.year, start.month, start.day)).inDays +
      1;
  return 'trips.summary.days'.plural(days < 1 ? 1 : days);
}

// ─────────────────────────────────────────────────────────────── contenu

class _TripDetailContent extends ConsumerStatefulWidget {
  const _TripDetailContent({
    required this.tripKey,
    required this.trip,
    this.stageSlug,
    this.initialClimb,
    this.now,
  });

  final TripKey tripKey;
  final TripDto trip;
  final String? stageSlug;
  final int? initialClimb;
  final DateTime? now;

  @override
  ConsumerState<_TripDetailContent> createState() => _TripDetailContentState();
}

class _TripDetailContentState extends ConsumerState<_TripDetailContent>
    with GpsExportRunner<_TripDetailContent> {
  final ScrollController _scroll = ScrollController();

  /// La barre des étapes : la cible du défilement d'un changement de vue.
  final GlobalKey _barKey = GlobalKey();

  /// La section « Parcours » des deux vues : la même instance, déplacée d'une
  /// vue à l'autre, pour que la carte native ne se recrée pas (ledger
  /// `MOB-261`, comme `MOB-244`).
  final GlobalKey _routeSectionKey = GlobalKey();

  /// La carte de « Parcours », que le toucher d'un point de la frise ou d'un
  /// point du parcours remonte à l'écran.
  final GlobalKey _mapAnchor = GlobalKey();

  /// La Météo de l'étape, et les fils du voyage et de l'étape : les cibles
  /// des liens d'une vue à l'autre.
  final GlobalKey _weatherAnchor = GlobalKey();
  final GlobalKey _tripThreadAnchor = GlobalKey();
  final GlobalKey _stageThreadAnchor = GlobalKey();

  /// La vue : l'id de l'étape montrée, `null` pour « Tous ». Un état de la
  /// page, pas une route : une route recréerait la carte, et deux pages du
  /// même voyage (un lien d'étape empile le voyage dessous) ne montrent pas
  /// la même vue — d'où une vue qui suit [selectedStageProvider] sans l'être.
  String? _view;

  /// Le lien ouvrait une étape que le voyage n'a pas (ou plus) : « Tous »,
  /// sous un bandeau, jusqu'au premier choix.
  bool _unknownStage = false;

  /// `?montee=N` n'ouvre la feuille qu'une fois, et jamais après un choix de
  /// vue.
  bool _initialClimbOpened = false;

  /// Le réticule de l'étape montrée, partagé par la carte, le profil, les
  /// montées et la frise météo — refait quand, et seulement quand, son tracé
  /// change.
  RouteCursorController? _cursor;
  ({String slug, int lines})? _cursorKey;

  /// L'`index` du point de la frise météo dont le réticule est sur la carte.
  int? _checkpoint;

  TripKey get tripKey => widget.tripKey;
  TripDto get trip => widget.trip;
  DateTime? get now => widget.now;

  /// L'étape de la vue, `null` sur « Tous » — ou quand elle a quitté le
  /// voyage depuis.
  TripStageDto? get _viewStage => _stageById(_view);

  /// L'étape d'un voyage d'une seule étape : la page la montre en entier,
  /// sans barre, quelle que soit l'adresse.
  TripStageDto? get _singleStage =>
      trip.stages.length == 1 ? trip.stages.single : null;

  /// L'étape dont la page montre le panneau : la seule d'un voyage d'une
  /// étape, sinon celle de la vue ; `null` sur « Tous ».
  TripStageDto? get _shownStage => _singleStage ?? _viewStage;

  @override
  void initState() {
    super.initState();
    // Calculée une fois, d'après l'adresse : s'inscrire ne déplace pas la vue.
    final String? asked = widget.stageSlug;
    if (asked != null) {
      final TripStageDto? stage = trip.stages
          .where((TripStageDto s) => s.slug == asked)
          .firstOrNull;
      if (stage != null) {
        _view = stage.id;
      } else {
        _unknownStage = true;
      }
    }
    // Après le cadre : Riverpod lève quand on écrit pendant un build. La vue
    // d'arrivée est un des endroits où une vue s'installe — un lien vers la
    // 13e étape n'a pas d'autre occasion de charger son parcours.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final String? view = _view;
      if (view != null) {
        ref.read(selectedStageProvider(tripKey).notifier).state = view;
      }
      _ensureShownStage();
    });
  }

  @override
  void didUpdateWidget(_TripDetailContent old) {
    super.didUpdateWidget(old);
    // Un autre `?montee=N` sur la même page (un lien rouvert) ouvre sa feuille.
    if (old.initialClimb != widget.initialClimb) _initialClimbOpened = false;
    // Le voyage relu : le parcours de l'étape montrée a pu changer.
    if (!identical(old.trip, widget.trip)) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _ensureShownStage();
      });
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    _cursor?.dispose();
    super.dispose();
  }

  TripStageDto? _stageById(String? id) {
    if (id == null) return null;
    for (final TripStageDto s in trip.stages) {
      if (s.id == id) return s;
    }
    return null;
  }

  /// La clé de la géométrie du parcours de [stage], `null` sans parcours.
  TripRouteKey? _routeKeyOf(TripStageDto? stage) {
    final String? slug = stage?.route?.slug;
    if (slug == null) return null;
    return TripRouteKey(
      teamSlug: tripKey.teamSlug,
      tripSlug: tripKey.tripSlug,
      routeSlug: slug,
    );
  }

  /// Demande le parcours de l'étape montrée au contrôleur des tracés — sur
  /// « Tous », celui de l'étape qu'ouvrent Pente et Revêtement
  /// ([tripLayerStage]), dont la carte doit savoir s'il a un revêtement : sans
  /// effet pour une étape sans parcours, ou pour un parcours du lot, déjà
  /// demandé ou déjà chargé (`TripTracksController.ensure`). « Tous » ne lit
  /// pas ce qui est chargé à la demande : son plafond tient. La géométrie ne
  /// s'écrit nulle part ailleurs : chaque endroit où une vue s'installe passe
  /// par ici.
  void _ensureShownStage() {
    final TripStageDto? stage =
        _shownStage ?? (_hasBar ? tripLayerStage(trip, now: now) : null);
    final String? slug = stage?.route?.slug;
    if (slug == null) return;
    ref.read(tripTracksProvider(tripKey).notifier).ensure(slug);
  }

  RouteCursorController _cursorFor(RouteDetailDto route) {
    final List<List<List<double>>> lines = routeLinesOf(route);
    final ({String slug, int lines}) key = (
      slug: route.slug,
      lines: routeLinesSignature(lines),
    );
    final RouteCursorController? current = _cursor;
    if (current != null && _cursorKey == key) return current;
    _cursorKey = key;
    final RouteCursorController fresh = RouteCursorController(lines: lines);
    _cursor = fresh;
    // Encore écouté par la carte et le profil jusqu'à la fin de ce cadre.
    if (current != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => current.dispose());
    }
    return fresh;
  }

  /// Choisit la vue — une étape, ou « Tous » ([id] `null`) — sans quitter la
  /// page (ledger `MOB-261`, comme `MOB-244`). Le réticule, le point de la
  /// frise, les étapes cochées dans la légende et le point de parcours choisi
  /// partent avec l'ancienne vue.
  ///
  /// Le défilement (plan 2026-12-11-page-sortie-groupes §3) : au-dessus de la
  /// barre, la page défile jusqu'à elle ; en dessous, passer d'une étape à
  /// l'autre ne bouge pas, entrer dans « Tous » ou en sortir y ramène — le
  /// contenu sous la barre change du tout au tout.
  void _selectView(String? id) {
    // La vue montrée, pas [_view] : une étape partie depuis laisse un id
    // périmé derrière « Tous ».
    final String? shown = _viewStage?.id;
    if (id == shown && !_unknownStage) return;
    final bool viaAll = id == null || shown == null;
    _installView(id);
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _scrollToBar(always: viaAll),
    );
  }

  /// Installe la vue [id] — ce que [_selectView], [_openLayer] et
  /// [_openAt] ont en commun, le défilement mis à part.
  void _installView(String? id) {
    _initialClimbOpened = true;
    _cursor?.moveTo(null);
    setState(() {
      _view = id;
      _checkpoint = null;
      _unknownStage = false;
    });
    ref.read(shownTripStagesProvider(tripKey).notifier).state =
        const <String>{};
    // La clé d'un point sans id (`'i$index'`) est la même d'une étape à
    // l'autre : sans cela, le point n° 1 de l'étape quittée resterait allumé.
    ref.read(tripWaypointSelectionProvider(tripKey)).value = null;
    if (id != null) {
      ref.read(selectedStageProvider(tripKey).notifier).state = id;
    }
    _ensureShownStage();
  }

  /// Un calque d'un parcours (Pente, Revêtement) choisi sous la carte de
  /// « Tous » : la vue de [stage] ([tripLayerStage]), déjà dans ce calque
  /// (`TripMap` l'a écrit). La page révèle la carte, pas la barre : la
  /// personne regarde la carte qu'elle vient de recolorer (comme `MOB-245`).
  void _openLayer(TripStageDto stage) {
    _installView(stage.id);
    WidgetsBinding.instance.addPostFrameCallback((_) => _revealMap());
  }

  /// La vue [id] (`null` : « Tous »), puis [anchor] — sa Météo, ou un fil —
  /// calé sous la barre : une ligne de la Météo des étapes, un lien d'un fil
  /// à l'autre.
  void _openAt(String? id, GlobalKey anchor) {
    if (id != _viewStage?.id || _unknownStage) _installView(id);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      revealFarInScroll(context, _scroll, anchor, topInset: _barExtent);
    });
  }

  void _scrollToBar({required bool always}) {
    if (!mounted) return;
    scrollToPinnedSliver(context, _scroll, _barKey, always: always);
  }

  /// La hauteur de la barre épinglée : un défilement vers la carte la laisse
  /// au-dessus, pas dessus.
  double _barExtent() {
    final RenderObject? bar = _barKey.currentContext?.findRenderObject();
    if (bar is! RenderSliver) return 0;
    return bar.geometry?.maxPaintExtent ?? 0;
  }

  /// Remonte la carte sous la barre épinglée.
  Future<void> _revealMap() async {
    if (!mounted) return;
    await revealInScroll(context, _scroll, _mapAnchor, topInset: _barExtent());
  }

  /// Pose le réticule d'un point de la frise et remonte jusqu'à la carte ; le
  /// même point retouché l'ôte, sans défiler.
  void _toggleCheckpoint(WeatherCheckpointDto checkpoint) {
    final bool off = _checkpoint == checkpoint.indexField;
    setState(() => _checkpoint = off ? null : checkpoint.indexField);
    _cursor?.moveTo(off ? null : checkpoint.distance);
    if (off) return;
    WidgetsBinding.instance.addPostFrameCallback((_) => _revealMap());
  }

  /// Un point touché dans la liste : la carte revient à l'écran, puis s'y
  /// centre — sans quoi le recentrage aurait lieu hors de vue.
  Future<void> _focusWaypoint(String key) async {
    await _revealMap();
    if (!mounted) return;
    ref
        .read(tripWaypointSelectionProvider(tripKey))
        .select(key, move: PdlWaypointMove.center);
  }

  /// La feuille de la montée [n] du parcours [route] de l'étape, le réticule
  /// à son pied (ledger `MOB-266`).
  void _showClimb(RouteDetailDto route, TripRouteKey key, int n) {
    final List<RouteClimbRef> climbs = routeClimbRefs(route.tracks);
    if (n < 1 || n > climbs.length) return;
    final RouteClimbRef climb = climbs[n - 1];
    _cursor?.moveToTrack(
      climb.trackIndex,
      climb.climb.startDistance.toDouble(),
    );
    showClimbDetail(context, route: route.shown, number: n, trackKey: key);
  }

  /// Une montée touchée dans « Cols et montées du voyage » : la vue de son
  /// étape, puis, une fois la page sur elle, la feuille de la montée. La vue
  /// est un état de la page : le retour système quitte la page.
  void _openClimbOfStage(TripStageDto stage, int n) {
    final TripRouteKey? key = _routeKeyOf(stage);
    if (key == null) return;
    _selectView(stage.id);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final RouteDetailDto? route = ref
          .read(tripRouteGeometryProvider(key))
          .value;
      if (route != null) _showClimb(route, key, n);
    });
  }

  /// L'étape que `?montee=N` désigne : celle du lien, tant que la vue est
  /// restée sur elle. `null` sur l'adresse nue : le numéro y désignerait la
  /// montée d'une étape que rien ne nomme.
  TripRouteKey? get _initialClimbKey {
    // Le voyage d'une étape : la sienne, à toutes les adresses.
    if (_singleStage case final TripStageDto single) {
      return _routeKeyOf(single);
    }
    final String? asked = widget.stageSlug;
    final TripStageDto? view = _viewStage;
    if (asked == null || view == null || view.slug != asked) return null;
    return _routeKeyOf(view);
  }

  /// Ouvre une fois la feuille de `?montee=N`, après le cadre, quand le
  /// parcours de l'étape est chargé et que le numéro est dans sa liste.
  void _maybeOpenInitialClimb() {
    final int? n = widget.initialClimb;
    final TripRouteKey? key = _initialClimbKey;
    if (_initialClimbOpened || n == null || key == null) return;
    final RouteDetailDto? route = ref
        .watch(tripRouteGeometryProvider(key))
        .value;
    if (route == null) return;
    if (n < 1 || n > routeClimbRefs(route.tracks).length) return;
    _initialClimbOpened = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _showClimb(route, key, n);
    });
  }

  /// Le parcours propre d'un voyage **sans étapes**, participation ou pas,
  /// même terminé ou annulé (la même règle qu'au site) : la cible du « GPS »
  /// de la barre (docs/LEDGER_*.md WEB-286) et de la section « Parcours »
  /// (docs/LEDGER_*.md MOB-225). Avec des étapes, chacune a le sien, sur sa
  /// vue.
  RouteKey? get _ownRoute {
    final String? routeSlug = trip.routeSlug;
    if (routeSlug == null || trip.stages.isNotEmpty) return null;
    return RouteKey(teamSlug: trip.team.slug, routeSlug: routeSlug);
  }

  /// La cible du « GPS » de la barre : sur la vue d'une étape, son parcours,
  /// pour toute personne qui lit (docs/LEDGER_*.md MOB-184, `WEB-203` au
  /// site), lu dans le lot du voyage — ou chargé à la demande — sans appel de
  /// plus ; sur « Tous », le parcours propre d'un voyage sans étapes.
  GpsExportTarget? _gpsTarget(RouteDetailDto? stageRoute) {
    if (_shownStage != null) {
      if (stageRoute == null) return null;
      return GpsExportTarget(
        subtitle: stageRoute.name,
        teamSlug: stageRoute.team.slug,
        routeSlug: stageRoute.slug,
        gpx: stageRoute.media.assets.gpx,
        fit: stageRoute.media.assets.fit,
        syncStatuses: stageRoute.gpsSyncStatuses,
      );
    }
    final RouteKey? key = _ownRoute;
    if (key == null) return null;
    final RouteDetailDto? route = ref.watch(routeDetailProvider(key)).value;
    if (route == null) return null;
    return GpsExportTarget(
      subtitle: route.name,
      teamSlug: key.teamSlug,
      routeSlug: key.routeSlug,
      gpx: route.media.assets.gpx,
      fit: route.media.assets.fit,
      syncStatuses: route.gpsSyncStatuses,
    );
  }

  /// La barre a-t-elle lieu d'être ? À partir de deux étapes : le voyage
  /// d'une étape n'a pas de barre.
  bool get _hasBar => trip.stages.length > 1;

  @override
  Widget build(BuildContext context) {
    // Ce que le backend dit de **ce** voyage (docs/LEDGER_*.md MOB-137) :
    // jamais déduit du rôle ni de la visibilité de l'équipe.
    final ContentPermissionsDto permissions = trip.permissions;
    final TripStageDto? view = _shownStage;
    // Le mode des cartes du voyage (ledgers `MOB-94`, `MOB-105`) : gardé en
    // vie tant que la page est montée, ramené de « Météo » ou « Difficulté »
    // sur la pente quand ce que la vue colorait perd sa prévision — sur
    // « Tous », plus aucune étape ; sur une étape, la sienne.
    listenTripMapWindMode(
      ref,
      tripKey,
      trip,
      stillShows: view == null
          ? (Map<String, WeatherLegDto> legs) => legs.isNotEmpty
          : (Map<String, WeatherLegDto> legs) => legs.containsKey(view.id),
    );
    _maybeOpenInitialClimb();
    final TripRouteKey? stageRouteKey = _routeKeyOf(view);
    final RouteDetailDto? stageRoute = stageRouteKey == null
        ? null
        : ref.watch(tripRouteGeometryProvider(stageRouteKey)).value;
    final RouteCursorController? cursor = stageRoute == null
        ? null
        : _cursorFor(stageRoute);

    return PdlScreenScaffold(
      scrollController: _scroll,
      // Le détail est relu ; le contrôleur de participation l'adopte, et la
      // page reste affichée pendant l'appel (`skipLoadingOnRefresh`). Un échec
      // n'a pas à remonter jusqu'à l'indicateur : le détail passe en erreur et
      // l'écran d'erreur, avec son « Réessayer », prend la place.
      onRefresh: () async {
        ref.invalidate(tripWeatherProvider(tripKey));
        try {
          ref.invalidate(tripDetailProvider(tripKey));
          await ref.read(tripDetailProvider(tripKey).future);
        } catch (_) {}
      },
      appBar: PdlAppBar(
        // Pas de titre : le corps le porte déjà en 22/700, juste dessous,
        // avec sa ligne d'équipe et ses badges. Le répéter en 17 dans la
        // barre le dit deux fois sur le même écran. Le retour quitte la page,
        // depuis toutes les vues : la vue n'est pas une route.
        onBack: () => context.pop(),
        backSemanticLabel: 'common.back'.tr(),
        actions: <Widget>[
          if (_gpsTarget(stageRoute) case final GpsExportTarget gps
              when gps.offered(watchGpsServices()))
            GpsAppBarAction(
              key: keys.trip.gps,
              busy: gpsExporting,
              onPressed: (BuildContext button) => openGpsSheet(gps, button),
            ),
          // Aucun endpoint ICS par publication (§5.2) : « Ajouter à mon
          // calendrier » ouvre l'abonnement d'équipe de l'écran 22, qui porte
          // le voyage parmi ses événements. Un non-membre n'a pas ce
          // calendrier — le bouton disparaît plutôt que d'échouer. La règle de
          // l'Agenda de l'équipe (membre ou administration de la plateforme)
          // est celle de `canSeeParticipants`, et l'équipe doit se consulter.
          if (permissions.canSeeParticipants == true && trip.team.accessible)
            PdlAppBarAction(
              icon: PdlIcons.date,
              semanticLabel: 'trips.addToCalendar'.tr(),
              onPressed: () => _openCalendarSubscription(context),
            ),
          // Le crayon et le menu de gestion suivent le droit que le backend
          // calcule pour ce voyage (docs/LEDGER_*.md MOB-162) ; sans lui, le
          // `⋯` n'ouvre que le signalement.
          if (permissions.canEdit && !trip.deleted)
            PdlAppBarAction(
              key: keys.tripManage.editButton,
              icon: PdlIcons.edit,
              semanticLabel: 'trips.manage.edit'.tr(),
              onPressed: () =>
                  context.push(Paths.tripEdit(trip.team.slug, trip.slug)),
            ),
          PdlAppBarAction(
            icon: PdlIcons.share,
            semanticLabel: 'routes.share'.tr(),
            // Le voyage d'une étape se partage à son adresse nue.
            onPressed: () => _share(context, _hasBar ? view : null),
          ),
          if (tripHasManageActions(trip) || trip.permissions.canReport == true)
            PdlAppBarAction(
              key: keys.trip.moreButton,
              icon: PdlIcons.more,
              semanticLabel: 'moderation.more'.tr(),
              onPressed: tripHasManageActions(trip)
                  ? () => showTripManageMenu(context, ref, trip)
                  : () => showDetailModerationMenu(
                      context,
                      subject: ModerationSubject(
                        teamSlug: trip.team.slug,
                        type: ReportTargetType.trip,
                        id: trip.id,
                        teamName: trip.team.name,
                      ),
                    ),
            ),
        ],
      ),
      slivers: _singleStage != null
          ? _singleSlivers(context, view!, stageRoute, cursor)
          : view == null
          ? _allSlivers(context)
          : _stageSlivers(context, view, stageRoute, cursor),
    );
  }

  // ═══════════════════════════════════════════════════════ blocs communs

  EdgeInsets _block({double top = PdlSpacing.section}) =>
      EdgeInsets.fromLTRB(PdlSpacing.section, top, PdlSpacing.section, 0);

  /// Les bandeaux : supprimé, annulé, non-membre.
  List<Widget> _banners(BuildContext context) {
    // Ni inscription ni noms pour qui n'est pas membre (`canComment` :
    // membre ou administration de la plateforme). Une équipe que
    // l'appelant ne peut pas consulter n'offre pas de lien vers elle.
    final VoidCallback? viewTeam = teamLinkOf(context, trip.team);
    return <Widget>[
      if (trip.deleted)
        SliverToBoxAdapter(
          child: PdlBanner(
            key: keys.tripManage.deletedBanner,
            tone: PdlBannerTone.warn,
            icon: PdlIcons.delete,
            message: 'trips.manage.deletedBanner'.tr(),
            fullBleed: true,
          ),
        ),
      if (trip.isCancelled)
        SliverToBoxAdapter(
          child: PdlBanner(
            key: keys.trip.cancelledBanner,
            tone: PdlBannerTone.danger,
            icon: PdlIcons.cancelled,
            title: 'trips.cancelledTitle'.tr(),
            message: 'trips.cancelledMessage'.tr(),
            fullBleed: true,
          ),
        ),
      if (trip.permissions.canComment != true)
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: PdlBanner(
              key: keys.trip.notMemberBanner,
              tone: PdlBannerTone.warn,
              message: viewTeam == null
                  ? 'trips.privateTeamBanner'.tr()
                  : 'trips.notMemberBanner'.tr(),
              action: viewTeam == null
                  ? null
                  : PdlButton(
                      label: 'teams.viewTeam'.tr(),
                      variant: PdlButtonVariant.outline,
                      size: PdlButtonSize.sm,
                      onPressed: viewTeam,
                    ),
            ),
          ),
        ),
    ];
  }

  /// La barre des étapes, épinglée sous l'identité. La pastille cochée est
  /// celle de la vue montrée : une étape partie depuis le rechargement laisse
  /// « Tous » cochée.
  Widget _bar() => TripStageBar(
    key: _barKey,
    trip: trip,
    selectedStageId: _viewStage?.id,
    onSelected: _selectView,
  );

  /// L'issue d'un export lancé du « GPS » de la barre.
  Widget? _gpsBanners() {
    final List<Widget> banners = gpsExportBanners();
    if (banners.isEmpty) return null;
    return SliverPadding(
      padding: _block(top: 0),
      sliver: SliverToBoxAdapter(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: banners,
        ),
      ),
    );
  }

  /// La section « Parcours » : un sliver de clé stable et la même instance
  /// ([_routeSectionKey]) dans toutes les vues — la vue native MapLibre
  /// survit au changement de vue. Seule la clé que les tests cherchent change.
  Widget _routeSliver({
    required Key key,
    TripStageDto? focusStage,
    RouteCursorController? cursor,
  }) {
    void select(String id) =>
        ref.read(selectedStageProvider(tripKey).notifier).state = id;
    return stableSectionSliver(
      id: 'tripRouteSectionSliver',
      key: key,
      section: TripRouteSection(
        key: _routeSectionKey,
        tripKey: tripKey,
        trip: trip,
        focusStage: focusStage,
        selectedStageId: ref.watch(selectedStageProvider(tripKey)),
        onSelect: select,
        // Sur la vue d'une étape, un autre tracé touché ouvre son étape.
        onStageTapped: (TripStageDto s) => _selectView(s.id),
        // Sur « Tous », Pente ou Revêtement ouvrent l'étape du calque, le
        // mode déjà écrit.
        onOpenLayer: focusStage == null
            ? (TripStageDto s, RouteColorBy _) => _openLayer(s)
            : null,
        cursor: cursor,
        onFocusWaypoint: _focusWaypoint,
        mapKey: _mapAnchor,
        now: now,
      ),
    );
  }

  /// « Personnes inscrites », dans toutes les vues : on rejoint le voyage.
  Widget _participantsSliver(TripParticipationState participation) =>
      SliverToBoxAdapter(
        child: KeyedSubtree(
          key: keys.trip.participants,
          child: _participants(context, ref, participation),
        ),
      );

  // ═══════════════════════════════════════════════════════════════ « Tous »

  List<Widget> _allSlivers(BuildContext context) {
    final ContentPermissionsDto permissions = trip.permissions;
    final bool canRegister = permissions.canRegister ?? false;
    final List<TripStageDto> stages = trip.orderedStages;
    final String? selected = ref.watch(selectedStageProvider(tripKey));
    final PublicationPhase phase = tripPhase(trip, now: now);
    final TripParticipationState participation = ref.watch(
      tripParticipationProvider(tripKey),
    );
    final List<DetailStatTile> tiles = tripStatTiles(
      trip,
      ref.watch(unitSystemProvider),
    );
    final bool hasDescription =
        trip.media.markdown.trim().isNotEmpty ||
        trip.media.assets.attachments.isNotEmpty;

    return <Widget>[
      SliverToBoxAdapter(child: _identity(context, phase)),
      ..._banners(context),
      ?_unknownBanner(),
      if (_hasBar) _bar(),
      ?_gpsBanners(),
      // L'échec d'inscription, juste au-dessus du bouton qui le cause.
      if (participation.failure != null)
        SliverPadding(
          padding: _block(top: _hasBar ? PdlSpacing.section : 0)
              .copyWith(bottom: PdlSpacing.section),
          sliver: SliverToBoxAdapter(
            child: _failureBanner(context, ref, participation.failure!),
          ),
        ),
      if (_departure(context, ref, participation, canRegister, phase)
          case final Widget departure)
        SliverPadding(
          padding: _block(top: _hasBar ? PdlSpacing.section : 0),
          sliver: SliverToBoxAdapter(child: departure),
        ),
      if (tiles.isNotEmpty)
        SliverPadding(
          padding: _block(top: PdlSpacing.chipGap),
          sliver: SliverToBoxAdapter(
            child: DetailStatTiles(key: keys.trip.statTiles, tiles: tiles),
          ),
        ),
      // « Parcours » : la section de toutes les vues (ledger `MOB-261`).
      if (TripMap.shows(trip)) _routeSliver(key: keys.trip.routeSection),
      if (_ownRoute case final RouteKey route)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.trip.routeSection,
            child: RouteSection(
              trackKey: route,
              title: 'rides.routeSection.title'.tr(),
              showDetailsAction: true,
            ),
          ),
        ),
      if (hasDescription)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.trip.descriptionSection,
            child: _description(),
          ),
        ),
      SliverToBoxAdapter(
        child: KeyedSubtree(
          key: keys.trip.stagesSection,
          child: _stages(
            context,
            stages,
            selected,
            (String id) =>
                ref.read(selectedStageProvider(tripKey).notifier).state = id,
            _stageSummaries(ref, phase),
          ),
        ),
      ),
      // Les montées des étapes, sous les étapes (ledger `MOB-266`) ; une
      // ligne touchée ouvre la vue de son étape, puis sa feuille.
      SliverToBoxAdapter(
        child: TripClimbsOverview(
          tripKey: tripKey,
          trip: trip,
          onOpen: _openClimbOfStage,
        ),
      ),
      // La météo des étapes côte à côte (§7, point 2) ; une ligne ouvre son
      // étape sur sa Météo.
      SliverToBoxAdapter(
        child: TripStagesWeather(
          tripKey: tripKey,
          trip: trip,
          onOpen: (TripStageDto s) => _openAt(s.id, _weatherAnchor),
        ),
      ),
      _participantsSliver(participation),
      ?_tripThreadSliver(links: true),
      const SliverToBoxAdapter(child: SizedBox(height: PdlSpacing.section)),
    ];
  }

  /// « Cette étape n'existe plus » : le lien ouvrait une étape que le voyage
  /// n'a pas (ou plus), jusqu'au premier choix.
  Widget? _unknownBanner() {
    if (!_unknownStage) return null;
    return SliverPadding(
      padding: _block(top: 0).copyWith(bottom: PdlSpacing.section),
      sliver: SliverToBoxAdapter(
        child: PdlBanner(
          key: keys.trip.stageNotFound,
          tone: PdlBannerTone.warn,
          title: 'trips.stage.notFound'.tr(),
          message: 'trips.stage.notFoundMessage'.tr(),
        ),
      ),
    );
  }

  /// Le fil du voyage — `commentCount` absent signifie « vous n'avez pas le
  /// droit de lire les commentaires » : le fil n'est pas monté du tout. Sur
  /// « Tous », [links] pose au-dessus les liens vers les fils des étapes ; le
  /// voyage d'une étape le titre ([title]), sous celui de l'étape.
  Widget? _tripThreadSliver({String? title, bool links = false}) {
    if (trip.commentCount == null) return null;
    return SliverPadding(
      padding: _block(top: PdlSpacing.detailSectionGap),
      sliver: SliverToBoxAdapter(
        child: KeyedSubtree(
          key: _tripThreadAnchor,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (links && TripThreadLinks.shows(trip, null))
                TripThreadLinks(
                  trip: trip,
                  stage: null,
                  onOpen: (String? id) => _openAt(id, _stageThreadAnchor),
                ),
              KeyedSubtree(
                key: keys.trip.commentsSection,
                child: CommentThread(
                  target: CommentTarget(
                    entity: CommentEntity.trip,
                    teamSlug: trip.team.slug,
                    slug: trip.slug,
                  ),
                  title: title,
                  canComment: trip.permissions.canComment ?? false,
                  countAtEnd: true,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// Le fil **propre à l'étape**, distinct de celui du voyage
  /// (docs/LEDGER_*.md API-11), titré pour ne pas s'y confondre ;
  /// `commentCount` absent : pas le droit de lire, pas de fil. Sur la vue
  /// d'une étape, [links] pose au-dessus le lien vers le fil du voyage.
  Widget? _stageThreadSliver(TripStageDto stage, {bool links = false}) {
    if (stage.commentCount == null) return null;
    return SliverPadding(
      padding: _block(top: PdlSpacing.detailSectionGap),
      sliver: SliverToBoxAdapter(
        child: KeyedSubtree(
          key: _stageThreadAnchor,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (links && TripThreadLinks.shows(trip, stage))
                TripThreadLinks(
                  trip: trip,
                  stage: stage,
                  onOpen: (String? id) => _openAt(id, _tripThreadAnchor),
                ),
              KeyedSubtree(
                key: keys.trip.stageCommentsSection,
                child: CommentThread(
                  target: CommentTarget(
                    entity: CommentEntity.stage,
                    teamSlug: trip.team.slug,
                    slug: stage.slug,
                  ),
                  title: 'trips.comments.stageTitle'.tr(),
                  // Le droit calculé par le backend pour l'étape
                  // (docs/LEDGER_*.md MOB-137).
                  canComment: stage.permissions.canComment ?? false,
                  countAtEnd: true,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ═══════════════════════════════════════════════════════════ une étape

  /// La vue d'une étape (ledger `MOB-261`) : ce qu'était sa page, sur celle
  /// du voyage — l'identité du voyage avec son inscription, les bandeaux, la
  /// barre, le panneau de l'étape ([_stagePanel]), les personnes du voyage,
  /// sa Météo, le lien vers le fil du voyage et son fil.
  List<Widget> _stageSlivers(
    BuildContext context,
    TripStageDto stage,
    RouteDetailDto? route,
    RouteCursorController? cursor,
  ) {
    final PublicationPhase phase = tripPhase(trip, now: now);
    final TripParticipationState participation = ref.watch(
      tripParticipationProvider(tripKey),
    );

    return <Widget>[
      SliverToBoxAdapter(
        child: _identity(
          context,
          phase,
          registration: _registrationRow(context, participation, phase),
        ),
      ),
      ..._banners(context),
      if (_hasBar) _bar(),
      ?_gpsBanners(),
      ..._stagePanel(context, stage, cursor),
      _participantsSliver(participation),
      ?_stageWeatherSliver(stage, route, cursor),
      ?_stageThreadSliver(stage, links: true),
      const SliverToBoxAdapter(child: SizedBox(height: PdlSpacing.section)),
    ];
  }

  // ═════════════════════════════════════════════════ le voyage d'une étape

  /// Le voyage d'une seule étape (ledger `MOB-261`, `WEB-346`), sans barre, à
  /// l'adresse nue comme à celle de l'étape : l'identité avec son inscription,
  /// les bandeaux, le panneau complet de l'étape, les consignes du voyage, les
  /// personnes, la Météo et le fil de l'étape, puis le fil du voyage — les
  /// deux fils titrés, et les deux descriptions aussi quand les deux sont là.
  List<Widget> _singleSlivers(
    BuildContext context,
    TripStageDto stage,
    RouteDetailDto? route,
    RouteCursorController? cursor,
  ) {
    final PublicationPhase phase = tripPhase(trip, now: now);
    final TripParticipationState participation = ref.watch(
      tripParticipationProvider(tripKey),
    );
    final bool hasInstructions =
        trip.media.markdown.trim().isNotEmpty ||
        trip.media.assets.attachments.isNotEmpty;
    // Les deux « Description » à l'écran : chacune dit la sienne.
    final bool both = hasInstructions && _hasStageDescription(stage);

    return <Widget>[
      SliverToBoxAdapter(
        child: _identity(
          context,
          phase,
          registration: _registrationRow(context, participation, phase),
        ),
      ),
      ..._banners(context),
      ?_unknownBanner(),
      ?_gpsBanners(),
      ..._stagePanel(
        context,
        stage,
        cursor,
        descriptionTitle: both ? 'trips.descriptionStageTitle'.tr() : null,
      ),
      if (hasInstructions)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.trip.descriptionSection,
            child: _description(
              title: both ? 'trips.descriptionTripTitle'.tr() : null,
            ),
          ),
        ),
      _participantsSliver(participation),
      ?_stageWeatherSliver(stage, route, cursor),
      ?_stageThreadSliver(stage),
      ?_tripThreadSliver(title: 'trips.comments.tripTitle'.tr()),
      const SliverToBoxAdapter(child: SizedBox(height: PdlSpacing.section)),
    ];
  }

  /// Le panneau d'une étape, sur sa vue comme sur le voyage d'une étape : son
  /// nom, son bloc de départ sans inscription ([StageDepartureBlock]), ses
  /// tuiles, « Parcours » (la carte du voyage, sur elle), « Parcours à
  /// venir », sa description — titrée [descriptionTitle], « Description »
  /// sinon.
  List<Widget> _stagePanel(
    BuildContext context,
    TripStageDto stage,
    RouteCursorController? cursor, {
    String? descriptionTitle,
  }) {
    final List<DetailStatTile> tiles = stageStatTiles(
      stage,
      ref.watch(unitSystemProvider),
    );
    final bool hasDescription = _hasStageDescription(stage);

    return <Widget>[
      SliverPadding(
        padding: _block(),
        sliver: SliverToBoxAdapter(
          child: Text(
            stage.name,
            key: keys.trip.stageTitle,
            style: context.pdlText.screenTitle,
          ),
        ),
      ),
      if (StageDepartureBlock.shows(stage))
        SliverPadding(
          padding: _block(top: PdlSpacing.cardTight),
          sliver: SliverToBoxAdapter(
            child: StageDepartureBlock(trip: trip, stage: stage, now: now),
          ),
        ),
      if (tiles.isNotEmpty)
        SliverPadding(
          padding: _block(top: PdlSpacing.chipGap),
          sliver: SliverToBoxAdapter(
            child: DetailStatTiles(key: keys.trip.stageStatTiles, tiles: tiles),
          ),
        ),
      // La même section que sur « Tous », sur l'étape : sans parcours, la
      // carte reste, toutes les étapes en neutre, sans état vide (§7,
      // point 4).
      if (TripMap.shows(trip))
        _routeSliver(
          key: keys.trip.stageRouteSection,
          focusStage: stage,
          cursor: cursor,
        ),
      if (stageRoutePending(trip, stage, now: now))
        SliverPadding(
          padding: _block(),
          sliver: SliverToBoxAdapter(
            child: Text(
              'rides.routeUpcoming'.tr(),
              key: keys.trip.stageRoutePending,
              style: context.pdlText.sub.copyWith(
                color: context.pdl.textDimmed,
              ),
            ),
          ),
        ),
      if (hasDescription)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.trip.stageDescriptionSection,
            child: _stageDescription(stage, title: descriptionTitle),
          ),
        ),
    ];
  }

  /// La Météo de [stage], sous l'ancre que la Météo des étapes de « Tous »
  /// rejoint ; rien quand elle n'a pas lieu d'être ([watchStageWeather]).
  Widget? _stageWeatherSliver(
    TripStageDto stage,
    RouteDetailDto? route,
    RouteCursorController? cursor,
  ) {
    final AsyncValue<TripWeatherDto>? weatherState = watchStageWeather(
      ref,
      tripKey,
      trip,
      stage,
    );
    if (weatherState == null) return null;
    // Le réticule de la frise ne vaut que sur une carte à dessiner et une
    // frise prévue.
    final bool cursorEnabled =
        cursor != null &&
        route != null &&
        route.hasGeometry &&
        showsWindOnMap(shownStageWeather(weatherState.value, stage.id)?.leg);
    return SliverToBoxAdapter(
      child: KeyedSubtree(
        key: _weatherAnchor,
        child: KeyedSubtree(
          key: keys.trip.stageWeatherSection,
          child: TripStageWeatherSection(
            tripKey: tripKey,
            trip: trip,
            stage: stage,
            cursorEnabled: cursorEnabled,
            selectedCheckpoint: _checkpoint,
            onCheckpointTap: _toggleCheckpoint,
          ),
        ),
      ),
    );
  }

  /// La ligne d'inscription de l'identité, sur la vue d'une étape (§7,
  /// point 1) : l'échec d'inscription, puis « Rejoindre » ou « J'y vais ».
  /// `null` quand il n'y a ni l'un ni l'autre.
  Widget? _registrationRow(
    BuildContext context,
    TripParticipationState participation,
    PublicationPhase phase,
  ) {
    final Widget? control = _registrationControl(
      context,
      ref,
      participation,
      trip.permissions.canRegister ?? false,
      phase,
    );
    final TripParticipationFailure? failure = participation.failure;
    if (control == null && failure == null) return null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (failure != null) ...<Widget>[
          const SizedBox(height: PdlSpacing.chipGap),
          _failureBanner(context, ref, failure),
        ],
        if (control != null) ...<Widget>[
          const SizedBox(height: PdlSpacing.chipGap),
          Align(alignment: AlignmentDirectional.centerStart, child: control),
        ],
      ],
    );
  }

  // ── Inscription ─────────────────────────────────────────────────────────
  /// À droite de l'heure de départ : « Rejoindre » tant que le voyage n'est
  /// pas terminé — un voyage en cours reste ouvert, ses étapes suivantes sont
  /// à rouler (la règle du serveur, `TripService.joinTrip`) —, pour un membre
  /// de l'équipe et un voyage maintenu ; inscrit, le badge « J'y vais », qui
  /// reste sur un voyage annulé. Se désinscrire est le lien du pied de
  /// « Personnes inscrites ». Rien sinon.
  Widget? _registrationControl(
    BuildContext context,
    WidgetRef ref,
    TripParticipationState participation,
    bool canRegister,
    PublicationPhase phase,
  ) {
    if (trip.registered) {
      return PdlBadge(
        key: keys.trip.goingBadge,
        label: 'rides.registered'.tr(),
        tone: PdlDerivedTones.registered(context.pdl),
        size: PdlBadgeSize.lg,
      );
    }
    // `canRegister` : membre et voyage publié, pas terminé — le backend le
    // calcule sur le détail (docs/LEDGER_*.md MOB-137).
    if (trip.isCancelled ||
        phase == PublicationPhase.finished ||
        !canRegister) {
      return null;
    }
    return PdlButton(
      key: keys.trip.joinButton,
      label: 'trips.join'.tr(),
      loading: participation.pending,
      loadingLabel: 'trips.joining'.tr(),
      onPressed: ref.read(tripParticipationProvider(tripKey).notifier).join,
    );
  }

  Widget _failureBanner(
    BuildContext context,
    WidgetRef ref,
    TripParticipationFailure failure,
  ) {
    final TripParticipationController controller = ref.read(
      tripParticipationProvider(tripKey).notifier,
    );

    return PdlBanner(
      tone: PdlBannerTone.danger,
      title: 'trips.participationFailedTitle'.tr(),
      message: failure.message,
      onDismiss: controller.dismissFailure,
      dismissSemanticLabel: 'common.close'.tr(),
      action: failure.reason == TripParticipationFailureReason.notMember
          ? (trip.team.accessible
                ? PdlButton(
                    label: 'teams.viewTeam'.tr(),
                    variant: PdlButtonVariant.outline,
                    size: PdlButtonSize.sm,
                    onPressed: teamLinkOf(context, trip.team),
                  )
                : null)
          : PdlButton(
              label: 'common.retry'.tr(),
              variant: PdlButtonVariant.outline,
              size: PdlButtonSize.sm,
              onPressed: trip.registered ? controller.leave : controller.join,
            ),
    );
  }

  /// Partage le voyage, ou, sur la vue d'une étape, l'adresse de cette
  /// étape — qui rouvre la page sur elle.
  Future<void> _share(BuildContext context, TripStageDto? view) => view == null
      ? shareAppLink(
          context,
          title: trip.name,
          path: Paths.trip(trip.team.slug, trip.slug),
        )
      : shareAppLink(
          context,
          title: '${trip.name} — ${view.name}',
          path: Paths.stage(trip.team.slug, trip.slug, view.slug),
        );

  Future<void> _openCalendarSubscription(BuildContext context) {
    return PdlSheet.show<void>(
      context: context,
      builder: (BuildContext _) => PdlSheet(
        title: 'calendar.subscription.title'.tr(),
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
            child: CalendarSubscriptionCard(teamSlug: trip.team.slug),
          ),
        ],
      ),
    );
  }

  // ── Personnes inscrites ─────────────────────────────────────────────────
  /// Le titre et le compte, la grappe d'avatars et « Voir toutes les
  /// personnes inscrites », puis, inscrit, le lien « Se désinscrire ».
  ///
  /// **Aucun nom pour un non-membre** (`permissions.canSeeParticipants`,
  /// calculé par le backend, ledgers `API-144`, `MOB-137`) : le compte seul,
  /// ni visages ni liste.
  Widget _participants(
    BuildContext context,
    WidgetRef ref,
    TripParticipationState participation,
  ) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final bool canSeeNames = trip.permissions.canSeeParticipants ?? false;
    final String? currentUserId = ref.watch(
      authProvider.select((AuthState s) => s.user?.id),
    );
    final int count = trip.participantCount;
    final bool canLeave = trip.registered && !trip.isCancelled;

    return DetailSection(
      title: 'participants.title'.tr(),
      count: '$count',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (canSeeNames && trip.participants.isNotEmpty) ...<Widget>[
            const SizedBox(height: PdlSpacing.chipGap),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: PdlAvatarStack(
                key: keys.trip.participantsAvatars,
                people: <PdlAvatarEntry>[
                  for (final PublicUserDto p in trip.participants)
                    PdlAvatarEntry(
                      name: p.displayName,
                      imageUrl: p.avatarUrl,
                      isCurrentUser: p.id == currentUserId,
                    ),
                ],
                // `participants` n'est que l'aperçu des premiers inscrits
                // (ledger `API-12`) : le « +N » compte le reste.
                total: count,
                onTap: () => ParticipantsSheet.openTrip(context, trip),
                semanticLabel: 'trips.participants'.plural(
                  count,
                  namedArgs: <String, String>{'count': '$count'},
                ),
              ),
            ),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: PdlButton(
                key: keys.trip.viewAllParticipants,
                label: 'rides.groupPage.viewAllParticipants'.tr(),
                variant: PdlButtonVariant.text,
                size: PdlButtonSize.sm,
                icon: PdlIcons.chevronRight,
                onPressed: () => ParticipantsSheet.openTrip(context, trip),
              ),
            ),
          ] else if (count == 0) ...<Widget>[
            const SizedBox(height: PdlSpacing.chipGap),
            Text('participants.emptyTripMessage'.tr(), style: t.sub),
          ],
          // « Se désinscrire » : un lien discret en couleur de danger, sur
          // 44 px de haut, comme « Quitter le groupe » d'une sortie — pas un
          // bouton qui pèserait autant que « Rejoindre ». Sans confirmation.
          if (canLeave)
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Semantics(
                button: true,
                enabled: !participation.pending,
                child: InkWell(
                  key: keys.trip.leaveButton,
                  onTap: participation.pending
                      ? null
                      : ref
                            .read(tripParticipationProvider(tripKey).notifier)
                            .leave,
                  borderRadius: PdlRadii.mdAll,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(
                      minHeight: PdlMetrics.tapTarget,
                    ),
                    child: Align(
                      alignment: AlignmentDirectional.centerStart,
                      widthFactor: 1,
                      child: Text(
                        participation.pending
                            ? 'trips.leaving'.tr()
                            : 'trips.leave'.tr(),
                        style: t.sub.copyWith(
                          color: participation.pending
                              ? c.textDimmed
                              : c.danger,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  // ── Identité ────────────────────────────────────────────────────────────
  /// La ligne d'équipe, le titre, les badges, les tags. Les badges disent où
  /// en est le voyage, par sa phase ([tripPhase]) : « Terminé » à la place du
  /// statut une fois la dernière étape arrivée, « En cours » après la
  /// visibilité entre le premier départ et la dernière arrivée. Sur « Tous »,
  /// l'inscription n'y est pas : le badge « J'y vais » du bloc de départ la
  /// dit. Sur la vue d'une étape, [registration] — l'échec d'inscription,
  /// puis « Rejoindre » ou « J'y vais » — se pose sous les badges (§7,
  /// point 1 du plan 2026-12-18-voyage-etapes-app) : le bloc de départ de
  /// l'étape n'en a pas, on rejoint le voyage.
  Widget _identity(
    BuildContext context,
    PublicationPhase phase, {
    Widget? registration,
  }) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;

    return Padding(
      padding: const EdgeInsets.all(PdlSpacing.section),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          PdlTeamLine(
            label: trip.team.name,
            imageUrl: trip.team.logoUrl,
            onTap: teamLinkOf(context, trip.team),
          ),
          const SizedBox(height: 2),
          Text(trip.name, key: keys.trip.title, style: t.screenTitle),
          const SizedBox(height: PdlSpacing.chipGap),
          Wrap(
            spacing: PdlSpacing.badgeGap,
            runSpacing: PdlSpacing.badgeGap,
            children: <Widget>[
              if (phase == PublicationPhase.finished && !trip.isCancelled)
                PdlBadge(
                  key: keys.trip.finishedBadge,
                  label: 'trips.finished'.tr(),
                  tone: PdlDerivedTones.done(c),
                )
              else
                PdlBadge(
                  label: 'status.${trip.status.toLowerCase()}'.tr(),
                  tone: Status.fromJson(trip.status).tone(c),
                ),
              PdlBadge(
                label: 'visibility.${trip.visibility.toLowerCase()}'.tr(),
                tone: Visibility.fromJson(trip.visibility).tone(c),
                icon: _visibilityIcon(trip.visibility),
              ),
              if (phase == PublicationPhase.underWay)
                PdlBadge(
                  key: keys.trip.underWayBadge,
                  label: 'teams.agenda.underWay'.tr(),
                  tone: PdlDerivedTones.underWay(c),
                  dot: true,
                ),
            ],
          ),
          ?registration,
          if (trip.tags.isNotEmpty) ...<Widget>[
            const SizedBox(height: PdlSpacing.chipGap),
            ContentTagRow(tags: trip.tags),
          ],
        ],
      ),
    );
  }

  /// Le bloc de départ du voyage, sous l'identité (BRANDING §7.8, ledgers
  /// `BRAND-8`, `MOB-134`) : boîte du jour turquoise, « Départ 08:30 » (la
  /// première étape), pastille « Aujourd'hui » / « Demain » avant le départ,
  /// la plage du voyage au format unique, la mention de fuseau sur l'heure
  /// affichée ; l'inscription à droite ; dessous, le lieu de départ de la
  /// première étape, en lien d'itinéraire (KIT §8).
  Widget? _departure(
    BuildContext context,
    WidgetRef ref,
    TripParticipationState participation,
    bool canRegister,
    PublicationPhase phase,
  ) {
    final DateTime? instant = DateTime.tryParse(trip.dateTime);
    if (instant == null) return null;
    final String zone = trip.timezone;
    final String endZone = trip.endTimezone;
    final DateTime wall = AppFormatters.toZoneTime(instant, zone);

    final String headline = 'rides.departureBlock.departs'.tr(
      namedArgs: <String, String>{'time': AppFormatters.formatTime(wall)},
    );
    // « Aujourd'hui », « Demain » : seulement avant le départ — parti, le
    // jour se lit dans la plage.
    final String? relative =
        phase != PublicationPhase.upcoming || trip.isCancelled
        ? null
        : AppFormatters.formatDepartureRelative(instant, zone, now: now);
    final String span =
        tripDaySpan(
          trip.dateTime,
          trip.endDateTime,
          timezone: zone,
          endTimezone: endZone,
          now: now,
        ) ??
        AppFormatters.formatDepartureDate(instant, zone, now: now);
    final String? mention = AppFormatters.formatZoneMention(instant, zone);
    final List<TripStageDto> stages = trip.orderedStages;
    final PlaceDetailDto? start = stages.isEmpty
        ? null
        : stages.first.startPlace;

    return PdlDepartureBlock(
      key: keys.trip.departureBlock,
      dayBox: dayBoxFor(
        wall,
        tone: PublicationType.trip.tone(context.pdl),
        now: now,
      ),
      headline: headline,
      relativeLabel: relative,
      details: <String>[span],
      zoneMention: mention == null
          ? null
          : ZoneMentionLine(instant: instant, zone: zone),
      semanticLabel: <String>[headline, ?relative, span, ?mention].join(', '),
      trailing: _registrationControl(
        context,
        ref,
        participation,
        canRegister,
        phase,
      ),
      places: <Widget>[
        if (start != null)
          PdlPlaceRow.link(
            key: keys.trip.startPlaceLink,
            kind: PdlPlaceKind.start,
            name: start.name,
            semanticLabel: 'common.directionsTo'.tr(
              namedArgs: <String, String>{'place': start.name},
            ),
            onTap: placeDirectionsUri(start) != null
                ? () => openPlaceDirections(context, start)
                : null,
            trailing: PlaceNotesButton(
              teamSlug: trip.team.slug,
              placeId: start.id,
              placeName: start.name,
              kind: PdlPlaceKind.start,
              enabled: trip.permissions.canEdit,
            ),
          ),
      ],
    );
  }

  IconData _visibilityIcon(String visibility) => switch (visibility) {
    'PUBLIC' => PdlIcons.visibilityPublic,
    'PUBLIC_UNLISTED' => PdlIcons.visibilityUnlisted,
    _ => PdlIcons.visibilityTeam,
  };

  // ── Étapes ──────────────────────────────────────────────────────────────
  /// Le résumé météo de chaque étape, par `stageId` — une seule lecture pour
  /// tout le voyage. Rien pour un voyage terminé ou annulé (sans même appeler
  /// l'API), ni tant que la météo n'est pas là ou qu'elle a échoué : la ligne
  /// est un enrichissement de la carte, pas un état à part. Une étape
  /// arrivée ([tripStagePhase] terminée) n'a pas de ligne : une prévision
  /// pour ce qui a eu lieu ne dit rien.
  Map<String, RideWeatherSummaryDto> _stageSummaries(
    WidgetRef ref,
    PublicationPhase phase,
  ) {
    if (phase == PublicationPhase.finished || trip.isCancelled) {
      return const <String, RideWeatherSummaryDto>{};
    }
    final TripWeatherDto? weather = ref
        .watch(tripWeatherProvider(tripKey))
        .value;
    if (weather == null || !tripWeatherShowsAnything(weather)) {
      return const <String, RideWeatherSummaryDto>{};
    }
    final Set<String> arrived = <String>{
      for (final TripStageDto s in trip.stages)
        if (tripStagePhase(trip, s, now: now) == PublicationPhase.finished)
          s.id,
    };
    return <String, RideWeatherSummaryDto>{
      for (final TripStageWeatherDto s in weather.stages)
        if (s.stageId != null &&
            s.summary != null &&
            !arrived.contains(s.stageId))
          s.stageId!: s.summary!,
    };
  }

  Widget _stages(
    BuildContext context,
    List<TripStageDto> stages,
    String? selected,
    ValueChanged<String> select,
    Map<String, RideWeatherSummaryDto> summaries,
  ) {
    final Map<String, int> paletteIndexes = trip.stagePaletteIndexes;
    return DetailSection(
      title: 'trips.stages'.tr(),
      count: stages.isEmpty ? null : 'trips.stageCount'.plural(stages.length),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (stages.isEmpty)
            PdlEmptyState(
              variant: PdlEmptyVariant.empty,
              icon: PdlIcons.stage,
              title: 'trips.noStageTitle'.tr(),
              message: 'trips.noStageMessage'.tr(),
            )
          else
            for (int i = 0; i < stages.length; i++)
              Padding(
                padding: EdgeInsets.only(top: i == 0 ? 0 : PdlSpacing.chipGap),
                child: StageCard(
                  key: keys.trip.stageCard(stages[i].slug),
                  stage: stages[i],
                  paletteIndex: paletteIndexes[stages[i].id],
                  weather: summaries[stages[i].id],
                  routePending: stageRoutePending(trip, stages[i], now: now),
                  selected: stages[i].id == selected,
                  onSelect: () => select(stages[i].id),
                  // Toucher une carte d'étape ouvre sa vue, sur place.
                  onTap: () => _selectView(stages[i].id),
                ),
              ),
        ],
      ),
    );
  }

  // ── Description ─────────────────────────────────────────────────────────
  /// « Description » ([title] quand celle de l'étape est aussi à l'écran) :
  /// le texte (`media.markdown`) puis les pièces jointes — un voyage peut
  /// porter un road book sans une ligne de texte.
  Widget _description({String? title}) {
    return DetailSection(
      title: title ?? 'trips.description'.tr(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (trip.media.markdown.trim().isNotEmpty)
            MarkdownContent(
              data: trip.media.markdown,
              images: trip.media.assets.images,
            ),
          MediaAttachments(attachments: trip.media.assets.attachments),
        ],
      ),
    );
  }

  /// L'étape a-t-elle une description : un texte, ou des pièces jointes ?
  bool _hasStageDescription(TripStageDto stage) =>
      stage.media.markdown.trim().isNotEmpty ||
      stage.media.assets.attachments.isNotEmpty;

  /// « Description » d'une étape ([title] quand celle du voyage est aussi à
  /// l'écran) : le texte puis les pièces jointes — une étape peut porter une
  /// trace ou un plan sans une ligne de texte.
  Widget _stageDescription(TripStageDto stage, {String? title}) {
    return DetailSection(
      title: title ?? 'trips.description'.tr(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (stage.media.markdown.trim().isNotEmpty)
            MarkdownContent(
              data: stage.media.markdown,
              images: stage.media.assets.images,
            ),
          MediaAttachments(attachments: stage.media.assets.attachments),
        ],
      ),
    );
  }
}

// ────────────────────────────────────────────────────── chargement, erreur

class _TripDetailSkeleton extends StatelessWidget {
  const _TripDetailSkeleton();

  @override
  Widget build(BuildContext context) {
    return PdlScreenScaffold(
      appBar: PdlAppBar(
        onBack: () => context.pop(),
        backSemanticLabel: 'common.back'.tr(),
      ),
      body: ListView(
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.all(PdlSpacing.section),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                const PdlSkeleton(height: 12, width: 120),
                const SizedBox(height: PdlSpacing.chipGap),
                const PdlSkeleton(height: 20, width: 220),
                const SizedBox(height: 14),
                for (int i = 0; i < 4; i++) ...<Widget>[
                  if (i > 0) const SizedBox(height: PdlSpacing.feedGap),
                  const PdlSkeleton(height: 64),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _TripDetailError extends ConsumerWidget {
  const _TripDetailError({required this.tripKey, required this.error});

  final TripKey tripKey;
  final Object error;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ApiError resolved = resolveApiError(error);

    return PdlScreenScaffold(
      appBar: PdlAppBar(
        onBack: () => context.pop(),
        backSemanticLabel: 'common.back'.tr(),
      ),
      body: Center(
        child: PdlEmptyState(
          variant: resolved.code == 'NOT_FOUND'
              ? PdlEmptyVariant.notFound
              : PdlEmptyVariant.error,
          icon: resolved.isOffline ? PdlIcons.offline : null,
          title: resolved.title ?? 'common.loadError'.tr(),
          message: resolved.message,
          actions: <Widget>[
            PdlButton(
              label: 'common.retry'.tr(),
              variant: PdlButtonVariant.outline,
              onPressed: () => ref.invalidate(tripDetailProvider(tripKey)),
            ),
            ReportProblemButton(error: error),
          ],
        ),
      ),
    );
  }
}
