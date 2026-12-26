import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/utils/card_header_image.dart';
import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/config/config_provider.dart';
import '../../../../core/lists/create_split_button.dart';
import '../../../../core/lists/list_scope.dart';
import '../../../../core/lists/list_states.dart';
import '../../../../core/lists/list_toolbar.dart';
import '../../../../core/pagination/pagination.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../keys.dart';
import '../../../gpxtools/presentation/widgets/gpx_tools_hub.dart';
import '../../../tags/presentation/tag_filter.dart';
import '../../../teams/providers/team_permission_providers.dart';
import '../../../teams/providers/team_change.dart';
import '../../../teams/providers/team_providers.dart';
import '../../domain/route_filter_labels.dart';
import '../../domain/route_filters.dart';
import '../../providers/explorer_tab_provider.dart';
import '../../providers/route_count_provider.dart';
import '../../providers/route_editor_providers.dart';
import '../../providers/route_list_provider.dart';
import '../../providers/route_tags_provider.dart';
import '../../providers/routes_map_style_provider.dart';
import '../route_create_actions.dart';
import '../widgets/compact_route_row.dart';
import '../widgets/route_card.dart';
import '../widgets/route_filter_sheet.dart';
import '../widgets/routes_heat_controls.dart';
import '../widgets/routes_map_view.dart';
import '../widgets/routes_toolbar.dart';

/// La parcothèque : une coquille, un jeu de filtres, deux vues.
///
/// La page ne rend plus rien elle-même. Elle tient l'état — filtres, vue,
/// densité — et laisse `RoutesToolbar`, `RoutesMapView` et les deux densités
/// de ligne faire le rendu. C'est ce qui permet aux deux vues de partager
/// **un seul** `routeFiltersProvider` : changer un filtre en carte le change
/// en liste, sans synchronisation à écrire.
class RoutesPage extends ConsumerStatefulWidget {
  /// Team to list routes for, or null for every team the user can see.
  ///
  /// Ce n'est pas la portée *choisie* mais celle que l'écran **impose** : la
  /// section Parcours d'une équipe n'offre pas d'en changer.
  final String? teamSlug;
  final bool embedded;

  /// Vue d'ouverture, quand la route en impose une (`/parcours/carte`). Sans
  /// elle, c'est la dernière vue employée qui gagne.
  final RouteViewMode? initialView;

  /// La caméra qu'impose l'adresse (`?map=z/lat/lon`) : la page s'ouvre alors
  /// en vue Carte, là, plutôt que cadrée sur les parcours.
  final PdlMapCamera? initialMapView;

  /// Ce qu'impose l'adresse (`?color=heat`) : la chaleur ouvre la vue Carte
  /// et y choisit « Chaleur », pour qui peut la voir.
  final PdlMassStyle initialMapStyle;

  const RoutesPage({
    super.key,
    required this.teamSlug,
    this.embedded = false,
    this.initialView,
    this.initialMapView,
    this.initialMapStyle = PdlMassStyle.traces,
  });

  @override
  ConsumerState<RoutesPage> createState() => _RoutesPageState();
}

class _RoutesPageState extends ConsumerState<RoutesPage> {
  /// Vrai une fois que le seuil de densité a été franchi et signalé : le
  /// bandeau ne se répète pas à chaque page chargée.
  bool _densityNoticeShown = false;
  bool _showDensityNotice = false;

  /// La liste dont la vue et la densité se retiennent : Explorer, ou les
  /// parcours des équipes (règle RL9 — une préférence par liste).
  RouteListKind get _kind => routeListKindOf(widget.teamSlug);

  @override
  void initState() {
    super.initState();
    final RouteViewMode? forced =
        widget.initialView ??
        (widget.initialMapView != null ? RouteViewMode.map : null);
    if (forced != null) _selectAfterBuild(forced);
    if (_opensOnHeat) _openHeat();
  }

