import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:dio/dio.dart';

import '../../api/generated/export.dart';
import 'sse_parser.dart';

/// Ouvre le flux : rend le corps découpé en événements une fois les
/// en-têtes reçus (200), lève [ChangeStreamBusy] sur un 503, toute autre
/// erreur telle quelle. [cancel] interrompt l'ouverture comme le flux.
typedef ChangeStreamOpener = Future<Stream<SseEvent>> Function(
  CancelToken cancel,
);

/// Le serveur est plein (503) : revenir après [retryAfter] (`Retry-After`).
class ChangeStreamBusy implements Exception {
  const ChangeStreamBusy(this.retryAfter);

  final Duration retryAfter;

  @override
  String toString() => 'ChangeStreamBusy(retryAfter: $retryAfter)';
}

/// Le délai de la reconnexion numéro [attempt] (0 pour la première) : il
/// double de 1 s à 30 s, et un tirage aléatoire en retire jusqu'à la moitié,
/// pour que les apps coupées par un redéploiement ne reviennent pas toutes
/// ensemble face au `ratelimit-api` de Traefik.
Duration reconnectDelay(int attempt, Random random) {
  final int capped = min(attempt, 5);
  final double seconds = min(30, pow(2, capped).toDouble());
  return Duration(
    milliseconds: (seconds * 1000 * (0.5 + random.nextDouble() / 2)).round(),
  );
}

/// Garde une connexion au canal de changements (`GET /api/me/changes`,
/// ledger `MOB-210`) tant qu'on ne l'arrête pas : la rouvre quand le serveur
/// la ferme (jeton expiré, redéploiement) ou qu'elle tombe, avec un délai
/// croissant et aléatoire remis à zéro à chaque connexion réussie.
///
/// Sans Riverpod ni Flutter : [opener] est la seule porte sur le réseau, ce
/// qui laisse les tests jouer un flux à la main.
class ChangeStreamService {
  ChangeStreamService({
    required this.opener,
    required this.onConnected,
    required this.onChange,
    required this.onResync,
    this.batchWindow = const Duration(milliseconds: 400),
    Future<void> Function(Duration)? wait,
    Random? random,
  }) : _wait = wait ?? ((Duration d) => Future<void>.delayed(d)),
       _random = random ?? Random();

  final ChangeStreamOpener opener;

  /// Appelé à chaque connexion ; `reconnect` vaut false pour la toute
  /// première du service (au lancement ou à la connexion de la personne : rien
  /// n'a pu être manqué), true ensuite (reprise du premier plan, reconnexion
  /// après une coupure : des événements ont pu être perdus).
  final void Function(bool reconnect) onConnected;

  /// Les événements reçus pendant [batchWindow], dédoublonnés (type, équipe,
  /// objet, id, natures) : le serveur en émet par rafales (rattrapage des
  /// vignettes, passe météo), une relecture par événement ferait autant de
  /// remises à zéro visibles.
  final void Function(ChangeEventDto event) onChange;

  /// La fenêtre de regroupement ; [Duration.zero] applique chaque événement
  /// tout de suite.
  final Duration batchWindow;

  /// `resync` du serveur, ou un événement illisible : tout relire.
  final void Function() onResync;

  final Future<void> Function(Duration) _wait;
  final Random _random;

  _Run? _run;
  bool _hadConnection = false;
  final Map<String, ChangeEventDto> _pending = <String, ChangeEventDto>{};
  Timer? _flushTimer;

  bool get running => _run != null;

  /// Ouvre la connexion et la maintient. Sans effet si elle l'est déjà.
  void start() {
    if (_run != null) return;
    final _Run run = _Run();
    _run = run;
    unawaited(_loop(run));
  }

  /// Ferme la connexion, ou l'ouverture en cours, et cesse de la rouvrir.
  void stop() {
    final _Run? run = _run;
    if (run == null) return;
    _run = null;
    run.cancel();
    // La reprise invalidera tout : les événements en attente n'ont plus lieu
    // d'être.
    _flushTimer?.cancel();
    _flushTimer = null;
    _pending.clear();
  }

  Future<void> _loop(_Run run) async {
    int attempt = 0;
    while (!run.cancelled) {
      Duration delay;
      try {
        final Stream<SseEvent> events = await opener(run.token);
        if (run.cancelled) return;
        attempt = 0;
        onConnected(_hadConnection);
        _hadConnection = true;
        await _consume(run, events);
        delay = reconnectDelay(attempt++, _random);
      } on ChangeStreamBusy catch (busy) {
        delay = busy.retryAfter + reconnectDelay(0, _random) ~/ 2;
      } catch (_) {
        delay = reconnectDelay(attempt++, _random);
      }
      if (run.cancelled) return;
      await Future.any<void>(<Future<void>>[_wait(delay), run.stopped.future]);
    }
  }

  Future<void> _consume(_Run run, Stream<SseEvent> events) {
    final Completer<void> done = Completer<void>();
    run.subscription = events.listen(
      (SseEvent e) {
        if (!run.cancelled) _handle(e);
      },
      onError: (Object error, StackTrace stack) {
        if (!done.isCompleted) done.completeError(error, stack);
      },
      onDone: () {
        if (!done.isCompleted) done.complete();
      },
      cancelOnError: true,
    );
    return Future.any<void>(<Future<void>>[done.future, run.stopped.future]);
  }

  void _handle(SseEvent event) {
    switch (event.event) {
      case 'change':
        final ChangeEventDto dto;
        try {
          dto = ChangeEventDto.fromJson(
            jsonDecode(event.data) as Map<String, Object?>,
          );
        } catch (_) {
          // Un signal qu'on ne sait pas lire est un signal perdu.
          _discardPending();
          onResync();
          return;
        }
        _enqueue(dto);
      case 'resync':
        _discardPending();
        onResync();
    }
  }

  void _enqueue(ChangeEventDto dto) {
    if (batchWindow == Duration.zero) {
      onChange(dto);
      return;
    }
    final String key =
        '${dto.type.name}|${dto.team}|${dto.slug}|${dto.id}|'
        '${(dto.natures.toList()..sort()).join(',')}';
    _pending.putIfAbsent(key, () => dto);
    // Un seul minuteur, armé par le premier événement : une rafale continue
    // est appliquée par tranches de [batchWindow], jamais repoussée.
    _flushTimer ??= Timer(batchWindow, _flush);
  }

  void _flush() {
    _flushTimer = null;
    final List<ChangeEventDto> batch = _pending.values.toList();
    _pending.clear();
    for (final ChangeEventDto dto in batch) {
      onChange(dto);
    }
  }

  void _discardPending() {
    _flushTimer?.cancel();
    _flushTimer = null;
    _pending.clear();
  }
}

class _Run {
  final CancelToken token = CancelToken();
  final Completer<void> stopped = Completer<void>();
  StreamSubscription<SseEvent>? subscription;
  bool cancelled = false;

  void cancel() {
    cancelled = true;
    // `parseSse` est un `async*` suspendu dans son `await for` : l'erreur
    // d'annulation que dio pousse ensuite dans le corps (le jeton ci-dessous)
    // arrive dans le futur de `cancel()`, sans pile. Elle est attendue : non
    // ignorée, c'était une erreur non attrapée à chaque déconnexion.
    subscription?.cancel().ignore();
    if (!token.isCancelled) token.cancel('stopped');
    if (!stopped.isCompleted) stopped.complete();
  }
}
