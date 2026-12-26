import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/app_config.dart';
import '../../../../config/paths.dart';
import '../../../../core/config/config_provider.dart';
import '../../../../core/config/map_style_options.dart';
import '../../../../core/lists/list_toolbar.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/formatters.dart';
import '../../data/route_tile_urls.dart';
import '../../data/tile_token_repository.dart';
import '../../domain/route_filters.dart';
import '../../providers/route_list_provider.dart';
import '../../providers/routes_map_style_provider.dart';
import 'routes_heat_controls.dart';
import 'routes_near_me_controls.dart';

/// La vue Carte de la parcothèque.
///
/// **Elle rend les vraies tuiles vectorielles**, comme le web : tous les
/// parcours de la zone, sans plafond, sans pilule de troncature et sans le
/// `N+1` d'appels de détail que le repli GeoJSON payait. Ce qui l'a rendu
/// possible est le jeton signé — voir l'en-tête de
/// `core/pdl/map/pdl_mass_layer.dart`.
///
/// **Le tap ne coûte aucune requête** : les propriétés du parcours touché
/// voyagent dans la tuile (`slug`, `name`, `team_slug`, `distance`,
/// `elevation_gain`), et c'est exactement ce que fait la carte web.
class RoutesMapView extends ConsumerStatefulWidget {
  const RoutesMapView({
    super.key,
    required this.filters,
    required this.onChanged,
    this.fullscreen = false,
    this.initialView,
  });

  final RouteFilters filters;
  final ValueChanged<RouteFilters> onChanged;

  /// La caméra qu'impose l'adresse (`?map=z/lat/lon`, un lien du site) : la
  /// carte s'ouvre là, et ne se cadre plus sur les parcours. Seul un
  /// changement d'« Autour de moi » la recadre ensuite.
  final PdlMapCamera? initialView;

  /// Vrai dans la page plein écran, que cette vue construit elle-même — voir
  /// `PdlMapHero.fullscreenBuilder`. La page est une **seconde instance** :
  /// elle reprend un jeton et cadre sur les mêmes filtres, ce que la carte
  /// plein écran faisait déjà en repartant du `fitBox`. Elle y gagne la
  /// pilule, la carte flottante et les commandes « autour de moi », que la
  /// copie du hero laissait tomber sans le dire.
  final bool fullscreen;

  @override
  ConsumerState<RoutesMapView> createState() => _RoutesMapViewState();
}