  /// Un lien `?color=heat` suivi alors que la section est déjà ouverte : la
  /// page est gardée, `initState` ne repasse pas.
  @override
  void didUpdateWidget(RoutesPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialMapStyle != oldWidget.initialMapStyle && _opensOnHeat) {
      _openHeat();
    }
  }

  bool get _opensOnHeat =>
      widget.teamSlug != null && widget.initialMapStyle == PdlMassStyle.heat;

  void _openHeat() {
    final String slug = widget.teamSlug!;
    _selectAfterBuild(RouteViewMode.map);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref.read(routesMapStyleChoiceProvider(slug).notifier).state =
          PdlMassStyle.heat;
    });
  }

  void _selectAfterBuild(RouteViewMode view) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) ref.read(routeViewModeProvider(_kind).notifier).select(view);
    });
  }

  /// Scrolls back to the top through the route's primary controller.
  ///
  /// The list deliberately declares no `controller:` of its own: that is what
  /// keeps it the primary scrollable of its route, which is what makes an iOS
  /// status-bar tap scroll it to the top.
  void _scrollToTop() {
    final ScrollController? controller = PrimaryScrollController.maybeOf(
      context,
    );
    if (controller != null && controller.hasClients) controller.jumpTo(0);
  }

  void _setFilters(RouteFilters next) {
    ref.read(routeFiltersProvider(widget.teamSlug).notifier).state = next;
  }

  @override
  Widget build(BuildContext context) {
    // Any filter change is a new result set, so the list restarts at the top
    // instead of leaving the user mid-scroll in results they never saw.
    ref.listen(routeFiltersProvider(widget.teamSlug), (
      RouteFilters? previous,
      RouteFilters next,
    ) {
      if (previous != next) _scrollToTop();
    });

    final RouteFilters filters = ref.watch(
      routeFiltersProvider(widget.teamSlug),
    );
    final RouteViewMode view = ref.watch(routeViewModeProvider(_kind));
    // Écouté en vue liste aussi : « Chaleur » y survit (voir le provider).
    if (widget.teamSlug case final String slug) {
      ref.watch(routesMapStyleChoiceProvider(slug));
    }

    final Widget toolbar = RoutesToolbar(
      filters: filters,
      onChanged: _setFilters,
      onOpenFilters: _openFilterSheet,
      listView: view == RouteViewMode.list,
      showScopeSelector: widget.teamSlug == null,
      trailing: _createButton(),
    );

    final Widget body = view == RouteViewMode.map
        ? _MapBody(
            toolbar: toolbar,
            // Pas de compteur en vue carte : le contrôle de vue seul (RL9).
            viewSwitch: _viewSwitch(ListViewKind.map),
            filters: filters,
            onChanged: _setFilters,
            initialView: widget.initialMapView,
          )
        : _buildList(filters, toolbar);

    if (widget.embedded) return body;

    // Une équipe garde sa parcothèque seule ; Explorer, de toutes les
    // équipes, porte aussi les outils GPX, qui ne relèvent d'aucune
    // (docs/LEDGER_*.md MOB-178, MOB-192).
    if (widget.teamSlug != null) {
      return Scaffold(
        appBar: PdlAppBar(title: 'routes.title'.tr()),
        body: body,
      );
    }

    // Across every team, the page is the Explorer tab and bears its name
    // (docs/LEDGER_*.md WEB-114).
    final ExplorerTab tab = ref.watch(explorerTabProvider);
    return Scaffold(
      appBar: PdlAppBar(title: 'nav.explore'.tr()),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              0,
              PdlSpacing.section,
              PdlSpacing.sectionTightV,
            ),
            child: PdlSegmented<ExplorerTab>(
              segments: <PdlSegment<ExplorerTab>>[
                PdlSegment<ExplorerTab>(
                  key: keys.gpxTools.routesTab,
                  value: ExplorerTab.routes,
                  label: 'gpxTools.explorerTab'.tr(),
                ),
                PdlSegment<ExplorerTab>(
                  key: keys.gpxTools.entryButton,
                  value: ExplorerTab.gpxTools,
                  label: 'gpxTools.entry'.tr(),
                ),
              ],
              value: tab,
              onChanged: ref.read(explorerTabProvider.notifier).select,
            ),
          ),
          Expanded(
            child: tab == ExplorerTab.gpxTools ? const GpxToolsHub() : body,
          ),
        ],
      ),
    );
  }

  /// « Créer » : créer un parcours, pour un organisateur de la section
  /// Parcours d'une équipe seulement — ni pour un simple membre, ni sur
  /// l'onglet Explorer de toutes les équipes (ledger `MOB-79`).
  bool get _canAdd {
    final String? teamSlug = widget.teamSlug;
    if (teamSlug == null) return false;
    return ref.watch(canManageRoutesProvider(teamSlug)) ?? false;
  }

  /// L'état vide : la première création de l'équipe (tracer, sinon importer),
  /// la page de choix de l'éditeur tant que l'équipe n'est pas lue.
  void _openNew() {
    final String slug = widget.teamSlug!;
    final TeamDetailDto? team = ref.read(teamDetailProvider(slug)).value;
    context.push(
      team == null
          ? Paths.routeNew(slug)
          : firstRouteCreateLocation(
              team,
              platformAdmin: ref.read(isPlatformAdminProvider),
            ),
    );
  }

  /// « Créer ▾ », court dans la barre (règle RL13) : tracer sur la carte (ou,
  /// sans planificateur, importer un GPX) en bouton, le reste derrière le
  /// chevron. Le lecteur d'écran lit le nom complet de l'action.
  Widget? _createButton() {
    if (!_canAdd) return null;
    final TeamDetailDto? team = ref
        .watch(teamDetailProvider(widget.teamSlug!))
        .value;
    if (team == null) return null;
    final List<CreateAction> actions = routeCreateActions(
      team,
      drawKey: keys.routes.drawRow,
      importKey: keys.routes.importGpxRow,
      generateKey: keys.routes.generateRow,
      platformAdmin: ref.watch(isPlatformAdminProvider),
    );
    if (actions.isEmpty) return null;
    return CreateSplitButton(
      actions: actions,
      primaryKey: keys.routes.createButton,
      menuKey: keys.routes.createMenuButton,
      compact: true,
    );
  }

  /// « Vignettes · Lignes · Carte » : **le seul** contrôle de vue, sur la
  /// ligne du compteur (règle RL9). Les deux premiers sont la vue liste dans
  /// ses deux densités.
  Widget _viewSwitch(ListViewKind current) => ListViewSwitch(
    views: const <ListViewKind>[
      ListViewKind.cards,
      ListViewKind.rows,
      ListViewKind.map,
    ],
    value: current,
    segmentKey: (ListViewKind kind) => switch (kind) {
      ListViewKind.rows => keys.routes.rowsViewSegment,
      ListViewKind.map => keys.routes.mapViewSegment,
      _ => keys.routes.listViewSegment,
    },
    onChanged: (ListViewKind next) {
      final RouteViewModeNotifier view = ref.read(
        routeViewModeProvider(_kind).notifier,
      );
      if (next == ListViewKind.map) {
        view.select(RouteViewMode.map);
        return;
      }
      view.select(RouteViewMode.list);
      ref
          .read(routeDensityProvider(_kind).notifier)
          .select(
            next == ListViewKind.rows
                ? RouteListDensity.compact
                : RouteListDensity.cards,
          );
    },
  );

  Widget _buildList(RouteFilters filters, Widget toolbar) {
    final PagedListState<RouteDto> state = ref.watch(
      routeListProvider(filters),
    );
    final RouteListNotifier notifier = ref.read(
      routeListProvider(filters).notifier,
    );

    return PdlRefresh(
      onRefresh: () => Future.wait<void>(<Future<void>>[
        notifier.refresh(),
        // La section Parcours d'une équipe ; l'onglet n'en a pas.
        if (widget.teamSlug case final String slug) rereadTeam(ref, slug),
      ]),
      child: CustomScrollView(
        // La clé de stockage est ce qui rend l'offset de défilement à
        // l'identique au retour de la vue Carte comme au retour d'un détail :
        // la liste est recréée, sa position ne l'est pas.
        key: PageStorageKey<String>('routes-list-${widget.teamSlug}'),
        // Explicitly the route's primary scrollable, with no controller of its
        // own: an iOS status-bar tap scrolls it back to the top, and pull-to-
        // refresh still works when the list is too short to scroll.
        primary: true,
        slivers: <Widget>[
          PdlPinnedToolbar(child: toolbar),
          ..._buildContentSlivers(state, notifier, filters),
          const SliverPadding(padding: EdgeInsets.only(bottom: 32)),
        ],
      ),
    );
  }

  List<Widget> _buildContentSlivers(
    PagedListState<RouteDto> state,
    RouteListNotifier notifier,
    RouteFilters filters,
  ) {
    const EdgeInsets padding = EdgeInsets.fromLTRB(
      PdlSpacing.section,
      PdlSpacing.chipGap,
      PdlSpacing.section,
      0,
    );

    if (state.showsSkeletons) {
      return <Widget>[
        SliverPadding(
          padding: padding,
          // Cinq squelettes, pas deux (§1.0.4) : deux ressemblent à une fin de
          // liste.
          sliver: const SliverToBoxAdapter(
            child: PdlSkeletonCardList(
              variant: PdlSkeletonCardVariant.media,
              count: 5,
            ),
          ),
        ),
      ];
    }

    if (state.initialError != null) {
      return <Widget>[
        ListStateSliver(
          child: ListLoadError(
            error: state.initialError!,
            onRetry: notifier.loadFirstPage,
          ),
        ),
      ];
    }

    if (state.isEmpty) {
      // Les filtres d'abord : sans eux, « Aucun parcours pour ces filtres » et
      // son « Effacer les filtres » sans effet décrivaient faussement une
      // équipe qui n'a simplement pas de parcours. Une portée écartée de son
      // défaut en est un : « Effacer les filtres » la remet (règle RL4).
      return <Widget>[
        ListStateSliver(
          child: filters.activeCount > 0
              ? RoutesEmptyState(filters: filters, onChanged: _setFilters)
              : PdlEmptyState(
                  key: keys.routes.noneState,
                  variant: PdlEmptyVariant.empty,
                  icon: PdlIcons.route,
                  title: 'routes.list.none'.tr(),
                  message: 'routes.list.noneHint'.tr(),
                  actions: <Widget>[
                    if (_canAdd)
                      ListEmptyCreateButton(
                        key: keys.routes.emptyAddButton,
                        label: 'lists.createLabel.route'.tr(),
                        onPressed: _openNew,
                      ),
                  ],
                ),
        ),
      ];
    }

    final int? total = state.total;
    final RouteListDensity density = effectiveRouteDensity(
      ref.watch(routeDensityProvider(_kind)),
      total,
    );
    _maybeNoticeDensityCrossing(total);

    return <Widget>[
      // « 412 parcours » et la vue (règles RL8 et RL9) : le total **du jeu
      // affiché** — sous un filtre, le total filtré seul, comme au site.
      SliverToBoxAdapter(
        child: ListCountRow(
          count: listCountLabel(
            'routes.list.count',
            total ?? state.items.length,
          ),
          countKey: keys.routes.resultCount,
          viewSwitch: _viewSwitch(
            density == RouteListDensity.compact
                ? ListViewKind.rows
                : ListViewKind.cards,
          ),
        ),
      ),
      if (_showDensityNotice)
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              0,
              PdlSpacing.section,
              PdlSpacing.chipGap,
            ),
            child: PdlBanner(
              tone: PdlBannerTone.info,
              message: 'routes.list.densitySwitched'.tr(
                namedArgs: <String, String>{
                  'threshold': '$kRouteCompactThreshold',
                },
              ),
              onDismiss: () => setState(() => _showDensityNotice = false),
              dismissSemanticLabel: 'common.close'.tr(),
            ),
          ),
        ),
      SliverPadding(
        padding: padding,
        sliver: SliverList.separated(
          itemCount: state.items.length,
          separatorBuilder: (_, _) =>
              const SizedBox(height: PdlSpacing.feedGap),
          itemBuilder: (BuildContext context, int index) {
            notifier.onItemBuilt(index);
            final RouteDto route = state.items[index];
            return density == RouteListDensity.compact
                ? CompactRouteRow(key: ValueKey<String>(route.id), route: route)
                : RouteCard(key: ValueKey<String>(route.id), route: route);
          },
        ),
      ),
      SliverPadding(
        padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
        sliver: SliverToBoxAdapter(
          child: PagedListFooter(
            state: state,
            onRetry: notifier.retryNextPage,
            itemNounKey: 'routes.list.noun',
          ),
        ),
      ),
    ];
  }

  /// Le franchissement du seuil rebascule **une fois** en compact, et le dit.
  ///
  /// Sans le bandeau, la liste changerait de forme toute seule et l'utilisateur
  /// conclurait à un bug ; sans le « une fois », son choix manuel serait
  /// définitivement confisqué.
  void _maybeNoticeDensityCrossing(int? total) {
    if (total == null || _densityNoticeShown) return;
    if (total <= kRouteCompactThreshold) return;
    if (ref.read(routeDensityProvider(_kind)) != RouteListDensity.cards) {
      return;
    }
    _densityNoticeShown = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref
          .read(routeDensityProvider(_kind).notifier)
          .select(RouteListDensity.compact);
      setState(() => _showDensityNotice = true);
    });
  }

  Future<void> _openFilterSheet() async {
    final RouteFilters current = ref.read(
      routeFiltersProvider(widget.teamSlug),
    );
    final RouteFilters? result = await showRouteFilterSheet(
      context,
      filters: current,
    );
    if (result != null) _setFilters(result);
  }
}

