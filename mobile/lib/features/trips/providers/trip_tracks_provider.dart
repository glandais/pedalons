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

  bool get truncated => total > requested;

  bool get isLoading => geometries.length + failed.length < requested;

  TripTracksState copyWith({
    Map<String, RouteDetailDto>? geometries,
    Set<String>? failed,
    int? requested,
    int? total,
    BoundsDto? extent,
  }) => TripTracksState(
    geometries: geometries ?? this.geometries,
    failed: failed ?? this.failed,
    requested: requested ?? this.requested,
    total: total ?? this.total,
    extent: extent ?? this.extent,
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

  void loadFor(TripDto trip) {
    final List<String> ordered = _distinctRouteSlugs(trip);

    final List<String> wanted = ordered.take(kTripTrackStageCap).toList();
    state = state.copyWith(total: ordered.length, requested: wanted.length);

    final List<String> todo = wanted
        .where((String slug) => !_requestedSlugs.contains(slug))
        .toList();
    if (todo.isEmpty) return;
    _requestedSlugs.addAll(todo);
    unawaited(_load(todo));
  }

  /// Relit en place les géométries détenues ([slug], ou toutes si null) : le
  /// canal de changements (ledger `MOB-210`). Les anciennes géométries restent
  /// à l'écran le temps de la relecture.
  void reload([String? slug]) {
    final Set<String> held = <String>{
      ...state.geometries.keys,
      ...state.failed,
    };
    final List<String> slugs = slug == null
        ? held.toList()
        : (held.contains(slug) ? <String>[slug] : <String>[]);
    if (slugs.isEmpty) return;
    unawaited(_load(slugs));
  }

  /// Charge [slugs] en **un seul appel groupé**, au lieu d'un `getRouteDetail`
  /// par étape.
  ///
  /// Un slug absent de `response.routes` (inconnu, ou illisible par
  /// l'appelant — le lot ne fait jamais 404 pour ça) rejoint [failed] comme
  /// l'aurait fait un appel individuel en échec ; un échec du lot entier (réseau,
  /// équipe introuvable) y met tous les slugs demandés.
  Future<void> _load(List<String> slugs) async {
    try {
      final RoutesBulkResponse response = await _ref
          .read(routeRepositoryProvider)
          .getRoutesBulk(_key.teamSlug, slugs);
      if (!mounted) return;
      final Map<String, RouteDetailDto> loaded = <String, RouteDetailDto>{
        for (final RouteDetailDto route in response.routes) route.slug: route,
      };
      final Set<String> missing = slugs
          .where((String slug) => !loaded.containsKey(slug))
          .toSet();
      state = state.copyWith(
        geometries: <String, RouteDetailDto>{...state.geometries, ...loaded},
        failed: <String>{
          ...state.failed.where((String s) => !loaded.containsKey(s)),
          ...missing,
        },
        extent: unionExtents(state.extent, response.extent),
      );
    } catch (_) {
      if (!mounted) return;
      state = state.copyWith(failed: <String>{...state.failed, ...slugs});
    }
  }

  /// Réessaie ce qui a échoué.
  void retryFailed() {
    final List<String> failed = state.failed.toList();
    if (failed.isEmpty) return;
    state = state.copyWith(failed: const <String>{});
    unawaited(_load(failed));
  }
}
