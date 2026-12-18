import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../changes/change_signals.dart';
import '../../routes/data/route_repository.dart';
import 'trip_detail_provider.dart';

/// Au-delà de ce nombre d'étapes, on ne charge que les premières.
///
/// Il n'existe **pas d'endpoint de carte multi-entités** (§5.2) : le tracé
/// global d'un voyage se compose des géométries de ses étapes, et une géométrie
/// complète pèse ~65 Ko. Douze en un lot, c'est déjà beaucoup ; trente sur un
/// réseau mobile seraient une page qui ne finit pas de charger. Le plafond est
/// **signalé à l'utilisateur**, jamais silencieux.
///
/// Il borne aussi le profil global, qui se dérive de ces mêmes géométries
/// (`trip_elevation_provider.dart`) et ne fait donc aucun appel à lui.
const int kTripTrackStageCap = 12;

/// Les parcours distincts des étapes, dans l'ordre du voyage.
List<String> _distinctRouteSlugs(TripDto trip) {
  final Set<String> slugs = <String>{};
  for (final TripStageDto stage in trip.orderedStages) {
    if (stage.route?.slug case final String slug) slugs.add(slug);
  }
  return slugs.toList();
}

/// Combien d'**étapes** les [routes] premiers parcours distincts tracent —
/// toutes celles qui ont un parcours, sans [routes]. `requested` et `total`
/// comptent des parcours, que deux étapes peuvent partager (ledger `MOB-275`).
int tracedStageCount(TripDto trip, [int? routes]) {
  final List<String> slugs = _distinctRouteSlugs(trip);
  final Set<String> drawn = slugs.take(routes ?? slugs.length).toSet();
  return trip.stages
      .where((TripStageDto s) => drawn.contains(s.route?.slug))
      .length;
}

/// Ce que la carte d'un voyage sait, à un instant donné.
@immutable
class TripTracksState {
  const TripTracksState({
    this.geometries = const <String, RouteDetailDto>{},
    this.failed = const <String>{},
    this.requested = 0,
    this.total = 0,
    this.extent,
    this.onDemand = const <String, RouteDetailDto>{},
    this.onDemandFailed = const <String>{},
  });

  /// Les géométries chargées, par `routeSlug`. **Dédoublonnées** : deux étapes
  /// qui partagent un parcours coûtent un appel, pas deux.
  final Map<String, RouteDetailDto> geometries;

  /// Les parcours dont l'appel a échoué. Ils manquent à la carte comme au
  /// profil, et c'est dit — un trou signalé vaut mieux qu'un tracé amputé qui
  /// se fait passer pour complet.
  final Set<String> failed;

  /// Le nombre de parcours qu'on charge : `total`, ou le plafond.
  final int requested;

  /// Le nombre de parcours distincts qu'ont les étapes du voyage.
  final int total;

  /// L'emprise servie par `RoutesBulkResponse.extent`, **union des lots
  /// résolus** comme le fait le frontend (`useRoutesBulk.mergeExtents`).
  ///
  /// C'est elle qui cadre la carte, et pas une boîte recalculée sur les
  /// sommets chargés : elle arrive **avec le premier lot**, donc avant les
  /// géométries, et elle couvre déjà les étapes encore en vol. Cadrer sur les
  /// tracés connus recadrait la carte à chaque lot, étape après étape.
  final BoundsDto? extent;

  /// Les géométries chargées **à la demande** (`ensure`), par `routeSlug` :
  /// celles des étapes au-delà du plafond que la page a choisi de montrer
  /// (ledger `MOB-261`).
  ///
  /// **À part du lot, exprès** : ni [geometries], ni [extent], ni [requested],
  /// ni [total], ni [isLoading] ne les voient, si bien que « Tous » — sa carte,
  /// son profil, ses montées — garde son plafond. Seul [geometryOf] les lit.
  final Map<String, RouteDetailDto> onDemand;

  /// Les parcours demandés à la demande dont l'appel a échoué ; `retryFailed`
  /// les reprend avec ceux du lot.
  final Set<String> onDemandFailed;

  /// La géométrie de [slug], qu'elle vienne du lot ou d'une demande à part —
  /// la seule lecture qui voit [onDemand].
  RouteDetailDto? geometryOf(String slug) => geometries[slug] ?? onDemand[slug];

  bool get truncated => total > requested;

  bool get isLoading => geometries.length + failed.length < requested;

