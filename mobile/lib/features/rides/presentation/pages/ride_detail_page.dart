import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/rendering.dart'
    show RenderAbstractViewport, RenderSliver;
import 'package:flutter/semantics.dart' show FocusSemanticEvent;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
// `Visibility` est à la fois un widget Flutter et un enum du contrat.
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/scroll_reveal.dart';
import '../../../../core/utils/share_link.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../core/widgets/detail_stat_tiles.dart';
import '../../../../core/widgets/markdown_content.dart';
import '../../../../core/widgets/media_attachments.dart';
import '../../../../core/widgets/refresh_failure.dart';
import '../../../../core/widgets/stable_section_sliver.dart';
import '../../../../core/widgets/team_banner.dart';
import '../../../../keys.dart';
import '../../../../screenshots/screenshot_mode.dart';
import '../../../comments/data/comment_repository.dart';
import '../../../comments/presentation/widgets/comment_thread.dart';
import '../../../feedback/presentation/report_problem_button.dart';
import '../../../messaging/presentation/widgets/ride_discussion_section.dart';
import '../../../moderation/presentation/moderation_menu.dart';
import '../../../participants/providers/participant_list_provider.dart';
import '../../../participants/presentation/widgets/participants_sheet.dart';
import '../../../routes/presentation/gps_export_runner.dart';
import '../../../routes/presentation/widgets/gps_button.dart';
import '../../../routes/domain/route_climbs.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/track_key.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/climb_detail_sheet.dart';
import '../../../tags/presentation/content_tags.dart';
import '../../../teams/domain/publication_timing.dart';
import '../../../teams/providers/team_providers.dart';
import '../../domain/group_start.dart';
import '../../domain/group_title.dart';
import '../../domain/ride_climb_columns.dart';
import '../../domain/ride_weather_display.dart';
import '../../domain/ride_weather_map.dart';
import '../../domain/ride_form.dart' show practiceOf;
import '../../domain/ride_group_action.dart';
import '../../domain/ride_route_pending.dart';
import '../../domain/solo_group.dart';
import '../../providers/departure_weather_provider.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_group_selection_provider.dart';
import '../../providers/ride_registration_controller.dart';
import '../../providers/ride_stories_provider.dart';
import '../../providers/ride_weather_provider.dart';
import '../../providers/roll_call_controller.dart';
import '../widgets/choose_group_bar.dart';
import '../widgets/registration_failure_banner.dart';
import '../widgets/ride_climbs_overview.dart';
import '../widgets/ride_climbs_section.dart';
import '../widgets/ride_departure_block.dart';
import '../widgets/ride_group_bar.dart';
import '../widgets/ride_group_participants_section.dart';
import '../widgets/ride_group_route_actions.dart';
import '../widgets/ride_group_stats.dart';
import '../widgets/ride_groups_section.dart';
import '../widgets/ride_manage_menu.dart';
import '../widgets/ride_registration_control.dart';
import '../widgets/ride_route_section.dart';
import '../widgets/ride_stories_section.dart';
import '../widgets/roll_call_banners.dart';
import '../widgets/roll_call_button.dart';
import '../widgets/draft_ride_weather.dart';
import '../widgets/ride_weather_widgets.dart';
import '../widgets/weather_section.dart';

/// La valeur de `?tab=` qui ouvre la page d'une sortie sur la météo d'un
/// groupe — hors contrat, tolérée pour les liens et notifications déjà
/// émis : la page défile jusqu'à sa section Météo. Toute autre valeur
/// (`participants`, `overview`…) est ignorée.
const String kRideGroupWeatherTab = 'weather';

/// La valeur de `?vue=` qui ouvre une sortie à plusieurs groupes sur « Tous »,
/// même pour une personne inscrite — le site l'émet (`WEB-310`), l'app
/// l'honore pour un lien partagé depuis le site.
const String kRideAllGroupsView = 'tous';

/// La hauteur d'une carte de groupe jusqu'à son « Rejoindre », à la taille de
/// texte normale (la valeur du site) : il faut au moins cela au-dessus de la
/// barre du bas pour que « Choisir un groupe » s'efface (ledger `MOB-309`).
const double _kGroupCardToJoin = 140;

/// L'écran 12 — détail d'une sortie et inscription à un groupe.
///
/// Trois variantes, selon le nombre de groupes :
///
/// * **Sortie solo** (un groupe) et **sortie sans groupe** — une page qui
///   défile (ledger `MOB-134`, lot 7, KIT §8, maquettes
///   `sortie-solo-mobile-cible`, `sortie-sans-groupe-mobile-cible`) :
///   identité, bandeaux, bloc de départ, tuiles, « Parcours »,
///   « Description », « Personnes inscrites » (solo), « Météo »,
///   « Commentaires ». Une sortie solo n'a pas de page de groupe : ce détail
///   l'est (ledger `MOB-69`) — l'heure du groupe, son inscription dans le bloc
///   de départ, sa météo.
/// * **Plusieurs groupes** — une barre épinglée « Tous » + une pastille par
///   groupe ([RideGroupBar], ledger `MOB-244`, comme `WEB-310` au site)
///   choisit la vue **sur place**, sans navigation ni rechargement de la
///   carte :
///   * **« Tous »** — la même ossature (ledger `MOB-134`, lot 8, KIT §8,
///     maquettes `sortie-groupes-meme-heure-mobile-cible`,
///     `sortie-groupes-heures-differentes-mobile-cible`) : identité,
///     bandeaux, bloc de départ à l'heure de **mon** groupe, tuiles « Votre
///     groupe : B », « Parcours » de toutes les couches, « Description »,
///     « Groupes » (une carte par groupe, l'inscription sur chacune ; la
///     toucher ouvre la vue du groupe), « Météo » au départ de mon groupe,
///     « Commentaires ». Qui peut rejoindre et n'est dans aucun groupe y a
///     « Choisir un groupe » collé en bas, qui descend aux cartes
///     ([ChooseGroupBar], ledger `MOB-309`) ;
///   * **un groupe** — ce qu'était sa page à part, supprimée :
///     son bloc de départ et son inscription, sa pratique, ses tuiles, son
///     parcours en avant sur la carte de tous, « Description », ses
///     personnes, sa météo, les commentaires de la sortie.
///
///   On arrive sur le groupe où l'on participe, sinon sur « Tous » ;
///   [groupId] (le lien d'un groupe) ouvre ce groupe, [showAll] (`?vue=tous`)
///   force « Tous ». La vue est un état de la page : le retour la quitte.
///
/// **Pas de hero** : la vignette statique du tracé doublait la carte
/// interactive qui la suit, et coûtait 210 px de haut avant la première
/// information.
class RideDetailPage extends ConsumerWidget {
  const RideDetailPage({
    super.key,
    required this.teamSlug,
    required this.rideSlug,
    this.groupId,
    this.showAll = false,
    this.scrollToWeather = false,
    this.initialClimb,
    this.now,
  });

  final String teamSlug;
  final String rideSlug;

  /// Le groupe à montrer d'abord (le lien `…/groupes/{id}`) ; ignoré à moins
  /// de deux groupes. Inconnu : « Tous », sous un bandeau.
  final String? groupId;

  /// `?vue=tous` : « Tous » d'abord, même pour une personne inscrite.
  final bool showAll;

  /// `?tab=weather` ([kRideGroupWeatherTab]) : défiler jusqu'à la météo une
  /// fois la page chargée.
  final bool scrollToWeather;

  /// `?montee=N` : la feuille de cette montée (à partir de 1) du parcours de
  /// la vue, le même lien que le site (ledger `MOB-266`). Sur une sortie à
  /// plusieurs groupes il ne vaut qu'avec [groupId] — le site réécrit
  /// l'adresse nue avec le groupe —, et ne survit pas à un changement de vue.
  final int? initialClimb;

  /// Un instant, pour les tests ; maintenant sinon.
  final DateTime? now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final RideKey key = RideKey(teamSlug: teamSlug, rideSlug: rideSlug);
    final RideRegistrationState registration = ref.watch(
      rideRegistrationProvider(key),
    );

    return registration.ride.when(
      data: (RideDto ride) => _RideDetailContent(
        rideKey: key,
        ride: ride,
        groupId: groupId,
        showAll: showAll,
        scrollToWeather: scrollToWeather,
        initialClimb: initialClimb,
        now: now,
      ),
      loading: () => const _RideDetailSkeleton(),
      error: (Object error, StackTrace stack) =>
          _RideDetailError(rideKey: key, error: error),
    );
  }
}

// ─────────────────────────────────────────────────────────────── contenu

class _RideDetailContent extends ConsumerStatefulWidget {
  const _RideDetailContent({
    required this.rideKey,
    required this.ride,
    this.groupId,
    this.showAll = false,
    this.scrollToWeather = false,
    this.initialClimb,
    this.now,
  });

