import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderOrFamily;

import '../../api/pedalons_api_client.dart';
import '../auth/providers/auth_provider.dart';
import '../feed/providers/publication_feed_provider.dart';
import '../gpxtools/providers/gpx_preview_provider.dart';
import '../messaging/providers/messaging_signals.dart';
import '../routes/providers/route_list_provider.dart';
import 'change_signals.dart';
import 'change_invalidation.dart';
import 'change_stream_opener.dart';
import 'change_stream_service.dart';

/// Les listes paginées : invalidées, elles repartiraient du squelette ; chacune
/// a son époque (ledger `MOB-236`).
final Map<ProviderOrFamily, ChangeList> _pagedLists =
    <ProviderOrFamily, ChangeList>{
      publicationFeedProvider: ChangeList.feed,
      routeListProvider: ChangeList.routes,
      myGpxPreviewsProvider: ChangeList.previews,
    };

/// Comment le canal ouvre sa connexion : sur `dioProvider`, lu à chaque
/// ouverture (l'identité change, le client avec). Les tests le remplacent.
final changeStreamOpenerProvider = Provider<ChangeStreamOpener>(
  (Ref ref) =>
      (CancelToken cancel) => openChangeStream(ref.read(dioProvider), cancel),
);

/// L'horloge du canal (fin propre suivie d'une réouverture rapide, ledger
/// `MOB-237`) ; les tests la remplacent.
final changeStreamClockProvider = Provider<DateTime Function()>(
  (Ref ref) => DateTime.now,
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
/// * à chaque reconnexion où des signaux ont pu être perdus (ni la toute
///   première, ni celle qui suit de peu une fin propre :
///   [ChangeStreamService.onConnected]) et à chaque `resync`, les familles
///   calculées sont invalidées ; un événement invalide ce qu'il nomme
///   ([invalidateForChange]), les rafales regroupées ;
/// * les listes paginées et les géométries de carte ne sont jamais invalidées
///   (elles repartiraient d'un état vide) : elles se relisent sur place par
///   `changesEpochProvider` et `routeRevisionProvider` ;
/// * déconnexion de la personne : on ferme.
///
/// Monté une fois, à la racine (`PedalonsApp`). La valeur est le service,
/// pour les tests.
final changeStreamProvider = Provider<ChangeStreamService>((Ref ref) {
  // Les relectures sur place d'une rafale (une fenêtre du service, ou une
  // reconnexion) partent une fois, dans une microtâche : un `ROUTE` + `TRACK`
  // touchait trois fois le fil, N vignettes N fois (ledger `MOB-237`).
  final Set<ChangeList> pendingLists = <ChangeList>{};
  final Set<String?> pendingGeometries = <String?>{};
  bool flushScheduled = false;

  void flush() {
    flushScheduled = false;
    for (final ChangeList list in pendingLists) {
      ref.read(changesEpochProvider(list).notifier).state++;
    }
    pendingLists.clear();
    if (pendingGeometries.isNotEmpty) {
      // Un parcours nommé, ou tous (null) dès que l'un des signaux le veut.
      final String? slug =
          pendingGeometries.length == 1 && !pendingGeometries.contains(null)
          ? pendingGeometries.single
          : null;
      final RouteRevision current = ref.read(routeRevisionProvider);
      ref.read(routeRevisionProvider.notifier).state = (
        n: current.n + 1,
        slug: slug,
      );
      pendingGeometries.clear();
    }
  }

  void schedule() {
    if (flushScheduled) return;
    flushScheduled = true;
    scheduleMicrotask(flush);
  }

  void invalidate(ProviderOrFamily provider) {
    final ChangeList? list = _pagedLists[provider];
    if (list != null) {
      pendingLists.add(list);
      schedule();
    } else {
      ref.invalidate(provider);
    }
  }

  void reloadGeometries(String? routeSlug) {
    pendingGeometries.add(routeSlug);
    schedule();
  }

  // Les anciennes adresses vues pendant la session (ledger `MOB-289`).
  final FormerSlugs formerSlugs = FormerSlugs();

  bool disposed = false;
  final ChangeStreamService service = ChangeStreamService(
    opener: ref.watch(changeStreamOpenerProvider),
    batchWindow: ref.watch(changeBatchWindowProvider),
    now: ref.watch(changeStreamClockProvider),
    onConnected: (bool reconnect) {
      // Même à la première connexion : un message a pu partir entre la lecture
      // d'une conversation et l'ouverture du canal, et rien ne le redira.
      signalMessages(ref);
      if (reconnect) {
        invalidateAllComputed(invalidate, reloadGeometries: reloadGeometries);
      }
    },
    onChange: (event) => invalidateForChange(
      invalidate,
      event,
      reloadGeometries: reloadGeometries,
      formerSlugs: formerSlugs,
    ),
    onResync: () {
      signalMessages(ref);
      invalidateAllComputed(invalidate, reloadGeometries: reloadGeometries);
    },
    onMessages: (events) => signalMessages(ref, events),
    onLiveChanged: (bool live) {
      if (!disposed) ref.read(changeStreamLiveProvider.notifier).state = live;
    },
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

  // Un autre compte sans déconnexion (docs/LEDGER_*.md API-275) : le flux
  // ouvert porte le jeton du précédent.
  ref.listen<String?>(authProvider.select((s) => s.user?.id), (
    String? previous,
    String? next,
  ) {
    if (previous != null && next != null && previous != next) {
      service.stop();
      sync();
    }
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
    disposed = true;
    lifecycle.dispose();
    service.stop();
  });
  sync();
  return service;
});
