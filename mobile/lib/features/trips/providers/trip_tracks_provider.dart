import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../changes/change_signals.dart';
import '../../routes/data/route_repository.dart';
import 'trip_detail_provider.dart';

/// Les parcours distincts des étapes, dans l'ordre du voyage.
List<String> _distinctRouteSlugs(TripDto trip) {
  final Set<String> slugs = <String>{};
  for (final TripStageDto stage in trip.orderedStages) {
    if (stage.route?.slug case final String slug) slugs.add(slug);
  }
  return slugs.toList();
}

/// Ce que la carte d'un voyage sait, à un instant donné.
@immutable
class TripTracksState {
  const TripTracksState({
    this.geometries = const <String, RouteDetailDto>{},
    this.failed = const <String>{},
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

  /// Le nombre de parcours distincts qu'ont les étapes du voyage : tous sont
  /// chargés.
  final int total;

  /// L'emprise servie par `RoutesBulkResponse.extent`, **union des tranches
  /// résolues** comme le fait le frontend (`useRoutesBulk.mergeExtents`).
  ///
  /// C'est elle qui cadre la carte, et pas une boîte recalculée sur les
  /// sommets chargés : elle n'est posée qu'**une fois**, quand toutes les
  /// tranches ont répondu, si bien que la carte n'est cadrée qu'une fois.
  final BoundsDto? extent;

  bool get isLoading => geometries.length + failed.length < total;

  TripTracksState copyWith({
    Map<String, RouteDetailDto>? geometries,
    Set<String>? failed,
    int? total,
    BoundsDto? extent,
  }) => TripTracksState(
    geometries: geometries ?? this.geometries,
    failed: failed ?? this.failed,
    total: total ?? this.total,
    extent: extent ?? this.extent,
  );
}

/// L'union de deux emprises — le pendant de `mergeExtents` du frontend.
///
/// Les tranches d'un voyage ou une relecture ne doivent pas rétrécir le
/// cadrage sur leurs seules étapes.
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

/// Les géométries de **toutes** les étapes d'un voyage, chargées par tranches
/// parallèles de `kRoutesBulkMaxGeometries`.
///
/// L'écran ne bloque pas sur ces appels : la vignette statique tient le hero
/// pendant que la carte interactive attend que toutes les tranches aient
/// répondu.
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
    // Un parcours que le voyage n'a plus (étape retirée ou remplacée) quitte
    // l'état, sinon il fausserait `isLoading` et garderait un « manquant ».
    final Set<String> current = ordered.toSet();
    _requestedSlugs.retainWhere(current.contains);
    state = state.copyWith(
      total: ordered.length,
      geometries: <String, RouteDetailDto>{
        for (final MapEntry<String, RouteDetailDto> e
            in state.geometries.entries)
          if (current.contains(e.key)) e.key: e.value,
      },
      failed: state.failed.where(current.contains).toSet(),
    );

    final List<String> todo = ordered
        .where((String slug) => !_requestedSlugs.contains(slug))
        .toList();
    if (todo.isNotEmpty) {
      _requestedSlugs.addAll(todo);
      unawaited(_load(todo));
    }
  }

  /// Relit en place les géométries détenues ([slug], ou toutes si null) : le
  /// canal de changements (ledger `MOB-210`). Les anciennes géométries restent
  /// à l'écran le temps de la relecture.
  void reload([String? slug]) {
    final List<String> slugs = <String>{
      ...state.geometries.keys,
      ...state.failed,
    }.where((String s) => slug == null || s == slug).toList();
    if (slugs.isEmpty) return;
    unawaited(_load(slugs));
  }

  /// Charge [slugs] par tranches d'au plus `kRoutesBulkMaxGeometries` (le
  /// maximum du serveur avec géométrie), **en parallèle**, chacune dans son
  /// propre `try` : une tranche en échec ne met dans [TripTracksState.failed]
  /// que ses slugs, les autres sont gardées. L'état n'est écrit **qu'une
  /// fois**, quand toutes les tranches ont réglé, pour que la carte ne soit
  /// pas recadrée tranche après tranche.
  ///
  /// Un slug absent de `response.routes` (inconnu, ou illisible par
  /// l'appelant — le lot ne fait jamais 404 pour ça) rejoint `failed` comme
  /// l'aurait fait un appel individuel en échec.
  Future<void> _load(List<String> slugs) async {
    final List<List<String>> chunks = <List<String>>[
      for (int i = 0; i < slugs.length; i += kRoutesBulkMaxGeometries)
        slugs.sublist(i, math.min(i + kRoutesBulkMaxGeometries, slugs.length)),
    ];
    final List<({Map<String, RouteDetailDto> loaded, BoundsDto? extent})>
    results = await Future.wait(
      chunks.map((List<String> chunk) async {
        try {
          final RoutesBulkResponse response = await _ref
              .read(routeRepositoryProvider)
              .getRoutesBulk(_key.teamSlug, chunk);
          return (
            loaded: <String, RouteDetailDto>{
              for (final RouteDetailDto route in response.routes)
                route.slug: route,
            },
            extent: response.extent,
          );
        } catch (_) {
          return (loaded: const <String, RouteDetailDto>{}, extent: null);
        }
      }),
    );
    if (!mounted) return;
    // Une réponse tardive ne ramène pas un parcours que le voyage a quitté.
    final List<String> live = slugs.where(_requestedSlugs.contains).toList();
    final Map<String, RouteDetailDto> loaded = <String, RouteDetailDto>{
      for (final result in results) ...result.loaded,
    };
    BoundsDto? extent = state.extent;
    for (final result in results) {
      extent = unionExtents(extent, result.extent);
    }
    state = state.copyWith(
      geometries: <String, RouteDetailDto>{
        ...state.geometries,
        ...{
          for (final String s in live)
            if (loaded[s] case final RouteDetailDto route) s: route,
        },
      },
      failed: <String>{
        ...state.failed.where(
          (String s) => !loaded.containsKey(s) && _requestedSlugs.contains(s),
        ),
        ...live.where((String s) => !loaded.containsKey(s)),
      },
      extent: extent,
    );
  }

  /// Réessaie ce qui a échoué.
  void retryFailed() {
    final List<String> failed = state.failed.toList();
    if (failed.isEmpty) return;
    state = state.copyWith(failed: const <String>{});
    unawaited(_load(failed));
  }
}