  final RideKey rideKey;
  final RideDto ride;
  final String? groupId;
  final bool showAll;
  final bool scrollToWeather;
  final int? initialClimb;
  final DateTime? now;

  @override
  ConsumerState<_RideDetailContent> createState() => _RideDetailContentState();
}

class _RideDetailContentState extends ConsumerState<_RideDetailContent>
    with GpsExportRunner<_RideDetailContent> {
  final ScrollController _scroll = ScrollController();

  /// L'ancre de la météo, cible du défilement « météo » (ledger `MOB-69`) :
  /// la section Météo du détail.
  final GlobalKey _weatherAnchor = GlobalKey();

  /// Un défilement vers la météo est déjà planifié pour ce cadre.
  bool _scrollScheduled = false;

  /// Captures des stores seulement : l'ancre des cartes de groupe (ou des
  /// personnes inscrites d'une sortie solo), et le défilement qui l'attend
  /// tant que la météo n'a pas sa hauteur.
  final GlobalKey _groupsAnchor = GlobalKey();
  bool _scrollToGroups = false;

  /// Les cartes de groupe sont à l'écran : « Choisir un groupe » s'efface
  /// (ledger `MOB-309`). Un notifieur, pas un `setState` : ni la page ni la
  /// carte ne se reconstruisent pendant le défilement. Vrai tant que rien n'est
  /// mesuré : le bouton ne clignote pas sur des cartes déjà à l'écran.
  final ValueNotifier<bool> _groupCardsShown = ValueNotifier<bool>(true);

  /// La section « Groupes » de « Tous », pour déplier ses cartes.
  final GlobalKey<RideGroupsSectionState> _groupsSectionKey =
      GlobalKey<RideGroupsSectionState>();

  /// La barre « Choisir un groupe », pour sa hauteur, et le titre « Groupes »,
  /// pour le focus d'accessibilité.
  final GlobalKey _chooseBarKey = GlobalKey();
  final GlobalKey _groupsHeaderKey = GlobalKey();

  /// La carte de « Parcours » : le toucher d'un point de la frise météo la
  /// remonte à l'écran, pour qu'on y voie le réticule.
  final GlobalKey _mapAnchor = GlobalKey();

  /// Le point de la frise dont le réticule est sur la carte : son `index` et
  /// sa distance. `null` : aucun.
  ({int index, double distance})? _cursor;

  /// La vue d'une sortie à plusieurs groupes (ledger `MOB-244`) : l'id du
  /// groupe montré, `null` pour « Tous ». Un état de la page, pas une route :
  /// une route recréerait la carte, et deux pages de la même sortie (un lien
  /// de groupe empile la sortie dessous) ne montrent pas la même vue.
  String? _view;

  /// Le lien ouvrait un groupe que la sortie n'a pas (ou plus) : « Tous »,
  /// sous un bandeau, jusqu'au premier choix.
  bool _unknownGroup = false;

  /// `?montee=N` n'ouvre la feuille qu'une fois, et jamais après un choix de
  /// vue : il ne survit pas à un changement de groupe (ledger `MOB-266`).
  bool _initialClimbOpened = false;

  /// `?tab=weather` : le défilement vers la météo reste à faire.
  late bool _weatherScrollPending = widget.scrollToWeather;

  /// La barre des groupes : la cible du défilement d'un changement de vue.
  final GlobalKey _barKey = GlobalKey();

  /// La section « Parcours » des deux vues : la même instance, déplacée d'une
  /// vue à l'autre, pour que la carte native ne se recrée pas.
  final GlobalKey _routeSectionKey = GlobalKey();

  RideKey get rideKey => widget.rideKey;
  RideDto get ride => widget.ride;

  /// Le groupe de la vue, `null` sur « Tous » — ou quand il a quitté la
  /// sortie depuis.
  RideGroupDto? get _viewGroup =>
      ride.groups.length > 1 ? _groupById(_view) : null;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_updateGroupCardsShown);
    // Calculée une fois : s'inscrire ne déplace pas la vue.
    if (ride.groups.length < 2) return;
    final String? asked = widget.groupId;
    if (asked != null) {
      if (_groupById(asked) != null) {
        _view = asked;
      } else {
        _unknownGroup = true;
      }
    } else if (!widget.showAll) {
      _view = ride.joinedGroup?.id;
    }
    final String? view = _view;
    if (view != null) {
      // La sélection partagée de la carte suit la vue (ledger `MOB-67`) —
      // après le cadre : Riverpod lève pendant un build.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) selectRideGroup(ref, rideKey, view);
      });
    }
  }

  @override
  void didUpdateWidget(_RideDetailContent old) {
    super.didUpdateWidget(old);
    // Un autre `?montee=N` sur la même page (un lien rouvert) ouvre sa feuille.
    if (old.initialClimb != widget.initialClimb) _initialClimbOpened = false;
  }

  @override
  void dispose() {
    _scroll.dispose();
    _groupCardsShown.dispose();
    super.dispose();
  }

  /// Le parcours que `?montee=N` désigne : celui du groupe du lien (sortie à
  /// plusieurs groupes, tant que la vue est restée sur lui), ou l'unique
  /// parcours d'une sortie solo ou sans groupe. `null` sur l'adresse nue d'une
  /// sortie à plusieurs groupes : le numéro y désignerait la montée d'un autre
  /// groupe pour toute autre personne.
  String? get _initialClimbSlug {
    if (ride.groups.length < 2) return rideClimbSlug(ride, null);
    final String? asked = widget.groupId;
    final RideGroupDto? view = _viewGroup;
    if (asked == null || view == null || view.id != asked) return null;
    return view.routeSlug;
  }

  /// Ouvre une fois la feuille de `?montee=N`, après le cadre, quand le
  /// parcours est chargé et que le numéro est dans sa liste.
  void _maybeOpenInitialClimb() {
    final int? n = widget.initialClimb;
    final String? slug = _initialClimbSlug;
    if (_initialClimbOpened || n == null || slug == null) return;
    final RouteDetailDto? route = ref
        .watch(rideRouteGeometryProvider(_climbRouteRef(slug)))
        .value;
    if (route == null) return;
    if (n < 1 || n > routeClimbRefs(route.tracks).length) return;
    _initialClimbOpened = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _showClimb(route, slug, n);
    });
  }

  RouteRef _climbRouteRef(String slug) => RouteRef(
    teamSlug: ride.team.slug,
    rideSlug: rideKey.rideSlug,
    routeSlug: slug,
  );

  void _showClimb(RouteDetailDto route, String slug, int n) => showClimbDetail(
    context,
    route: route.shown,
    number: n,
    trackKey: RouteKey(teamSlug: ride.team.slug, routeSlug: slug),
  );

  /// Une montée touchée sur « Tous » : la vue de son groupe, puis, une fois
  /// la page sur elle, la feuille de la montée (ledger `MOB-266`). La vue est
  /// un état de la page : le retour système quitte la page, comme `MOB-244`.
  void _openClimbOfGroup(RideGroupDto group, int n) {
    final String? slug = group.routeSlug;
    if (slug == null) return;
    _selectView(group.id);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final RouteDetailDto? route = ref
          .read(rideRouteGeometryProvider(_climbRouteRef(slug)))
          .value;
      if (route != null) _showClimb(route, slug, n);
    });
  }

  /// La météo se demande-t-elle ? Toujours, sauf pour une sortie annulée.
  /// Aucune règle de date ici : jusqu'à quand elle se montre est la décision
  /// du serveur, que sa réponse porte (`OUT_OF_RANGE` passé la fin du jour où
  /// la sortie se termine — ledger `API-170`, `API-183`).
  bool get _asksWeather => !ride.isCancelled;

  /// Le leg que l'écran déroule : celui du groupe d'une sortie solo, le leg
  /// unique d'une sortie sans groupe ([rideOwnLeg]) ; `null` à plusieurs
  /// groupes, où la météo est celle de mon groupe ([_multiGroupSlivers]).
  WeatherLegDto? _ownLeg(RideWeatherDto? dto) =>
      dto == null ? null : rideOwnLeg(dto, ride);

  /// Le leg du mode « Météo » de la carte : [_ownLeg], ou, à plusieurs
  /// groupes, celui du groupe où la personne est inscrite (ledger `MOB-152`).
  WeatherLegDto? _mapLeg(RideWeatherDto? dto) {
    if (ride.groups.length <= 1) return _ownLeg(dto);
    final RideGroupDto? view = _viewGroup;
    if (view != null) {
      return dto == null ? null : weatherLegOfGroup(dto.legs, view.id);
    }
    final RideGroupDto? mine = ride.joinedGroup;
    return dto == null || mine == null
        ? null
        : weatherLegOfGroup(dto.legs, mine.id);
  }

  void _maybeScrollToGroups() {
    if (!_scrollToGroups) return;
    if (_asksWeather && ref.watch(rideWeatherProvider(rideKey)).isLoading) {
      return;
    }
    _scrollToGroups = false;
    // Sous la barre épinglée des groupes (ledger `MOB-244`), pas derrière.
    void reveal() => _revealFar(_groupsAnchor);

    WidgetsBinding.instance.addPostFrameCallback((_) => reveal());
    // Le profil et le revêtement du parcours, au-dessus des cartes, arrivent
    // après la météo et repoussent les groupes vers le bas : on recadre une
    // fois qu'ils ont leur hauteur. La capture attend de toute façon des
    // images stables.
    for (final int s in <int>[2, 4]) {
      Future<void>.delayed(Duration(seconds: s), reveal);
    }
  }

  /// Défile jusqu'à la météo une fois la prévision là — sans elle, le bloc
  /// n'a pas encore sa hauteur, et l'on s'arrêterait au-dessus.
  void _maybeScrollToWeather() {
    if (_scrollScheduled || !_weatherScrollPending) return;
    final bool weatherSettled =
        !_asksWeather || !ref.watch(rideWeatherProvider(rideKey)).isLoading;
    if (!weatherSettled) return;
    _scrollScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _scrollScheduled = false;
      if (!mounted) return;
      _weatherScrollPending = false;
      _revealWeather();
      // Captures des stores seulement : les blocs au-dessus (personnes,
      // profil) arrivent après la météo et la repoussent — on recadre une
      // fois qu'ils ont leur hauteur.
      if (kScreenshotMode) {
        for (final int s in <int>[2, 4]) {
          Future<void>.delayed(Duration(seconds: s), _revealWeather);
        }
      }
    });
  }

  /// La section Météo est vers la fin de la page : pas encore posée, on saute
  /// d'abord au bas de la page pour qu'elle le soit, puis on la cale en haut.
  Future<void> _revealWeather() => _revealFar(_weatherAnchor);

  /// Appelée aussi par des minuteries : la page a pu être quittée depuis, et
  /// son `context` ne se lit plus.
  Future<void> _revealFar(GlobalKey anchor) async {
    if (!mounted) return;
    await revealFarInScroll(context, _scroll, anchor);
  }

  /// Met à jour [_groupCardsShown] d'après la boîte de [_groupsAnchor] :
  /// la section à l'écran, sous la barre épinglée des groupes, avec au moins
  /// une carte jusqu'à son « Rejoindre » au-dessus de la barre du bas. Sans
  /// barre du bas, rien à faire.
  void _updateGroupCardsShown() {
    if (!mounted || !_scroll.hasClients) return;
    final RenderObject? bar = _chooseBarKey.currentContext?.findRenderObject();
    if (bar is! RenderBox || !bar.hasSize) return;
    final RenderObject? cards = _groupsAnchor.currentContext
        ?.findRenderObject();
    if (cards is! RenderBox || !cards.attached || !cards.hasSize) {
      _groupCardsShown.value = false;
      return;
    }
    final RenderObject? pinned = _barKey.currentContext?.findRenderObject();
    final double pinnedHeight = pinned is RenderSliver
        ? pinned.geometry?.maxScrollObstructionExtent ?? 0
        : 0;
    final ScrollPosition position = _scroll.position;
    // Du bas de la barre épinglée au haut de la section : le défileur en
    // tient déjà compte.
    final double top =
        RenderAbstractViewport.of(cards).getOffsetToReveal(cards, 0).offset -
        position.pixels;
    final double room =
        position.viewportDimension - bar.size.height - pinnedHeight;
    final double needed = MediaQuery.textScalerOf(context)
        .scale(_kGroupCardToJoin);
    // Calée sous la barre épinglée, la section compte toujours comme montrée :
    // au plus grand texte, la place manque pour la hauteur à l'échelle.
    _groupCardsShown.value =
        top + cards.size.height > 0 && top <= math.max(room - needed, 0) + 0.5;
  }

  /// La même mesure après le cadre : ce qui arrive après coup — la météo, le
  /// profil — déplace les cartes sans défilement.
  void _scheduleGroupCardsUpdate() {
    WidgetsBinding.instance
      ..addPostFrameCallback((_) => _updateGroupCardsShown())
      ..ensureVisualUpdate();
  }

  /// « Choisir un groupe » : défiler jusqu'aux cartes, puis donner le focus
  /// d'accessibilité au titre « Groupes » (ledger `MOB-309`). Ni la vue, ni
  /// l'adresse, ni la sélection de la carte ne changent.
  Future<void> _goToGroups() async {
    // Le seul groupe ouvert peut être replié sous « Voir les autres groupes ».
    _groupsSectionKey.currentState?.expandIfNoJoinShown();
    await _revealFar(_groupsAnchor);
    // Le titre doit être dans l'arbre sémantique à sa nouvelle place.
    await WidgetsBinding.instance.endOfFrame;
    if (!mounted) return;
    _groupsHeaderKey.currentContext?.findRenderObject()?.sendSemanticsEvent(
      const FocusSemanticEvent(),
    );
  }

  /// Choisit la vue — un groupe, ou « Tous » ([id] `null`) — sans quitter la
  /// page (ledger `MOB-244`). Le réticule part avec l'ancien groupe.
  ///
  /// Le défilement (plan 2026-12-11-page-sortie-groupes §3) : au-dessus de la
  /// barre, la page défile jusqu'à elle ; en dessous, passer d'un groupe à
  /// l'autre ne bouge pas, entrer dans « Tous » ou en sortir y ramène — le
  /// contenu sous la barre change du tout au tout.
  void _selectView(String? id) {
    // La vue montrée, pas [_view] : un groupe parti depuis laisse un id périmé
    // derrière « Tous ».
    final String? shown = _viewGroup?.id;
    if (id == shown && !_unknownGroup) return;
    final bool viaAll = id == null || shown == null;
    _initialClimbOpened = true;
    setState(() {
      _view = id;
      _cursor = null;
      _unknownGroup = false;
    });
    if (id != null) {
      selectRideGroup(ref, rideKey, id);
    } else {
      _keepWindOnMine();
    }
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _scrollToBar(always: viaAll),
    );
  }

  /// Un calque d'un parcours choisi sur « Tous » (ledger `MOB-245`) : la vue
  /// de [group], déjà dans ce calque. La page révèle la carte, pas la barre :
  /// la personne regarde la carte qu'elle vient de recolorer (le site garde
  /// la position).
  void _openLayer(RideGroupDto group) {
    _initialClimbOpened = true;
    setState(() {
      _view = group.id;
      _cursor = null;
      _unknownGroup = false;
    });
    selectRideGroup(ref, rideKey, group.id);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) revealInScroll(context, _scroll, _mapAnchor);
    });
  }

  /// De retour sur « Tous » avec Météo ou Difficulté choisis sur la vue d'un
  /// groupe : sur « Tous », ces modes colorent **mon** groupe
  /// (`rideMapWeatherGroup`), donc la sélection — légende, profil — va à lui ;
  /// inscrite nulle part, « Tous » ne peut pas les montrer et le mode revient à
  /// la pente. Sans cela, la carte colorait mon parcours pendant que la légende
  /// et le profil restaient sur le groupe quitté, en « Pente » (recette du
  /// 2026-12-12, ledger `MOB-244`).
  void _keepWindOnMine() {
    if (!ref.read(rideMapColorModeProvider(rideKey)).usesWind) return;
    final RideGroupDto? mine = ride.joinedGroup;
    if (mine != null) {
      selectRideGroup(ref, rideKey, mine.id);
    } else {
      dropWindMode(ref, rideKey);
    }
  }

  void _scrollToBar({required bool always}) {
    if (!mounted) return;
    scrollToPinnedSliver(context, _scroll, _barKey, always: always);
  }

  /// Pose le réticule d'un point de la frise et remonte jusqu'à la carte ;
  /// le même point retouché l'ôte, sans défiler
  /// (docs/LEDGER_*.md MOB-134).
  void _toggleCursor(WeatherCheckpointDto checkpoint) {
    final bool off = _cursor?.index == checkpoint.indexField;
    setState(() {
      _cursor = off
          ? null
          : (index: checkpoint.indexField, distance: checkpoint.distance);
    });
    if (off) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) revealInScroll(context, _scroll, _mapAnchor);
    });
  }

  @override
  Widget build(BuildContext context) {
    // Ce que le backend dit de **cette** sortie (docs/LEDGER_*.md MOB-137) :
    // jamais déduit du rôle ni de la visibilité de l'équipe.
    final ContentPermissionsDto permissions = ride.permissions;
    final RideGroupDto? solo = soloGroupOf(ride);
    final bool multi = ride.groups.length > 1;
    final RideGroupDto? view = _viewGroup;
    // La sélection partagée de la carte, que la vue d'un groupe pose :
    // surveillée pour la garder vivante (`autoDispose`), même quand rien
    // d'autre ne la lit (ledger `MOB-67`).
    if (multi) ref.watch(selectedRideGroupProvider(rideKey));

    // Captures des stores seulement : la météo d'un groupe — la vue de ce
    // groupe (ledger `MOB-244`), ou le détail d'une sortie solo — défilée
    // jusqu'à sa section Météo.
    if (screenshotTakePush('rideGroupWeather')) {
      final RideGroupDto? group = multi
          ? (view ?? _groupById(resolvedRideGroupId(ref, rideKey, ride)))
          : null;
      if (solo != null || group != null) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          if (group != null) _selectView(group.id);
          setState(() => _weatherScrollPending = true);
        });
      }
    }
    _maybeScrollToWeather();
    _maybeOpenInitialClimb();
    // Captures des stores seulement : le détail cadré sur ses cartes de
    // groupe, que la météo au départ pousse sous la carte.
    if (screenshotTakePush('rideGroups')) _scrollToGroups = true;
    _maybeScrollToGroups();

    // Le mode de la carte et du profil (ledgers `MOB-94`, `MOB-105`). Écouté
    // sans reconstruire la page pour le garder vivant tant qu'elle est
    // montée : `autoDispose`, il tomberait sinon le temps d'un aller-retour
    // par une autre page.
    ref.listen(
      rideMapColorModeProvider(rideKey),
      (RouteColorBy? _, RouteColorBy _) {},
    );
    // Une prévision perdue au refetch ramène « Météo » sur la pente :
    // revenue, elle ne recolore pas le tracé sans nouveau choix (plan
    // 2026-10-24-weather-on-map §4).
    if (_asksWeather) {
      ref.listen(rideWeatherProvider(rideKey), (
        _,
        AsyncValue<RideWeatherDto> next,
      ) {
        if (!showsWindOnMap(_mapLeg(next.value))) dropWindMode(ref, rideKey);
      });
    }

    final bool offersChoice =
        multi && view == null && rideOffersGroupChoice(ride, now: widget.now);

    // La barre du haut et les slivers sont construits ici, hors du `Builder` :
    // le clavier qui monte ne les reconstruit pas, ni la carte avec eux.
    final PdlAppBar appBar = PdlAppBar(
      // Pas de titre : le corps le porte déjà en 22/700, juste dessous,
      // avec sa ligne d'équipe et ses badges. Le répéter en 17 dans la
      // barre le dit deux fois sur le même écran.
      onBack: () => context.pop(),
      backKey: keys.ride.backButton,
      backSemanticLabel: 'common.back'.tr(),
      actions: <Widget>[
        // « GPS » d'abord, comme l'en-tête du site (`DetailHeader`) :
        // GPS · Modifier · Partager · ⋯ (docs/LEDGER_*.md MOB-184).
        if (_gpsTarget(single: !multi, view: view)
            case final GpsExportTarget gps when gps.offered(watchGpsServices()))
          GpsAppBarAction(
            key: view == null ? keys.ride.gps : keys.rideGroup.gps,
            busy: gpsExporting,
            onPressed: (BuildContext button) => openGpsSheet(gps, button),
          ),
        // L'organisateur modifie d'un geste, et trouve le reste — publier,
        // annuler, supprimer, signaler — sous `⋯` (ledger `MOB-80`).
        if (permissions.canEdit && !ride.deleted)
          PdlAppBarAction(
            key: keys.rideManage.editButton,
            icon: PdlIcons.edit,
            semanticLabel: 'rides.manage.edit'.tr(),
            onPressed: () =>
                context.push(Paths.rideEdit(ride.team.slug, ride.slug)),
          ),
        PdlAppBarAction(
          icon: PdlIcons.share,
          semanticLabel: view == null
              ? 'routes.share'.tr()
              : 'rides.groupPage.share'.tr(),
          onPressed: () => _share(context, view),
        ),
        if (rideHasManageActions(ride) || ride.permissions.canReport == true)
          PdlAppBarAction(
            key: keys.ride.moreButton,
            icon: PdlIcons.more,
            semanticLabel: 'moderation.more'.tr(),
            onPressed: rideHasManageActions(ride)
                ? () => showRideManageMenu(context, ref, ride)
                : () => showDetailModerationMenu(
                    context,
                    subject: ModerationSubject(
                      teamSlug: ride.team.slug,
                      type: ReportTargetType.ride,
                      id: ride.id,
                      teamName: ride.team.name,
                    ),
                  ),
          ),
      ],
    );

    final List<Widget> slivers = <Widget>[
      // Toujours là, vide sans échec : les voisins ne changent pas de rang.
      SliverToBoxAdapter(
        key: const ValueKey<String>('rideRefreshFailureSliver'),
        child: RefreshFailureBanner(
          detail: rideDetailProvider(rideKey),
          onRetry: _refresh,
        ),
      ),
      ...(!multi
          ? _singleSlivers(solo)
          : view == null
          ? _multiGroupSlivers(context)
          : _groupSlivers(context, view)),
    ];

    final Widget page = Builder(
      builder: (BuildContext context) {
        // Clavier ouvert, pas de barre : la coquille la remonterait sur le
        // commentaire en cours de saisie (ledger `MOB-309`).
        final bool barShown =
            offersChoice && MediaQuery.viewInsetsOf(context).bottom == 0;
        if (barShown) {
          _scheduleGroupCardsUpdate();
        } else if (!offersChoice) {
          // Revenue, la barre attend sa mesure, comme à l'arrivée.
          _groupCardsShown.value = true;
        }
        return PdlScreenScaffold(
          scrollController: _scroll,
          actionBar: barShown
              ? ChooseGroupBar(
                  key: _chooseBarKey,
                  cardsShown: _groupCardsShown,
                  onPressed: _goToGroups,
                )
              : null,
          onRefresh: _refresh,
          appBar: appBar,
          slivers: slivers,
        );
      },
    );

    // Les hauteurs qui changent sans que la page se reconstruise (profil,
    // parcours) se lisent dans les mesures du défileur.
    return NotificationListener<ScrollMetricsNotification>(
      onNotification: (ScrollMetricsNotification notification) {
        if (notification.depth == 0) _scheduleGroupCardsUpdate();
        return false;
      },
      child: page,
    );
  }

  /// Le geste, tirer ou « Réessayer ». Le détail **et** la météo : la prévision
  /// vit dans son propre provider, et un rafraîchissement qui ne la reprendrait
  /// pas laisserait une carte périmée sous un détail frais. La fiche déjà lue
  /// reste, le bandeau dit l'échec ; seul un refus (403, 404) la remplace
  /// (docs/LEDGER_*.md MOB-298).
  Future<void> _refresh() {
    ref.invalidate(rideWeatherProvider(rideKey));
    ref.invalidate(departureWeatherProvider);
    ref.invalidate(rideStoriesProvider(rideKey));
    // La feuille des personnes inscrites relit sa liste à sa prochaine
    // ouverture.
    ref.invalidate(participantListProvider);
    ref.read(rollCallProvider.notifier).flushAll();
    return ref
        .read(refreshFailureProvider(rideDetailProvider(rideKey)).notifier)
        .reread();
  }

  /// Partage la sortie, ou, sur la vue d'un groupe, l'adresse de ce groupe —
  /// qui rouvre la page sur lui.
  Future<void> _share(BuildContext context, RideGroupDto? view) => view == null
      ? shareAppLink(
          context,
          title: ride.name,
          path: Paths.ride(ride.team.slug, ride.slug),
        )
      : shareAppLink(
          context,
          title: '${groupLabel(view.name)} · ${ride.name}',
          path: Paths.rideGroup(ride.team.slug, ride.slug, view.id),
        );

  /// La barre des groupes, épinglée sous l'identité (ledger `MOB-244`). La
  /// pastille cochée est celle de la vue montrée : un groupe parti depuis le
  /// rechargement laisse « Tous » cochée, pas un id qu'aucune pastille ne porte.
  Widget _bar() => RideGroupBar(
    key: _barKey,
    ride: ride,
    selectedGroupId: _viewGroup?.id,
    onSelected: _selectView,
  );

  /// Les coches du pointage en attente ou perdues (ledger `API-348`).
  Widget _rollCallNotices() => SliverToBoxAdapter(
    key: const ValueKey<String>('rideRollCallNoticesSliver'),
    child: RideRollCallBanner(ride: ride),
  );

  /// « Pointer les personnes » du groupe montré, vide hors de sa fenêtre ou
  /// sans le droit.
  Widget _rollCallButton(RideGroupDto group) => SliverToBoxAdapter(
    key: const ValueKey<String>('rideRollCallButtonSliver'),
    child: RideRollCallButton(ride: ride, group: group, now: widget.now),
  );

  /// « Après la sortie » (ledger `API-347`) : sous les bandeaux et la barre,
  /// la carte du groupe montré, ou celles de tous. Toujours un sliver, vide
  /// sans rien à dire : les voisins ne changent pas de rang.
  Widget _stories({RideGroupDto? group}) => SliverToBoxAdapter(
    key: const ValueKey<String>('rideStoriesSliver'),
    child: RideStoriesSection(
      rideKey: rideKey,
      ride: ride,
      groupId: group?.id,
      now: widget.now,
    ),
  );

  /// La section « Parcours » d'une sortie à plusieurs groupes : un sliver de
  /// clé stable et la même instance ([_routeSectionKey]) dans les deux vues —
  /// la vue native MapLibre survit au changement de vue.
  Widget _routeSliver({required Key key, required RideRouteSection section}) =>
      stableSectionSliver(
        id: 'rideRouteSectionSliver',
        key: key,
        section: section,
      );

  // ═════════════════════════════════════ sortie solo, sortie sans groupe

  /// La sortie à un seul groupe ([solo]) ou sans groupe ([solo] nul), dans
  /// l'ordre des maquettes `sortie-solo-mobile-cible` et
  /// `sortie-sans-groupe-mobile-cible` (KIT §8).
  List<Widget> _singleSlivers(RideGroupDto? solo) {
    final RideRegistrationState registration = ref.watch(
      rideRegistrationProvider(rideKey),
    );
    final bool asksWeather = _asksWeather;
    final AsyncValue<RideWeatherDto>? weatherState = shownRideWeather(
      asksWeather ? ref.watch(rideWeatherProvider(rideKey)) : null,
    );
    final RideWeatherDto? weather = weatherState?.value;
    final WeatherLegDto? leg = _ownLeg(weather);
    final UnitSystem units = ref.watch(unitSystemProvider);
    final List<DetailStatTile> tiles = solo == null
        ? rideStatTiles(ride, units)
        : rideGroupStatTiles(solo, units);
    final bool showsRoute = RideRouteSection.shows(ride);
    // Le réticule ne vaut que sur une carte à dessiner et une frise prévue.
    final bool cursorEnabled = showsRoute && showsWindOnMap(leg);
    final bool hasDescription =
        ride.media.markdown.trim().isNotEmpty ||
        ride.media.assets.attachments.isNotEmpty;

    EdgeInsets block({double top = PdlSpacing.section}) =>
        EdgeInsets.fromLTRB(PdlSpacing.section, top, PdlSpacing.section, 0);

    return <Widget>[
      SliverToBoxAdapter(child: _identity(context, single: true)),
      ..._banners(),
      _rollCallNotices(),
      _stories(),
      // Les échecs d'inscription, juste au-dessus du bouton qui les cause :
      // persistants, ils nomment le groupe et portent l'action qui résout
      // l'exclusivité.
      if (solo != null && registration.failure != null)
        SliverPadding(
          padding: block(top: 0).copyWith(bottom: PdlSpacing.section),
          sliver: SliverToBoxAdapter(
            child: registrationFailureBanner(
              registration.failure!,
              ref.read(rideRegistrationProvider(rideKey).notifier),
              onViewTeam: teamLinkOf(context, ride.team),
            ),
          ),
        ),
      SliverPadding(
        padding: block(top: 0),
        sliver: SliverToBoxAdapter(
          child: RideDepartureBlock(
            key: keys.ride.departureBlock,
            ride: ride,
            // L'heure **du groupe** : une seule heure sur tout l'écran
            // (SYNTHESE §6.1). Sans groupe, celle de la sortie.
            group: solo,
            arrival: solo == null
                ? null
                : rideGroupArrivalLine(ride, solo, leg),
            trailing:
                solo != null &&
                    RideRegistrationControl.shows(
                      ref,
                      ride,
                      solo,
                      now: widget.now,
                    )
                ? RideRegistrationControl(
                    rideKey: rideKey,
                    ride: ride,
                    group: solo,
                    now: widget.now,
                  )
                : null,
            places: ridePlaceLinks(context, ride),
            footnote: solo == null ? 'rides.departureBlock.noGroup'.tr() : null,
            now: widget.now,
          ),
        ),
      ),
      if (solo != null) _rollCallButton(solo),
      // La pratique du groupe d'une sortie solo, à la place qu'elle a sur la
      // vue d'un groupe : une sortie solo n'en a pas, ce détail en tient lieu
      // (ledger `MOB-199`, vu en recette iOS).
      if (practiceOf(solo?.practice) case final Practice practice)
        SliverPadding(
          padding: block(top: PdlSpacing.chipGap),
          sliver: SliverToBoxAdapter(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: PdlBadge(
                key: keys.ride.groupPracticeBadge(solo!.id),
                label: AppFormatters.practiceName(practice.json!),
                tone: practice.tone(context.pdl),
              ),
            ),
          ),
        ),
      if (tiles.isNotEmpty)
        SliverPadding(
          padding: block(top: PdlSpacing.chipGap),
          sliver: SliverToBoxAdapter(
            child: DetailStatTiles(key: keys.ride.statTiles, tiles: tiles),
          ),
        ),
      if (showsRoute)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.ride.routeSection,
            child: RideRouteSection(
              rideKey: rideKey,
              ride: ride,
              group: solo,
              weatherLeg: leg,
              weatherAttribution: weather?.attribution,
              cursorDistance: cursorEnabled ? _cursor?.distance : null,
              colorByKey: keys.ride.mapColorBy,
              mapKey: _mapAnchor,
            ),
          ),
        ),
      // Une sortie solo n'a pas de page de groupe : c'est ici qu'elle dit que son
      // parcours est attendu (docs/LEDGER_*.md WEB-253).
      if (solo != null && groupRoutePending(ride, solo))
        SliverPadding(
          padding: block(),
          sliver: SliverToBoxAdapter(
            child: Text(
              'rides.routeUpcoming'.tr(),
              key: keys.ride.routePending,
              style: context.pdlText.sub.copyWith(
                color: context.pdl.textDimmed,
              ),
            ),
          ),
        ),
      if (hasDescription)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.ride.descriptionSection,
            child: _descriptionSection(),
          ),
        ),
      if (solo != null)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: _groupsAnchor,
            child: KeyedSubtree(
              key: keys.ride.participantsSection,
              child: RideGroupParticipantsSection(
                rideKey: rideKey,
                ride: ride,
                group: solo,
                now: widget.now,
              ),
            ),
          ),
        ),
      SliverToBoxAdapter(
        child: RideClimbsSection(
          rideKey: rideKey,
          ride: ride,
          padding: block(top: PdlSpacing.chipGap),
        ),
      ),
      if (DraftRideWeather.shows(ride))
        SliverToBoxAdapter(child: DraftRideWeather(ride: ride))
      else if (weatherState != null)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: _weatherAnchor,
            child: KeyedSubtree(
              key: keys.ride.weatherBlock,
              child: _weatherSection(
                solo,
                weatherState,
                leg,
                cursorEnabled: cursorEnabled,
              ),
            ),
          ),
        ),
      ?_discussion(),
      const SliverToBoxAdapter(child: SizedBox(height: PdlSpacing.section)),
    ];
  }

  /// « Description » : le texte (`media.markdown`) puis les pièces jointes.
  Widget _descriptionSection() {
    final List<AssetDto> attachments = ride.media.assets.attachments;
    return DetailSection(
      title: 'rides.description'.tr(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (ride.media.markdown.trim().isNotEmpty)
            MarkdownContent(
              data: ride.media.markdown,
              images: ride.media.assets.images,
            ),
          MediaAttachments(attachments: attachments),
        ],
      ),
    );
  }

  /// La section Météo, repliée : les commentaires la suivent. Le départ est
  /// celui du leg quand il le porte (le rendez-vous à l'heure du groupe, API
  /// 13.5.0), sinon celui de la sortie. [group] : le groupe de la sortie
  /// solo, ou le mien à plusieurs groupes ([departureOnly] : ni vent ni
  /// frise).
  Widget _weatherSection(
    RideGroupDto? group,
    AsyncValue<RideWeatherDto> state,
    WeatherLegDto? leg, {
    required bool cursorEnabled,
    bool departureOnly = false,
    Key? loadingKey,
  }) {
    void retry() => ref.invalidate(rideWeatherProvider(rideKey));
    return state.when(
      loading: () => Padding(
        padding: const EdgeInsets.fromLTRB(
          PdlSpacing.section,
          PdlSpacing.detailSectionGap,
          PdlSpacing.section,
          0,
        ),
        child: PdlSkeleton(
          key: loadingKey ?? keys.ride.weatherLoading,
          height: 120,
          borderRadius: PdlRadii.cardAll,
        ),
      ),
      // Un échec réseau se lit comme `UNAVAILABLE` : « Réessayer » suffit.
      error: (Object _, StackTrace _) => WeatherSection(
        view: RideWeatherView.unavailable,
        timezone: ride.timezone,
        onRetry: retry,
      ),
      data: (RideWeatherDto dto) => WeatherSection(
        view: rideWeatherViewOf(
          dto.status,
          canSeeNoLocation: watchCanSeeWeatherNoLocation(ref, ride.team.slug),
        ),
        timezone: ride.timezone,
        departure: dto.departure,
        departureAt: rideFirstDeparture(
          ride.dateTime,
          rideGroupStarts(ride.groups, ride.groupSummaries),
        ),
        groupStartAt: group?.startAt,
        leg: leg,
        departureOnly: departureOnly,
        attribution: dto.attribution,
        fetchedAt: dto.fetchedAt == null
            ? null
            : DateTime.tryParse(dto.fetchedAt!),
        availableFrom: dto.availableFrom == null
            ? null
            : DateTime.tryParse(dto.availableFrom!),
        collapsed: true,
        // Sans groupe, la vitesse par défaut n'est le fait de personne.
        speedDefaultKey: group == null
            ? 'rides.weather.legSpeedDefaultRide'
            : 'rides.weather.legSpeedDefault',
        onRetry: retry,
        onCheckpointTap: cursorEnabled ? _toggleCursor : null,
        selectedCheckpoint: cursorEnabled ? _cursor?.index : null,
      ),
    );
  }

  // ═══════════════════════════════════════════════════ plusieurs groupes

  /// La sortie à plusieurs groupes, dans l'ordre des maquettes
  /// `sortie-groupes-meme-heure-mobile-cible` et
  /// `sortie-groupes-heures-differentes-mobile-cible` (KIT §8, ledger
  /// `MOB-134`, lot 8). Inscrite dans un groupe ([RideDto.joinedGroup]),
  /// l'écran parle de lui : son heure en gros, ses tuiles, sa météo au départ.
  List<Widget> _multiGroupSlivers(BuildContext context) {
    final bool canSeeNames = ride.permissions.canSeeParticipants ?? false;
    final RideGroupDto? mine = ride.joinedGroup;
    // La sélection est initialisée sur *mon* groupe quand j'en ai un : c'est
    // celui qu'on veut voir en premier sur la carte comme dans le profil.
    final String? selected = resolvedRideGroupId(ref, rideKey, ride);
    // La sélection de l'écran est un **parcours** : celui du groupe
    // sélectionné, ou le parcours principal touché sur la carte quand aucun
    // groupe ne le roule — aucune carte de groupe ne s'allume alors.
    final bool routeOnly =
        ref.watch(selectedRideRouteOverrideProvider(rideKey)) != null;
    final String? selectedRoute = resolvedRideRouteSlug(ref, rideKey, ride);
    final AsyncValue<RideWeatherDto>? weatherState = shownRideWeather(
      _asksWeather ? ref.watch(rideWeatherProvider(rideKey)) : null,
    );
    final RideWeatherDto? weather = weatherState?.value;
    // La météo au départ de mon groupe (`WeatherLegDto.departure`, ledger
    // `API-169`) ; inscrite nulle part, celle de la sortie.
    final WeatherLegDto? myLeg = mine == null || weather == null
        ? null
        : weatherLegOfGroup(weather.legs, mine.id);
    final List<DetailStatTile> tiles = mine == null
        ? const <DetailStatTile>[]
        : rideGroupStatTiles(mine, ref.watch(unitSystemProvider));
    final bool showsRoute = RideRouteSection.shows(ride);
    final bool hasDescription =
        ride.media.markdown.trim().isNotEmpty ||
        ride.media.assets.attachments.isNotEmpty;

    EdgeInsets block({double top = PdlSpacing.section}) =>
        EdgeInsets.fromLTRB(PdlSpacing.section, top, PdlSpacing.section, 0);

    return <Widget>[
      SliverToBoxAdapter(child: _identity(context, single: false)),
      ..._banners(),
      if (_unknownGroup)
        SliverPadding(
          padding: block(top: 0).copyWith(bottom: PdlSpacing.section),
          sliver: SliverToBoxAdapter(
            child: PdlBanner(
              key: keys.rideGroup.notFound,
              tone: PdlBannerTone.warn,
              title: 'rides.groupPage.notFoundTitle'.tr(),
              message: 'rides.groupPage.notFoundMessage'.tr(),
            ),
          ),
        ),
      _rollCallNotices(),
      _bar(),
      _stories(),
      SliverPadding(
        padding: block(),
        sliver: SliverToBoxAdapter(
          child: RideDepartureBlock(
            key: keys.ride.departureBlock,
            ride: ride,
            // Mon heure en gros, puis « Groupe B · premier départ 09:00 »
            // quand elle n'est pas celle de la sortie. Ni inscription — elle
            // se fait par groupe — ni arrivée estimée.
            group: mine,
            firstDeparture: true,
            places: ridePlaceLinks(context, ride),
            now: widget.now,
          ),
        ),
      ),
      if (tiles.isNotEmpty)
        SliverPadding(
          padding: block(top: PdlSpacing.chipGap),
          sliver: SliverToBoxAdapter(
            child: DetailStatTiles(
              key: keys.ride.statTiles,
              heading: 'rides.departureBlock.yourGroupTitle'.tr(
                namedArgs: <String, String>{'group': mine!.name},
              ),
              tiles: tiles,
            ),
          ),
        ),
      if (showsRoute)
        _routeSliver(
          key: keys.ride.routeSection,
          section: RideRouteSection(
            key: _routeSectionKey,
            rideKey: rideKey,
            ride: ride,
            group: routeOnly ? null : _groupById(selected),
            // Le vent de **mon** groupe sur la carte (ledger `MOB-152`),
            // quel que soit le groupe sélectionné.
            weatherLeg: myLeg,
            weatherAttribution: weather?.attribution,
            actions: false,
            profileTitle: 'rides.selectedGroupProfile'.tr(),
            colorByKey: keys.ride.mapColorBy,
            mapKey: _mapAnchor,
            // Pente ou Revêtement ouvre un groupe dans ce calque (ledger
            // `MOB-245`).
            onOpenLayer: (RideGroupDto g, RouteColorBy _) => _openLayer(g),
          ),
        ),
      if (hasDescription)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.ride.descriptionSection,
            child: _descriptionSection(),
          ),
        ),
      SliverToBoxAdapter(
        child: KeyedSubtree(
          key: _groupsAnchor,
          child: RideGroupsSection(
            key: _groupsSectionKey,
            headerKey: _groupsHeaderKey,
            rideKey: rideKey,
            ride: ride,
            selectedRouteSlug: selectedRoute,
            weather: weather,
            onSelect: (String id) => selectRideGroup(ref, rideKey, id),
            // Toucher une carte de groupe ouvre sa vue, sur place.
            onOpenGroup: (RideGroupDto g) => _selectView(g.id),
            onShowParticipants: canSeeNames
                ? (RideGroupDto g) => ParticipantsSheet.open(context, ride, g)
                : null,
            onShowRideParticipants: canSeeNames
                ? () => ParticipantsSheet.openRide(context, ride)
                : null,
            onViewTeam: teamLinkOf(context, ride.team),
            now: widget.now,
          ),
        ),
      ),
      // Les montées de chaque parcours, avant la météo (ledger `MOB-266`).
      SliverToBoxAdapter(
        child: RideClimbsOverview(
          rideKey: rideKey,
          ride: ride,
          onOpen: _openClimbOfGroup,
        ),
      ),
      if (DraftRideWeather.shows(ride))
        SliverToBoxAdapter(child: DraftRideWeather(ride: ride))
      else if (weatherState != null)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: _weatherAnchor,
            child: KeyedSubtree(
              key: keys.ride.weatherBlock,
              child: _weatherSection(
                mine,
                weatherState,
                myLeg,
                cursorEnabled: false,
                departureOnly: true,
              ),
            ),
          ),
        ),
      ?_discussion(),
      const SliverToBoxAdapter(child: SizedBox(height: PdlSpacing.section)),
    ];
  }

  // ═══════════════════════════════════════════ plusieurs groupes, un groupe

  /// La vue d'un groupe (ledger `MOB-244`) : ce qu'était sa page, dans l'ordre
  /// de la sortie solo (KIT §8) — identité, bandeaux, barre, échec
  /// d'inscription, son départ et son inscription, sa pratique, ses tuiles,
  /// « Parcours » (le sien en avant sur la carte de tous), « Parcours à
  /// venir », « Description », ses personnes, sa météo, les commentaires de
  /// la sortie. Les blocs gardent les clés `keys.rideGroup.*`.
  List<Widget> _groupSlivers(BuildContext context, RideGroupDto group) {
    final RideRegistrationState registration = ref.watch(
      rideRegistrationProvider(rideKey),
    );
    final AsyncValue<RideWeatherDto>? weatherState = shownRideWeather(
      _asksWeather ? ref.watch(rideWeatherProvider(rideKey)) : null,
    );
    final RideWeatherDto? weather = weatherState?.value;
    final WeatherLegDto? leg = weather == null
        ? null
        : weatherLegOfGroup(weather.legs, group.id);
    final List<DetailStatTile> tiles = rideGroupStatTiles(
      group,
      ref.watch(unitSystemProvider),
    );
    final bool showsRoute = RideRouteSection.shows(ride, focusGroup: group);
    // Le réticule ne vaut que sur une carte à dessiner et une frise prévue.
    final bool cursorEnabled = showsRoute && showsWindOnMap(leg);
    final bool hasDescription =
        ride.media.markdown.trim().isNotEmpty ||
        ride.media.assets.attachments.isNotEmpty;

    EdgeInsets block({double top = PdlSpacing.section}) =>
        EdgeInsets.fromLTRB(PdlSpacing.section, top, PdlSpacing.section, 0);

    return <Widget>[
      SliverToBoxAdapter(child: _identity(context, single: false)),
      ..._banners(),
      _rollCallNotices(),
      _bar(),
      _stories(group: group),
      // Les échecs d'inscription, juste au-dessus du bouton qui les cause.
      if (registration.failure != null)
        SliverPadding(
          padding: block(),
          sliver: SliverToBoxAdapter(
            child: registrationFailureBanner(
              registration.failure!,
              ref.read(rideRegistrationProvider(rideKey).notifier),
              onViewTeam: teamLinkOf(context, ride.team),
            ),
          ),
        ),
      SliverPadding(
        padding: block(),
        sliver: SliverToBoxAdapter(
          child: RideDepartureBlock(
            key: keys.rideGroup.departureBlock,
            ride: ride,
            group: group,
            arrival: rideGroupArrivalLine(ride, group, leg),
            trailing:
                RideRegistrationControl.shows(ref, ride, group, now: widget.now)
                ? RideRegistrationControl(
                    rideKey: rideKey,
                    ride: ride,
                    group: group,
                    now: widget.now,
                  )
                : null,
            // « Changer pour <groupe> » est trop long pour la droite de
            // l'heure : il passe dessous (ledger `MOB-175`).
            trailingBelow:
                RideRegistrationControl.actionOf(
                  ref,
                  ride,
                  group,
                  now: widget.now,
                ) ==
                RideGroupAction.switchTo,
            places: ridePlaceLinks(context, ride),
            now: widget.now,
          ),
        ),
      ),
      _rollCallButton(group),
      // La pratique du groupe, quand il en porte une (ledger `MOB-199`).
      if (practiceOf(group.practice) case final Practice practice)
        SliverPadding(
          padding: block(top: PdlSpacing.chipGap),
          sliver: SliverToBoxAdapter(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: PdlBadge(
                key: keys.rideGroup.practiceBadge,
                label: AppFormatters.practiceName(practice.json!),
                tone: practice.tone(context.pdl),
              ),
            ),
          ),
        ),
      if (tiles.isNotEmpty)
        SliverPadding(
          padding: block(top: PdlSpacing.chipGap),
          sliver: SliverToBoxAdapter(
            child: DetailStatTiles(key: keys.rideGroup.statTiles, tiles: tiles),
          ),
        ),
      if (showsRoute)
        _routeSliver(
          key: keys.rideGroup.routeSection,
          section: RideRouteSection(
            key: _routeSectionKey,
            rideKey: rideKey,
            ride: ride,
            group: group,
            focusGroup: group,
            onGroupTapped: (RideGroupDto g) => _selectView(g.id),
            weatherLeg: leg,
            weatherAttribution: weather?.attribution,
            cursorDistance: cursorEnabled ? _cursor?.distance : null,
            colorByKey: keys.rideGroup.mapColorBy,
            mapKey: _mapAnchor,
          ),
        ),
      if (groupRoutePending(ride, group))
        SliverPadding(
          padding: block(),
          sliver: SliverToBoxAdapter(
            child: Text(
              'rides.routeUpcoming'.tr(),
              key: keys.rideGroup.routePending,
              style: context.pdlText.sub.copyWith(
                color: context.pdl.textDimmed,
              ),
            ),
          ),
        ),
      if (hasDescription)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.ride.descriptionSection,
            child: _descriptionSection(),
          ),
        ),
      SliverToBoxAdapter(
        child: KeyedSubtree(
          key: _groupsAnchor,
          child: KeyedSubtree(
            key: keys.rideGroup.participantsSection,
            child: RideGroupParticipantsSection(
              rideKey: rideKey,
              ride: ride,
              group: group,
              now: widget.now,
            ),
          ),
        ),
      ),
      SliverToBoxAdapter(
        child: RideClimbsSection(
          rideKey: rideKey,
          ride: ride,
          focusGroup: group,
          padding: block(top: PdlSpacing.chipGap),
        ),
      ),
      // Celle d'une sortie publiée, repliée comme sur la sortie solo : les
      // commentaires la suivent.
      if (DraftRideWeather.shows(ride))
        SliverToBoxAdapter(child: DraftRideWeather(ride: ride))
      else if (weatherState != null)
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: _weatherAnchor,
            child: KeyedSubtree(
              key: keys.rideGroup.weatherSection,
              child: _weatherSection(
                group,
                weatherState,
                leg,
                cursorEnabled: cursorEnabled,
                loadingKey: keys.rideGroup.weatherLoading,
              ),
            ),
          ),
        ),
      ?_discussion(group: group),
      const SliverToBoxAdapter(child: SizedBox(height: PdlSpacing.section)),
    ];
  }

  // ═══════════════════════════════════════════════════════ blocs communs

  // ── Identité ────────────────────────────────────────────────────────────
  /// La ligne d'équipe, le titre, les badges, les tags.
  ///
  /// Les badges disent où en est la sortie, par sa phase (`ridePhase`,
  /// SYNTHESE §6.2) : « Terminée » à la place du statut une fois arrivée,
  /// « En cours » après la visibilité entre le départ et l'arrivée. [single]
  /// — sortie solo ou sans groupe — omet « Inscrit · groupe » : le badge
  /// « J'y vais » du bloc de départ le dit déjà.
  Widget _identity(BuildContext context, {required bool single}) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final RideGroupDto? mine = single ? null : ride.joinedGroup;
    // Le départ du groupe de la personne, comme au site (ledger `WEB-374`) ;
    // `single` n'y change rien : c'est une affaire d'affichage.
    final PublicationPhase phase = ridePhase(
      ride,
      joined: ride.joinedGroup,
      now: widget.now,
    );

    return Padding(
      padding: const EdgeInsets.all(PdlSpacing.section),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          // Le logo d'équipe quand elle en a un (`TeamPublicationDto.logoUrl`,
          // API 5.8.0), sinon les initiales teintées.
          PdlTeamLine(
            key: keys.ride.teamLine,
            label: ride.team.name,
            imageUrl: ride.team.logoUrl,
            // Pas de lien vers une équipe que l'appelant ne peut pas
            // consulter (`team.accessible`, docs/LEDGER_*.md MOB-137).
            onTap: teamLinkOf(context, ride.team),
          ),
          const SizedBox(height: 2),
          Text(ride.name, key: keys.ride.title, style: t.screenTitle),
          const SizedBox(height: PdlSpacing.chipGap),
          Wrap(
            spacing: PdlSpacing.badgeGap,
            runSpacing: PdlSpacing.badgeGap,
            children: <Widget>[
              if (phase == PublicationPhase.finished && !ride.isCancelled)
                PdlBadge(
                  key: keys.ride.finishedBadge,
                  label: 'rides.finished'.tr(),
                  tone: PdlDerivedTones.done(c),
                )
              else
                PdlBadge(
                  label: 'status.${ride.status.toLowerCase()}'.tr(),
                  tone: Status.fromJson(ride.status).tone(c),
                ),
              PdlBadge(
                label: 'visibility.${ride.visibility.toLowerCase()}'.tr(),
                tone: Visibility.fromJson(ride.visibility).tone(c),
                icon: _visibilityIcon(ride.visibility),
              ),
              if (phase == PublicationPhase.underWay)
                PdlBadge(
                  key: keys.ride.underWayBadge,
                  label: 'teams.agenda.underWay'.tr(),
                  tone: PdlDerivedTones.underWay(c),
                  dot: true,
                ),
              if (mine != null)
                PdlBadge(
                  label: 'rides.registeredIn'.tr(
                    namedArgs: <String, String>{'group': groupLabel(mine.name)},
                  ),
                  tone: PdlDerivedTones.registered(c),
                  icon: PdlIcons.check,
                ),
            ],
          ),
          // Tous les tags sur la fiche, sous les badges : ceux-ci disent où en
          // est la sortie, les tags de quoi elle parle (ledger `MOB-39`).
          if (ride.tags.isNotEmpty) ...<Widget>[
            const SizedBox(height: PdlSpacing.chipGap),
            ContentTagRow(tags: ride.tags),
          ],
          // L'issue d'un export lancé du « GPS » de la barre.
          ...gpsExportBanners(gapBefore: true),
        ],
      ),
    );
  }

  /// La cible du « GPS » de la barre (docs/LEDGER_*.md MOB-184, WEB-286, la
  /// même règle qu'au site). Une sortie à un seul groupe est aussi la page de
  /// ce groupe : dès qu'il a un parcours, inscription ou pas, même terminée.
  /// Avec plusieurs groupes, celui où l'on roule, sortie ni annulée ni
  /// terminée ([rideGroupCardOffersGps]) : sans inscription, on ne saurait
  /// quel parcours envoyer. Rien sur une sortie sans groupe. Sur une sortie à plusieurs groupes, la feuille nomme le groupe
  /// (« Groupe B · 82 km ») ; sinon la sortie.
  ///
  /// Sur la vue d'un groupe ([view], ledger `MOB-244`), le parcours de ce
  /// groupe, inscription ou pas, même terminée — la règle de sa page d'avant
  /// et du site (`WEB-203`).
  GpsExportTarget? _gpsTarget({required bool single, RideGroupDto? view}) {
    final RideGroupDto? target =
        view ??
        ride.groups
            .where(
              (RideGroupDto g) =>
                  single || rideGroupCardOffersGps(ride, g, now: widget.now),
            )
            .firstOrNull;
    final String? routeSlug = target?.routeSlug;
    if (target == null || routeSlug == null) return null;
    // Les parcours sont déjà chargés en lot pour la carte : leurs fichiers
    // GPX/FIT viennent de là, sans appel de plus.
    final RouteDetailDto? route = ref
        .watch(
          rideRouteGeometryProvider(
            RouteRef(
              teamSlug: ride.team.slug,
              rideSlug: rideKey.rideSlug,
              routeSlug: routeSlug,
            ),
          ),
        )
        .value;
    return gpsTargetOfGroup(
      subtitle: single
          ? ride.name
          : gpsSubtitleOfGroup(target, ref.watch(unitSystemProvider)),
      teamSlug: ride.team.slug,
      routeSlug: routeSlug,
      route: route,
      syncStatuses: target.gpsSyncStatuses,
    );
  }

  IconData _visibilityIcon(String visibility) => switch (visibility) {
    'PUBLIC' => PdlIcons.visibilityPublic,
    'PUBLIC_UNLISTED' => PdlIcons.visibilityUnlisted,
    _ => PdlIcons.visibilityTeam,
  };

  // ── Bandeaux : supprimée, annulée, non-membre ───────────────────────────
  List<Widget> _banners() {
    // Ni inscription ni noms pour qui n'est pas membre (`canComment`,
    // membre ou administrateur de la plateforme) : le bandeau le dit. Une
    // équipe que l'appelant ne peut pas consulter (privée, sortie lue par
    // lien) n'offre pas de lien vers elle, et le bandeau dit pourquoi.
    final bool notMember = ride.permissions.canComment != true;
    final VoidCallback? viewTeam = teamLinkOf(context, ride.team);
    return <Widget>[
      if (ride.deleted)
        SliverToBoxAdapter(
          child: PdlBanner(
            key: keys.rideManage.deletedBanner,
            tone: PdlBannerTone.warn,
            icon: PdlIcons.delete,
            message: 'rides.manage.deletedBanner'.tr(),
            fullBleed: true,
          ),
        ),
      if (ride.isCancelled)
        SliverToBoxAdapter(
          child: PdlBanner(
            key: keys.ride.cancelledBanner,
            tone: PdlBannerTone.danger,
            icon: PdlIcons.cancelled,
            title: 'rides.cancelledTitle'.tr(),
            message: 'rides.cancelledMessage'.tr(),
            fullBleed: true,
          ),
        ),
      if (notMember)
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: PdlBanner(
              key: keys.ride.notMemberBanner,
              tone: PdlBannerTone.warn,
              message: viewTeam == null
                  ? 'rides.privateTeamBanner'.tr()
                  : 'rides.notMemberBanner'.tr(),
              action: viewTeam == null
                  ? null
                  : PdlButton(
                      key: keys.ride.viewTeamButton,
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

  // ── Commentaires ────────────────────────────────────────────────────────
  /// La discussion de la sortie là où l'équipe a la messagerie, sinon ses
  /// commentaires (ledger `MSG-2`) — et ni l'une ni les autres tant qu'on ne
  /// le sait pas : un fil de commentaires qui se change en discussion sous les
  /// yeux ferait perdre ce qu'on y écrit.
  Widget? _discussion({RideGroupDto? group}) {
    // `commentCount` absent signifie « vous n'avez pas le droit de lire les
    // commentaires » — un non-membre n'est même pas informé qu'il y en a
    // zéro. On ne monte donc pas le fil.
    if (ride.commentCount == null) return null;
    final AsyncValue<List<TeamDetailDto>> teams = ref.watch(myTeamsProvider);
    if (!teams.hasValue && !teams.hasError) return null;
    final bool messaging =
        teams.value?.any(
          (TeamDetailDto t) => t.slug == ride.team.slug && t.messagingEnabled,
        ) ??
        false;
    if (messaging) {
      return SliverToBoxAdapter(
        child: RideDiscussionSection(
          rideKey: rideKey,
          group: group,
          joinAction:
              group != null &&
                  RideRegistrationControl.shows(
                    ref,
                    ride,
                    group,
                    now: widget.now,
                  )
              ? RideRegistrationControl(
                  rideKey: rideKey,
                  ride: ride,
                  group: group,
                  now: widget.now,
                )
              : null,
        ),
      );
    }
    return SliverPadding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        PdlSpacing.detailSectionGap,
        PdlSpacing.section,
        0,
      ),
      sliver: SliverToBoxAdapter(
        child: KeyedSubtree(
          key: keys.ride.commentsSection,
          child: CommentThread(
            target: CommentTarget(
              entity: CommentEntity.ride,
              teamSlug: ride.team.slug,
              slug: ride.slug,
            ),
            canComment: ride.permissions.canComment ?? false,
            countAtEnd: true,
          ),
        ),
      ),
    );
  }

  RideGroupDto? _groupById(String? id) {
    if (id == null) return null;
    for (final RideGroupDto g in ride.groups) {
      if (g.id == id) return g;
    }
    return null;
  }
}

// ────────────────────────────────────────────────────── chargement, erreur

/// Squelette **structuré** : les blocs de la page, pas un rond qui tourne.
///
/// Le brief §5 en demande cinq sur une liste ; sur un détail, ce sont les
/// blocs réels qui se dessinent en gris, ce qui annonce la forme de la page.
class _RideDetailSkeleton extends StatelessWidget {
  const _RideDetailSkeleton();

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
                for (int i = 0; i < 3; i++) ...<Widget>[
                  if (i > 0) const SizedBox(height: PdlSpacing.feedGap),
                  const PdlSkeleton(height: 60),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _RideDetailError extends ConsumerWidget {
  const _RideDetailError({required this.rideKey, required this.error});

  final RideKey rideKey;
  final Object error;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ApiError resolved = resolveApiError(error);
    final bool notFound = resolved.code == 'NOT_FOUND';

    return PdlScreenScaffold(
      appBar: PdlAppBar(
        onBack: () => context.pop(),
        backSemanticLabel: 'common.back'.tr(),
      ),
      body: Center(
        child: PdlEmptyState(
          key: keys.ride.loadError,
          variant: notFound ? PdlEmptyVariant.notFound : PdlEmptyVariant.error,
          icon: resolved.isOffline ? PdlIcons.offline : null,
          title: resolved.title ?? 'common.loadError'.tr(),
          message: resolved.message,
          actions: <Widget>[
            PdlButton(
              key: keys.ride.loadErrorRetryButton,
              label: 'common.retry'.tr(),
              variant: PdlButtonVariant.outline,
              onPressed: () => ref.invalidate(rideDetailProvider(rideKey)),
            ),
            ReportProblemButton(error: error),
          ],
        ),
      ),
    );
  }
}
