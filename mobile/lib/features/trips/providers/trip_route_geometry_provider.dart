import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../routes/domain/track_key.dart';
import 'trip_detail_provider.dart';
import 'trip_tracks_provider.dart';

/// Le parcours d'une étape n'a pas pu être lu dans le lot de son voyage : le
/// lot l'a omis (inconnu, illisible) ou l'appel a échoué. « Réessayer » passe
/// par `TripTracksController.retryFailed`.
class TripRouteGeometryUnavailable implements Exception {
  const TripRouteGeometryUnavailable(this.key);

  final TripRouteKey key;

  @override
  String toString() => 'TripRouteGeometryUnavailable($key)';
}

/// Ce que la géométrie d'une étape lit du lot : le DTO, comparé **par
/// identité** — la comparaison profonde d'un `RouteDetailDto` parcourrait ses
/// milliers de sommets à chaque état du lot — et son échec.
@immutable
class _Slot {
  const _Slot(this.route, {required this.failed});

  final RouteDetailDto? route;
  final bool failed;

  @override
  bool operator ==(Object other) =>
      other is _Slot && identical(other.route, route) && other.failed == failed;

  @override
  int get hashCode => Object.hash(identityHashCode(route), failed);
}

/// La géométrie du parcours d'une étape, **lue dans `tripTracksProvider`**,
/// sans appel à elle (ledger `MOB-261`) : celle du lot, ou celle qu'une page a
/// demandée par `TripTracksController.ensure` au-delà du plafond.
///
/// **N'écrit rien** : un parcours ni dans le lot ni demandé reste en
/// chargement jusqu'à ce que la page appelle `ensure`. C'est la source de
/// `shownRouteProvider(TripRouteKey)`, donc du profil, des barres et des
/// montées d'une étape.
final tripRouteGeometryProvider = Provider.autoDispose
    .family<AsyncValue<RouteDetailDto>, TripRouteKey>((
      Ref ref,
      TripRouteKey key,
    ) {
      final _Slot slot = ref.watch(
        tripTracksProvider(
          TripKey(teamSlug: key.teamSlug, tripSlug: key.tripSlug),
        ).select(
          (TripTracksState s) => _Slot(
            s.geometryOf(key.routeSlug),
            failed:
                s.failed.contains(key.routeSlug) ||
                s.onDemandFailed.contains(key.routeSlug),
          ),
        ),
      );
      // Une géométrie détenue prime sur un échec : une relecture qui échoue
      // laisse l'ancienne à l'écran, comme sur la carte du voyage.
      if (slot.route case final RouteDetailDto route) {
        return AsyncValue<RouteDetailDto>.data(route);
      }
      if (slot.failed) {
        return AsyncValue<RouteDetailDto>.error(
          TripRouteGeometryUnavailable(key),
          StackTrace.current,
        );
      }
      return const AsyncValue<RouteDetailDto>.loading();
    });