/// La vue Carte : la barre d'outils, puis la carte sur tout le reste.
///
/// Pas de `CustomScrollView` ici — une carte ne défile pas —, donc pas de
/// `PdlPinnedToolbar` non plus : la barre est simplement posée au-dessus, ce
/// qui revient au même puisque rien ne passe dessous.
///
/// Au texte agrandi, la légende de la chaleur quitte la page quand elle
/// prendrait à la carte plus de [_maxLegendShare] de sa hauteur : le bouton
/// « Légende » du plein écran la montre (docs/LEDGER_*.md MOB-303). La décision
/// ne dépend que de hauteurs qu'elle ne change pas, sans quoi la légende
/// clignoterait.
class _MapBody extends ConsumerStatefulWidget {
  const _MapBody({
    required this.toolbar,
    required this.viewSwitch,
    required this.filters,
    required this.onChanged,
    this.initialView,
  });

  final Widget toolbar;
  final Widget viewSwitch;
  final RouteFilters filters;
  final ValueChanged<RouteFilters> onChanged;
  final PdlMapCamera? initialView;

  static const double _wideWidth = 560;
  static const double _legendWidth = 320;
  static const double _legendGap = 4;
  static const double _maxLegendShare = 1 / 3;

  @override
  ConsumerState<_MapBody> createState() => _MapBodyState();
}