class _RoutesMapViewState extends ConsumerState<RoutesMapView>
    with WidgetsBindingObserver {
  final PdlMapController _controller = PdlMapController();

  String? _token;
  Object? _tokenError;

  /// La hauteur relevée de la pilule du haut ; elle suit le texte agrandi.
  double _pillHeight = 0;

  /// Le parcours touché, lu **dans la tuile**.
  _MassRoute? _selected;

  /// Les filtres du premier cadre : ce sont eux, et eux seuls, qui cadrent la
  /// carte.
  late final RouteFilters _framingFilters = widget.filters;

  /// Le cadre « Autour de moi » à l'ouverture. Sous une caméra imposée, il ne
  /// cadre pas : seul un rayon ou une position **changés** depuis le font.
  late final PdlMapBox? _framingProximity = _proximityBox();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _ensureToken();
  }

  @override
  void didUpdateWidget(RoutesMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.filters != oldWidget.filters) {
      // Un filtre a changé : la zone regardée ne bouge pas, son contenu si —
      // et l'URL de tuile change avec lui, donc MapLibre redemande ses tuiles
      // tout seul. Le parcours sélectionné, lui, peut ne plus être dans le jeu.
      setState(() => _selected = null);
    }
  }

  /// Le cas qui mord vraiment : téléphone en poche, retour vingt minutes plus
  /// tard sur un jeton périmé. `maplibre` n'expose aucun événement d'erreur de
  /// tuile, donc le Dart ne peut ni le détecter ni l'annoncer — sans ce
  /// déclencheur, l'utilisateur revient sur une carte vide.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _renewToken();
  }

  /// L'autre cas : l'écran resté ouvert, sans passage en arrière-plan. Les
  /// tuiles demandées par le mouvement qui suit l'échéance reviennent en 401
  /// sans un mot ; le jeton neuf change l'URL, et MapLibre les redemande toutes
  /// (ledger `docs/LEDGER_*.md MOB-5`).
  void _renewToken() {
    if (ref.read(tileTokenRepositoryProvider).needsRenewal) _ensureToken();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _controller.dispose();
    super.dispose();
  }

  Future<void> _ensureToken() async {
    try {
      final String token = await ref
          .read(tileTokenRepositoryProvider)
          .current();
      if (!mounted) return;
      setState(() {
        _token = token;
        _tokenError = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _tokenError = e);
    }
  }

  String? _tileUrl(PdlMassStyle style) {
    final String? token = _token;
    if (token == null) return null;
    final String? teamSlug = widget.filters.teamSlug;
    if (teamSlug != null && style == PdlMassStyle.heat) {
      return RouteTileUrls.teamRoutesHeat(
        apiBaseUrl: AppConfig.apiBaseUrl,
        teamSlug: teamSlug,
        token: token,
        filters: widget.filters,
      );
    }
    return teamSlug == null
        ? RouteTileUrls.allRoutes(
            apiBaseUrl: AppConfig.apiBaseUrl,
            token: token,
            filters: widget.filters,
          )
        : RouteTileUrls.teamRoutes(
            apiBaseUrl: AppConfig.apiBaseUrl,
            teamSlug: teamSlug,
            token: token,
            filters: widget.filters,
          );
  }

  @override
  Widget build(BuildContext context) {
    final Brightness brightness = Theme.of(context).brightness;
    final AsyncValue<ResolvedMapStyle?> style = ref.watch(
      mapStyleProvider(brightness),
    );
    final AsyncValue<PdlMapBox?> bounds = ref.watch(
      routeBoundsProvider(_framingFilters),
    );
    final AsyncValue<MapCenterDto> center = ref.watch(defaultCenterProvider);

    final String? teamSlug = widget.filters.teamSlug;
    PdlMassStyle massStyle = PdlMassStyle.traces;
    if (teamSlug != null) {
      massStyle =
          ref.watch(routesMapStyleProvider(teamSlug)) ?? PdlMassStyle.traces;
      // Le parcours touché peut ne pas exister dans l'autre mode.
      ref.listen(routesMapStyleProvider(teamSlug), (_, _) {
        if (_selected != null) setState(() => _selected = null);
      });
    }

    final ResolvedMapStyle? resolved = style.value;
    if (resolved == null) {
      return _MapPending(error: style.error, onRetry: _reloadConfig);
    }

    final Widget? pill = _pill();
    final PdlMapCamera? view = widget.initialView;
    final PdlMapBox? proximity = _proximityBox();
    final PdlMapBox? fitBox = view == null
        ? proximity ?? bounds.value
        : (proximity == _framingProximity ? null : proximity);

    return PdlMapHero(
      tone: resolved.tone,
      isFullscreen: widget.fullscreen,
      fullscreenBuilder: widget.fullscreen
          ? null
          : (BuildContext context) => RoutesMapView(
              filters: widget.filters,
              onChanged: widget.onChanged,
              fullscreen: true,
            ),
      labels: PdlMapHeroLabels(
        enterFullscreen: 'map.fullscreen'.tr(),
        exitFullscreen: 'map.exitFullscreen'.tr(),
        chooseBackground: 'map.background'.tr(),
        backgroundSheetTitle: 'map.background'.tr(),
        hillshade: 'map.hillshade'.tr(),
      ),
      styles: servedMapStyleOptions(ref),
      switches: servedMapSwitches(ref, brightness),
      hillshadeEnabled: servedHillshadeEnabled(ref),
      hillshadeHint: servedHillshadeHint(context, ref),
      onHillshadeChanged: (bool on) =>
          ref.read(hillshadeEnabledProvider.notifier).set(on),
      selectedStyleId: resolved.selectedId,
      onStyleSelected: (String id) =>
          ref.read(mapStyleIdProvider.notifier).select(id),
      legend: massStyle == PdlMassStyle.heat
          ? PdlMapLegend(
              label: 'map.legend.title'.tr(),
              builder: (_) => RoutesHeatLegend(tone: resolved.tone),
            )
          : null,
      pill: pill == null
          ? null
          : PdlMeasureSize(
              onSize: (Size size) {
                if (mounted && size.height != _pillHeight) {
                  setState(() => _pillHeight = size.height);
                }
              },
              child: pill,
            ),
      floatingCard: _floatingCard(),
      boundFloatingCard: _SelectedRouteCard.isCompact(context),
      // « Autour de moi », sous la rangée du haut — « Fermer » (44 px, en haut
      // à gauche du plein écran) et la pilule, centrée, plus haute au texte
      // agrandi — : rien ne s'y chevauche. Pleine largeur : la colonne de
      // boutons est en bas à droite (ledger `docs/LEDGER_*.md MOB-129`). La
      // zone sûre haute est celle de la page (sous la barre d'outils encastrée,
      // `SafeArea` de la page plein écran).
      foreground: Positioned(
        left: PdlSpacing.sectionTightV,
        top:
            PdlSpacing.sectionTightV +
            math.max(PdlMetrics.tapTarget, pill == null ? 0 : _pillHeight) +
            PdlSpacing.chipGap,
        right: PdlSpacing.sectionTightV,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            RoutesNearMeControls(
              filters: widget.filters,
              onChanged: widget.onChanged,
            ),
            // Encastrée, la bascule est au-dessus de la carte (`RoutesPage`).
            if (widget.fullscreen && teamSlug != null) ...<Widget>[
              const SizedBox(height: PdlSpacing.chipGap),
              RoutesMapStyleSwitch(teamSlug: teamSlug, overMap: true),
            ],
          ],
        ),
      ),
      mapBuilder: (BuildContext context) => PdlMap(
        tone: resolved.tone,
        hillshade: servedHillshade(context, ref),
        contours: servedContours(context, ref),
        styleUrl: resolved.url,
        credit: servedMapCredit(resolved),
        scale: servedMapScale(ref),
        controller: _controller,
        massTileUrl: _tileUrl(massStyle),
        massStyle: massStyle,
        onMassFeatureTapped: _onFeatureTapped,
        onCameraIdle: (_) => _renewToken(),
        initialCenter: view != null
            ? PdlMapPoint(lon: view.lon, lat: view.lat)
            : center.value == null
            ? null
            : PdlMapPoint(lon: center.value!.lon, lat: center.value!.lat),
        initialZoom: view?.zoom ?? center.value?.zoom.toDouble() ?? 5,
        fitBox: fitBox,
      ),
    );
  }

  void _onFeatureTapped(Map<String, Object?>? properties) {
    final _MassRoute? route = _MassRoute.fromTile(
      properties,
      teamSlug: widget.filters.teamSlug,
    );
    if (route == null && _selected == null) return;
    setState(() => _selected = route);
  }

  void _reloadConfig() => ref.invalidate(appConfigProvider);

  /// La boîte à cadrer quand « Autour de moi » est armé : le carré de rayon
  /// choisi autour de la position. Sans elle, changer de rayon ne changerait
  /// que la liste.
  PdlMapBox? _proximityBox() {
    final RouteFilters f = widget.filters;
    if (!f.hasProximity) return null;
    final double lat = f.nearLat!;
    final double lon = f.nearLon!;
    // 1° de latitude ≈ 111 km ; en longitude, autant divisé par le cosinus de
    // la latitude. Le plancher évite une division par zéro aux pôles.
    final double dLat = f.effectiveNearRadius / 111000;
    final double dLon =
        dLat / math.max(0.05, math.cos(lat * math.pi / 180).abs());
    return PdlMapBox(
      minLon: lon - dLon,
      minLat: lat - dLat,
      maxLon: lon + dLon,
      maxLat: lat + dLat,
    );
  }

  /// La seule pilule qui reste : celle qui **dit** qu'aucune tuile ne peut être
  /// demandée. Une carte muette qui ne montre rien se lit comme une région sans
  /// parcours.
  Widget? _pill() {
    if (_tokenError != null) {
      return PdlMapPill(
        icon: PdlIcons.error,
        label: getErrorMessage(_tokenError!),
        onPressed: _ensureToken,
      );
    }
    if (_token == null) {
      return PdlMapPill(icon: PdlIcons.refresh, label: 'common.loading'.tr());
    }
    return null;
  }

  Widget? _floatingCard() {
    final _MassRoute? route = _selected;
    if (route == null) return null;
    return _SelectedRouteCard(route: route);
  }
}