  TripTracksState copyWith({
    Map<String, RouteDetailDto>? geometries,
    Set<String>? failed,
    int? requested,
    int? total,
    BoundsDto? extent,
    Map<String, RouteDetailDto>? onDemand,
    Set<String>? onDemandFailed,
  }) => TripTracksState(
    geometries: geometries ?? this.geometries,
    failed: failed ?? this.failed,
    requested: requested ?? this.requested,
    total: total ?? this.total,
    extent: extent ?? this.extent,
    onDemand: onDemand ?? this.onDemand,
    onDemandFailed: onDemandFailed ?? this.onDemandFailed,
  );
}

/// L'union de deux emprises — le pendant de `mergeExtents` du frontend.
///
/// Un voyage se charge par lots : le second ne doit pas rétrécir le cadrage
/// sur ses seules étapes.
BoundsDto? unionExtents(BoundsDto? a, BoundsDto? b) {
  if (a == null) return b;
  if (b == null) return a;
  return BoundsDto(
    minLon: math.min(a.minLon, b.minLon),
    minLat: math.min(a.minLat, b.minLat),
    maxLon: math.max(a.maxLon, b.maxLon),
    maxLat: math.max(a.maxLat, b.maxLat),
  );
}

/// Les géométries des étapes d'un voyage, chargées **progressivement**.
///
/// L'écran ne bloque pas sur les N appels : la vignette statique tient le hero
/// pendant que la carte interactive se remplit étape par étape, dans l'ordre.
final tripTracksProvider = StateNotifierProvider.autoDispose
    .family<TripTracksController, TripTracksState, TripKey>((
      Ref ref,
      TripKey key,
    ) {
      final TripTracksController controller = TripTracksController(ref, key);
      ref.listen<AsyncValue<TripDto>>(tripDetailProvider(key), (
        AsyncValue<TripDto>? _,
        AsyncValue<TripDto> next,
      ) {
        final TripDto? trip = next.value;
        if (trip != null) controller.loadFor(trip);
      }, fireImmediately: true);
      // Un parcours dont le tracé change se relit sur place (ledger
      // `MOB-210`).
      ref.listen<RouteRevision>(
        routeRevisionProvider,
        (_, RouteRevision next) => controller.reload(next.slug),
      );
      return controller;
    });

class TripTracksController extends StateNotifier<TripTracksState> {
  TripTracksController(this._ref, this._key) : super(const TripTracksState());

  final Ref _ref;
  final TripKey _key;

  /// Les slugs déjà demandés — le `ref.listen` refire à chaque invalidation du
  /// détail (après une inscription, par exemple), et retélécharger sept
  /// géométries parce qu'un compteur de participants a bougé serait absurde.
  final Set<String> _requestedSlugs = <String>{};

  /// Les slugs du lot, tels que le dernier [loadFor] les a fixés ; `null` tant
  /// que le voyage n'est pas arrivé.
  Set<String>? _lotSlugs;

  /// Les slugs demandés à la demande, en vol, chargés ou en échec.
  final Set<String> _onDemandSlugs = <String>{};

  /// Ce qu'[ensure] a reçu avant que le voyage n'arrive : on ne sait pas
  /// encore si ces slugs sont du lot, et les demander à part risquerait de
  /// les payer deux fois.
  final Set<String> _pendingEnsure = <String>{};

  void loadFor(TripDto trip) {
    final List<String> ordered = _distinctRouteSlugs(trip);

    final List<String> wanted = ordered.take(kTripTrackStageCap).toList();
    _lotSlugs = wanted.toSet();
    state = state.copyWith(total: ordered.length, requested: wanted.length);

    final List<String> todo = wanted
        .where((String slug) => !_requestedSlugs.contains(slug))
        .toList();
    if (todo.isNotEmpty) {
      _requestedSlugs.addAll(todo);
      unawaited(_load(lot: todo));
    }

    if (_pendingEnsure.isNotEmpty) {
      final List<String> pending = _pendingEnsure.toList();
      _pendingEnsure.clear();
      pending.forEach(ensure);
    }
  }

  /// Charge le parcours [routeSlug] **à la demande**, hors du lot (ledger
  /// `MOB-261`) : l'étape qu'une page montre au-delà du plafond.
  ///
  /// Sans effet pour un slug du lot, déjà demandé ou déjà chargé : la page
  /// peut l'appeler à chaque fois qu'une vue s'installe. Un échec rejoint
  /// [TripTracksState.onDemandFailed] et se reprend par [retryFailed], pas par
  /// un second `ensure`.
  void ensure(String routeSlug) {
    final Set<String>? lot = _lotSlugs;
    if (lot == null) {
      _pendingEnsure.add(routeSlug);
      return;
    }
    if (lot.contains(routeSlug) ||
        _requestedSlugs.contains(routeSlug) ||
        _onDemandSlugs.contains(routeSlug)) {
      return;
    }
    _onDemandSlugs.add(routeSlug);
    unawaited(_load(onDemand: <String>[routeSlug]));
  }