/// Ce dont dépend la hauteur de la légende : une mesure prise dans un autre
/// contexte ne vaut plus rien.
typedef _LegendContext = ({
  double textScale,
  bool boldText,
  double width,
  Locale? locale,
});

/// La place de la légende : sur la page, à mesurer d'abord (montée sans être
/// vue), ou laissée au plein écran.
enum _LegendPlace { page, measuring, fullscreen }

class _MapBodyState extends ConsumerState<_MapBody> {
  double _toolbarHeight = 0;
  double _switchHeight = 0;
  double _legendHeight = 0;
  _LegendContext? _legendMeasuredIn;

  /// La hauteur de la page, clavier fermé.
  double? _restingHeight;

  _LegendPlace _legendPlace(
    double height,
    _LegendContext current, {
    required bool wide,
  }) {
    // À la taille normale, la page ne change jamais.
    if (current.textScale <= 1) return _LegendPlace.page;
    // Pas encore mesurée : elle attend une image plutôt que de déborder.
    if (_legendMeasuredIn != current) return _LegendPlace.measuring;
    // Large, la bascule n'a pas la même hauteur avec et sans la légende : c'est
    // la hauteur minimale de la ligne qui compte.
    final double row = wide ? PdlMetrics.tapTarget : _switchHeight;
    final double shared = height - _toolbarHeight - row;
    final double taken = wide
        // À côté de la bascule, elle ne coûte que ce qui la dépasse.
        ? _legendHeight - row
        : _legendHeight + _MapBody._legendGap;
    return taken <= shared * _MapBody._maxLegendShare
        ? _LegendPlace.page
        : _LegendPlace.fullscreen;
  }