/// Le parcours touché, tel que la tuile le porte.
///
/// Les clés viennent du type `route_mvt_row` du backend, et ce sont les mêmes
/// que celles que lit la carte web (`RoutesTileMap.tsx`). Les nombres arrivent
/// en `num` : une tuile ne distingue pas l'entier du flottant. La tuile de
/// chaleur ne nomme pas l'équipe et ne chiffre pas le parcours ; elle seule
/// porte `rides` (docs/LEDGER_*.md API-216).
@immutable
class _MassRoute {
  const _MassRoute({
    required this.slug,
    required this.teamSlug,
    required this.name,
    this.distance,
    this.elevationGain,
    this.rides,
  });

  final String slug;
  final String teamSlug;
  final String name;
  final double? distance;
  final double? elevationGain;

  /// Les sorties et voyages qui l'ont roulé.
  final int? rides;

  /// [teamSlug] : l'équipe de la carte, quand la tuile ne la nomme pas.
  static _MassRoute? fromTile(
    Map<String, Object?>? properties, {
    String? teamSlug,
  }) {
    if (properties == null) return null;
    final Object? slug = properties['slug'];
    final Object? team = properties['team_slug'] ?? teamSlug;
    // Sans slug ni équipe, la carte flottante n'aurait nulle part où mener.
    if (slug is! String || team is! String) return null;
    return _MassRoute(
      slug: slug,
      teamSlug: team,
      name: properties['name'] is String ? properties['name']! as String : slug,
      distance: _toDouble(properties['distance']),
      elevationGain: _toDouble(properties['elevation_gain']),
      rides: switch (properties[PdlMassTiles.ridesProperty]) {
        final num rides => rides.toInt(),
        _ => null,
      },
    );
  }

