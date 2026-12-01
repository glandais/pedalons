import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderOrFamily;

import '../../api/pedalons_api_client.dart';
import '../auth/providers/auth_provider.dart';
import '../feed/providers/publication_feed_provider.dart';
import '../gpxtools/providers/gpx_preview_provider.dart';
import '../routes/providers/route_list_provider.dart';
import 'change_signals.dart';
import 'change_invalidation.dart';
import 'change_stream_opener.dart';
import 'change_stream_service.dart';

/// Les listes paginées : invalidées, elles repartiraient du squelette.
final Set<ProviderOrFamily> _pagedLists = <ProviderOrFamily>{
  publicationFeedProvider,
  routeListProvider,
  myGpxPreviewsProvider,
};

/// Comment le canal ouvre sa connexion : sur `dioProvider`, lu à chaque
/// ouverture (l'identité change, le client avec). Les tests le remplacent.
final changeStreamOpenerProvider = Provider<ChangeStreamOpener>(
  (Ref ref) =>
      (CancelToken cancel) => openChangeStream(ref.read(dioProvider), cancel),
);

/// La fenêtre de regroupement des événements ; les tests la remplacent.
final changeBatchWindowProvider = Provider<Duration>(
  (Ref ref) => const Duration(milliseconds: 400),
);

/// Le canal de changements (ledger `MOB-210`) : ouvert tant qu'une personne
/// est connectée **et** que l'app est au premier plan.
///
/// * `hidden` / `paused` : on se déconnecte, un téléphone en poche ne tient
///   pas une connexion ouverte ; `resumed` : on se reconnecte ;
/// * à chaque reconnexion (pas à la toute première : rien n'a pu être
///   manqué) et à chaque `resync`, les familles calculées sont invalidées
///   (des signaux ont pu être perdus) ; un événement invalide ce qu'il nomme
///   ([invalidateForChange]), les rafales regroupées ;
/// * les listes paginées et les géométries de carte ne sont jamais invalidées
///   (elles repartiraient d'un état vide) : elles se relisent sur place par
///   `changesEpochProvider` et `routeRevisionProvider` ;
/// * déconnexion de la personne : on ferme.
///
/// Monté une fois, à la racine (`PedalonsApp`). La valeur est le service,
/// pour les tests.
final changeStreamProvider = Provider<ChangeStreamService>((Ref ref) {
  void invalidate(ProviderOrFamily provider) {
    if (_pagedLists.contains(provider)) {
      ref.read(changesEpochProvider.notifier).state++;
    } else {
      ref.invalidate(provider);
    }
  }

  void reloadGeometries(String? routeSlug) {
    final RouteRevision current = ref.read(routeRevisionProvider);
    ref.read(routeRevisionProvider.notifier).state = (
      n: current.n + 1,
      slug: routeSlug,
    );
  }

  final ChangeStreamService service = ChangeStreamService(
    opener: ref.watch(changeStreamOpenerProvider),
    batchWindow: ref.watch(changeBatchWindowProvider),
    onConnected: (bool reconnect) {
      if (reconnect) {
        invalidateAllComputed(invalidate, reloadGeometries: reloadGeometries);
      }
    },
    onChange: (event) => invalidateForChange(
      invalidate,
      event,
      reloadGeometries: reloadGeometries,
    ),
    onResync: () =>
        invalidateAllComputed(invalidate, reloadGeometries: reloadGeometries),
  );

  bool signedIn = ref.read(authProvider).isAuthenticated;
  bool foreground = switch (WidgetsBinding.instance.lifecycleState) {
    AppLifecycleState.paused ||
    AppLifecycleState.hidden ||
    AppLifecycleState.detached => false,
    _ => true,
  };

  void sync() {
    if (signedIn && foreground) {
      service.start();
    } else {
      service.stop();
    }
  }

  ref.listen<bool>(authProvider.select((s) => s.isAuthenticated), (
    bool? _,
    bool next,
  ) {
    signedIn = next;
    sync();
  });

  final AppLifecycleListener lifecycle = AppLifecycleListener(
    onHide: () {
      foreground = false;
      sync();
    },
    onResume: () {
      foreground = true;
      sync();
    },
  );

  ref.onDispose(() {
    lifecycle.dispose();
    service.stop();
  });
  sync();
  return service;
});