  /// Relit en place les géométries détenues ([slug], ou toutes si null) : le
  /// canal de changements (ledger `MOB-210`). Les anciennes géométries restent
  /// à l'écran le temps de la relecture. Celles chargées à la demande sont
  /// relues de même, et y restent.
  void reload([String? slug]) {
    final Set<String> lot = <String>{...state.geometries.keys, ...state.failed};
    final Set<String> onDemand = <String>{
      ...state.onDemand.keys,
      ...state.onDemandFailed,
    }.difference(lot);
    bool wanted(String s) => slug == null || s == slug;
    final List<String> lotSlugs = lot.where(wanted).toList();
    final List<String> onDemandSlugs = onDemand.where(wanted).toList();
    if (lotSlugs.isEmpty && onDemandSlugs.isEmpty) return;
    unawaited(_load(lot: lotSlugs, onDemand: onDemandSlugs));
  }

  /// Charge [lot] ou [onDemand] en **un appel groupé**, au lieu d'un
  /// `getRouteDetail` par étape (un appel par côté quand les deux sont
  /// demandés) ; chaque réponse retourne du côté de l'état qui l'a demandée.
  ///
  /// Un slug absent de `response.routes` (inconnu, ou illisible par
  /// l'appelant — le lot ne fait jamais 404 pour ça) rejoint [failed] comme
  /// l'aurait fait un appel individuel en échec ; un échec du lot entier (réseau,
  /// équipe introuvable) y met tous les slugs demandés. L'emprise d'une demande
  /// à part n'entre pas dans [TripTracksState.extent] : le cadrage de « Tous »
  /// reste celui du lot.
  Future<void> _load({
    List<String> lot = const <String>[],
    List<String> onDemand = const <String>[],
  }) async {
    // Deux appels quand les deux côtés sont demandés ensemble (relecture,
    // « Réessayer ») : l'emprise d'une réponse mêlée couvrirait aussi les
    // parcours à la demande, et « Tous » se recadrerait sur eux.
    if (lot.isNotEmpty && onDemand.isNotEmpty) {
      await Future.wait(<Future<void>>[
        _load(lot: lot),
        _load(onDemand: onDemand),
      ]);
      return;
    }
    try {
      final RoutesBulkResponse response = await _ref
          .read(routeRepositoryProvider)
          .getRoutesBulk(_key.teamSlug, <String>[...lot, ...onDemand]);
      if (!mounted) return;
      final Map<String, RouteDetailDto> loaded = <String, RouteDetailDto>{
        for (final RouteDetailDto route in response.routes) route.slug: route,
      };
      final Map<String, RouteDetailDto> lotLoaded = <String, RouteDetailDto>{
        for (final String slug in lot)
          if (loaded[slug] case final RouteDetailDto route) slug: route,
      };
      final Map<String, RouteDetailDto> onDemandLoaded =
          <String, RouteDetailDto>{
            for (final String slug in onDemand)
              if (loaded[slug] case final RouteDetailDto route) slug: route,
          };
      state = state.copyWith(
        geometries: lot.isEmpty
            ? null
            : <String, RouteDetailDto>{...state.geometries, ...lotLoaded},
        failed: lot.isEmpty
            ? null
            : <String>{
                ...state.failed.where((String s) => !loaded.containsKey(s)),
                ...lot.where((String s) => !loaded.containsKey(s)),
              },
        extent: lot.isEmpty
            ? null
            : unionExtents(state.extent, response.extent),
        onDemand: onDemand.isEmpty
            ? null
            : <String, RouteDetailDto>{...state.onDemand, ...onDemandLoaded},
        onDemandFailed: onDemand.isEmpty
            ? null
            : <String>{
                ...state.onDemandFailed.where(
                  (String s) => !loaded.containsKey(s),
                ),
                ...onDemand.where((String s) => !loaded.containsKey(s)),
              },
      );
    } catch (_) {
      if (!mounted) return;
      state = state.copyWith(
        failed: lot.isEmpty ? null : <String>{...state.failed, ...lot},
        onDemandFailed: onDemand.isEmpty
            ? null
            : <String>{...state.onDemandFailed, ...onDemand},
      );
    }
  }

  /// Réessaie ce qui a échoué, dans le lot comme à la demande.
  void retryFailed() {
    final List<String> failed = state.failed.toList();
    final List<String> onDemandFailed = state.onDemandFailed.toList();
    if (failed.isEmpty && onDemandFailed.isEmpty) return;
    state = state.copyWith(
      failed: const <String>{},
      onDemandFailed: const <String>{},
    );
    unawaited(_load(lot: failed, onDemand: onDemandFailed));
  }
}