  /// La hauteur dont dépend la légende : le clavier de la recherche n'y compte
  /// pas, sinon elle partirait et reviendrait pendant son animation.
  double _heightWithoutKeyboard(BuildContext context, double height) {
    if (View.of(context).viewInsets.bottom > 0) return _restingHeight ?? height;
    return _restingHeight = height;
  }

  Widget _measuredLegend(
    Widget legend,
    _LegendContext current, {
    required bool shown,
  }) => Offstage(
    offstage: !shown,
    child: PdlMeasureSize(
      key: ValueKey<_LegendContext>(current),
      onSize: (Size size) {
        if (!mounted) return;
        setState(() {
          _legendHeight = size.height;
          _legendMeasuredIn = current;
        });
      },
      child: legend,
    ),
  );

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final String? teamSlug = widget.filters.teamSlug;
    final PdlMassStyle? style = teamSlug == null
        ? null
        : ref.watch(routesMapStyleProvider(teamSlug));
    // La légende est au ton du fond de carte, inconnu tant qu'il n'est pas là.
    final MapTone? tone = style == PdlMassStyle.heat
        ? ref.watch(mapStyleProvider(Theme.of(context).brightness)).value?.tone
        : null;
    // Large — un téléphone à l'horizontale, une tablette —, la légende tient à
    // côté de la bascule, comme au site : dessous, elle prenait à une carte
    // déjà basse presque toute sa hauteur.
    final bool wide = MediaQuery.sizeOf(context).width >= _MapBody._wideWidth;
    final _LegendContext current = (
      textScale: MediaQuery.textScalerOf(context).scale(1),
      boldText: MediaQuery.boldTextOf(context),
      width: MediaQuery.sizeOf(context).width,
      locale: Localizations.maybeLocaleOf(context),
    );
    final Widget? styleSwitch = teamSlug == null || style == null
        ? null
        : PdlMeasureSize(
            onSize: (Size size) {
              if (mounted) setState(() => _switchHeight = size.height);
            },
            child: RoutesMapStyleSwitch(teamSlug: teamSlug),
          );
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final _LegendPlace place = _legendPlace(
          _heightWithoutKeyboard(context, constraints.maxHeight),
          current,
          wide: wide,
        );
        final bool shown = place == _LegendPlace.page;
        final Widget? legend = tone == null || place == _LegendPlace.fullscreen
            ? null
            : RoutesHeatLegend(tone: tone);
        return Column(
          children: <Widget>[
            Material(
              color: c.overlaySolid,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  vertical: PdlMetrics.toolbarPadding,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: <Widget>[
                    PdlMeasureSize(
                      onSize: (Size size) {
                        if (mounted) {
                          setState(() => _toolbarHeight = size.height);
                        }
                      },
                      child: widget.toolbar,
                    ),
                    ListCountRow(
                      leading: styleSwitch != null && wide && legend != null
                          ? Row(
                              children: <Widget>[
                                SizedBox(width: 200, child: styleSwitch),
                                const SizedBox(width: PdlSpacing.section),
                                Flexible(
                                  child: ConstrainedBox(
                                    // Plus large que dessous : la note tient
                                    // sur une ligne en texte agrandi.
                                    constraints: const BoxConstraints(
                                      maxWidth: 420,
                                    ),
                                    child: _measuredLegend(
                                      legend,
                                      current,
                                      shown: shown,
                                    ),
                                  ),
                                ),
                              ],
                            )
                          : styleSwitch,
                      viewSwitch: widget.viewSwitch,
                    ),
                    if (!wide && legend != null)
                      Padding(
                        padding: EdgeInsets.fromLTRB(
                          PdlSpacing.section,
                          shown ? _MapBody._legendGap : 0,
                          PdlSpacing.section,
                          0,
                        ),
                        child: Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(
                              maxWidth: _MapBody._legendWidth,
                            ),
                            child: _measuredLegend(
                              legend,
                              current,
                              shown: shown,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Divider(height: 1, color: c.borderSubtle),
            Expanded(
              child: RoutesMapView(
                key: keys.routes.mapView,
                filters: widget.filters,
                onChanged: widget.onChanged,
                initialView: widget.initialView,
              ),
            ),
          ],
        );
      },
    );
  }
}

/// Dead end: the filters match nothing.
///
/// Rather than a bare "no results", this names the filter most likely to
/// blame, offers to drop it, and proves the offer is worth taking by
/// previewing what would come back without it.
///
/// **Le filtre proposé n'est plus deviné** (S21-8) : c'est celui qui, une fois
/// levé, maximise le compte serveur — voir [routeDeadEndSuggestionProvider].
/// Le rendu, lui, appartient à [PdlDeadEndEmpty] (B22) ; ce qui reste ici est
/// ce que `core/pdl` ne peut pas connaître — les [RouteFilters], les clés de
/// localisation et le provider d'aperçu.
class RoutesEmptyState extends ConsumerWidget {
  final RouteFilters filters;
  final ValueChanged<RouteFilters> onChanged;