  static double? _toDouble(Object? value) =>
      value is num ? value.toDouble() : null;
}

/// La carte flottante d'un parcours sélectionné.
///
/// Elle se contente de ce que la tuile porte : **aucun appel** n'est fait au
/// tap. C'est aussi pourquoi il n'y a pas de vignette — la tuile n'en transporte
/// pas, et la chercher coûterait la requête qu'on vient d'économiser.
///
/// Au-delà de [_fullLayoutTextScale], ni vignette ni bouton : ils ne laissaient
/// au texte que quelques lettres par ligne. Un chevron dit que la carte entière
/// mène à la fiche (docs/LEDGER_*.md MOB-303).
class _SelectedRouteCard extends ConsumerWidget {
  const _SelectedRouteCard({required this.route});

  /// « accessibility-medium » d'iOS (28 / 17), où tout tient encore.
  static const double _fullLayoutTextScale = 1.65;

  static bool isCompact(BuildContext context) =>
      MediaQuery.textScalerOf(context).scale(1) > _fullLayoutTextScale;

  final _MassRoute route;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final bool compact = isCompact(context);

    final Widget card = PdlMapFloatingCard(
      // Pas à la taille normale : un défilement sépare, pour un lecteur
      // d'écran, la carte touchable de ses textes.
      scrollable: compact,
      semanticLabel: compact ? 'common.open'.tr() : null,
      onTap: () => context.push(Paths.route(route.teamSlug, route.slug)),
      child: Row(
        children: <Widget>[
          if (!compact) ...<Widget>[
            PdlThumb(size: PdlMetrics.thumbSm, fallbackIcon: PdlIcons.route),
            const SizedBox(width: PdlSpacing.cardTight),
          ],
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
                const SizedBox(height: 4),
                if (route.rides case final int rides)
                  Text(
                    countWithNoun('lists.noun.agenda', rides),
                    style: t.count,
                  )
                else
                  PdlStatRow(stats: _stats(units)),
              ],
            ),
          ),
          const SizedBox(width: PdlSpacing.chipGap),
          if (compact)
            Icon(PdlIcons.chevronRight, size: 20, color: c.textDimmed)
          else
            PdlButton(
              size: PdlButtonSize.sm,
              label: 'common.open'.tr(),
              onPressed: () =>
                  context.push(Paths.route(route.teamSlug, route.slug)),
            ),
        ],
      ),
    );
    if (!compact) return card;
    // Sur une carte basse, elle en laisse une bande : y toucher la referme.
    return LayoutBuilder(
      builder: (_, BoxConstraints constraints) => ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: math.max(
            PdlMetrics.tapTarget,
            constraints.maxHeight - PdlMetrics.tapTarget,
          ),
        ),
        child: card,
      ),
    );
  }

  /// Même formatage que `routeStats` de la carte de liste — les unités passent
  /// toujours par `AppFormatters`, jamais par un `km` codé en dur.
  List<PdlStat> _stats(UnitSystem units) => <PdlStat>[
    if (route.distance != null)
      PdlStat(
        icon: PdlIcons.distance,
        value: AppFormatters.formatDistance(route.distance!, units),
      ),
    if (route.elevationGain != null)
      PdlStat(
        icon: PdlIcons.elevationUp,
        value: AppFormatters.formatElevation(route.elevationGain!, units),
      ),
  ];
}

/// Un écran de carte qui n'a pas encore son fond : `ConfigDto` est en vol, ou
/// n'est pas venu.
class _MapPending extends StatelessWidget {
  const _MapPending({required this.error, required this.onRetry});

  final Object? error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    if (error == null) {
      return const Center(child: CircularProgressIndicator());
    }
    return Center(
      child: PdlEmptyState(
        variant: PdlEmptyVariant.error,
        title: 'common.loadError'.tr(),
        message: getErrorMessage(error!),
        actions: <Widget>[
          PdlButton(
            label: 'common.retry'.tr(),
            variant: PdlButtonVariant.outline,
            size: PdlButtonSize.sm,
            onPressed: onRetry,
          ),
        ],
      ),
    );
  }
}