  const RoutesEmptyState({
    super.key,
    required this.filters,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final RouteFilterField? culprit = ref.watch(
      routeDeadEndSuggestionProvider(filters),
    );
    final UnitSystem units = ref.watch(unitSystemProvider);
    final List<TagWithUsageDto> vocabulary = routeTagVocabulary(ref, filters);

    // Les filtres posés, **nommés par leur valeur**, comme leurs puces :
    // « 50 km – 100 km · vallonné » (règle RL10).
    final List<String> named = <String>[
      // La portée d'Explorer, écartée de son défaut, est un filtre (RL4).
      if (!filters.scopeIsDefault) membershipScopeLabel(filters.minRole),
      for (final RouteFilterField field in filters.activeFields)
        ...switch (field) {
          RouteFilterField.search => <String>[quotedSearch(filters.search!)],
          RouteFilterField.tags => tagNames(vocabulary, filters.tagIds),
          _ => <String>[?RouteFilterLabels.filterChip(filters, field, units)],
        },
    ];

    return ListFilteredEmpty(
      key: keys.routes.emptyState,
      title: 'lists.emptyFiltered.routes'.tr(),
      filters: named,
      onClear: () => onChanged(filters.cleared),
      removeFilterLabel: culprit == null
          ? null
          : 'routes.list.empty.removeFilter'.tr(
              namedArgs: <String, String>{
                'filter': RouteFilterLabels.filterFieldName(culprit),
              },
            ),
      onRemoveFilter: culprit == null
          ? null
          : () => onChanged(filters.without(culprit)),
      previewChild: culprit == null
          ? null
          : _WithoutFilterPreview(filters: filters, field: culprit),
    );
  }
}

/// A few of the routes that dropping [field] would bring back.
class _WithoutFilterPreview extends ConsumerWidget {
  final RouteFilters filters;
  final RouteFilterField field;

  const _WithoutFilterPreview({required this.filters, required this.field});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlTypography t = context.pdlText;
    final List<RouteDto>? routes = ref
        .watch(routePreviewProvider(filters.without(field)))
        .value;
    if (routes == null || routes.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        Text(
          'routes.list.empty.withoutFilter'.tr(
            namedArgs: <String, String>{
              'filter': RouteFilterLabels.filterFieldName(field),
            },
          ),
          style: t.count,
        ),
        const SizedBox(height: 8),
        // Trois lignes, pas plus : c'est un argument, pas une liste.
        for (final RouteDto route in routes.take(3))
          Padding(
            padding: const EdgeInsets.only(bottom: PdlSpacing.feedGap),
            child: _RoutePreviewTile(route: route),
          ),
      ],
    );
  }
}

class _RoutePreviewTile extends ConsumerWidget {
  final RouteDto route;

  const _RoutePreviewTile({required this.route});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);

    return PdlCard(
      padding: PdlCardPadding.tight,
      onTap: () => context.push(Paths.route(route.team.slug, route.slug)),
      child: Row(
        children: <Widget>[
          PdlThumb(
            imageUrl:
                route.media.assets.thumbnailLight?.imageUrl ??
                route.thumbnailUrl,
            darkImageUrl: route.media.assets.thumbnailDark?.imageUrl,
            mapExtent: route.thumbnailExtent?.size,
            size: PdlMetrics.thumbSm,
            fallbackIcon: PdlIcons.route,
          ),
          const SizedBox(width: PdlSpacing.cardTight),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  route.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: t.cardTitle.copyWith(color: c.text),
                ),
                const SizedBox(height: 2),
                PdlStatRow(stats: routeStats(route, units)),
              ],
            ),
          ),
          Icon(PdlIcons.chevronRight, size: 20, color: c.textDimmed),
        ],
      ),
    );
  }
}
