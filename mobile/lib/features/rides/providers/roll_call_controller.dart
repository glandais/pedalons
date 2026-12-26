import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart' show AppLifecycleListener;
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../core/utils/api_error_handler.dart';
import '../../auth/domain/auth_state.dart';
import '../../auth/providers/auth_provider.dart';
import '../data/ride_repository.dart';
import '../data/roll_call_queue.dart';

/// Le regroupement des touchers avant un envoi.
const Duration kRollCallSendDelay = Duration(milliseconds: 300);

/// Les attentes entre deux essais, la dernière répétée.
const List<Duration> kRollCallRetryDelays = <Duration>[
  Duration(seconds: 5),
  Duration(seconds: 15),
  Duration(seconds: 60),
];

/// Le plus de coches qu'un envoi porte (contrat).
const int kRollCallBatch = 200;

/// Le pointage d'un groupe, tel qu'il est connu en mémoire.
class RollCallGroupState {
  const RollCallGroupState({
    this.teamSlug = '',
    this.rideSlug = '',
    this.list,
    this.loadError,
    this.lost = 0,
    this.lostReason,
    this.gone = const <String>[],
  });

  final String teamSlug;
  final String rideSlug;

  /// La dernière liste lue ou rendue par un envoi, jamais écrite sur
  /// l'appareil.
  final RollCallDto? list;
  final String? loadError;

  /// Les coches que le serveur a refusées pour de bon, et pourquoi.
  final int lost;
  final String? lostReason;

  /// Les personnes cochées qui ne sont plus dans le groupe.
  final List<String> gone;

  RollCallGroupState copyWith({
    String? teamSlug,
    String? rideSlug,
    RollCallDto? Function()? list,
    String? Function()? loadError,
    int? lost,
    String? Function()? lostReason,
    List<String>? gone,
  }) => RollCallGroupState(
    teamSlug: teamSlug ?? this.teamSlug,
    rideSlug: rideSlug ?? this.rideSlug,
    list: list == null ? this.list : list(),
    loadError: loadError == null ? this.loadError : loadError(),
    lost: lost ?? this.lost,
    lostReason: lostReason == null ? this.lostReason : lostReason(),
    gone: gone ?? this.gone,
  );
}

class RollCallState {
  const RollCallState({
    this.pending = const <String, RollCallEntry>{},
    this.groups = const <String, RollCallGroupState>{},
    this.persisted = true,
    this.unseenLost = 0,
  });

  /// La file du compte, par groupe.
  final Map<String, RollCallEntry> pending;
  final Map<String, RollCallGroupState> groups;

  /// Faux : l'appareil n'a pas pu garder la file.
  final bool persisted;

  /// Les coches perdues du compte que personne n'a encore vues, gardées d'un
  /// lancement à l'autre.
  final int unseenLost;

  RollCallGroupState group(String groupId) =>
      groups[groupId] ?? const RollCallGroupState();

  int pendingIn(Iterable<String> groupIds) => groupIds.fold(
    0,
    (int n, String id) => n + (pending[id]?.marks.length ?? 0),
  );

  /// Ce que l'écran montre : la liste du serveur, les coches en attente
  /// par-dessus.
  bool presentOf(String groupId, RollCallPersonDto person) =>
      pending[groupId]?.marks[person.user.id] ?? person.present;
}

/// Le pointage au départ (ledger `API-348`) : la file écrite avant tout envoi,
/// les envois et leurs reprises. Vit tant que le compte est le même ; rien ne
/// part sous un autre compte que celui de la file.
class RollCallController extends Notifier<RollCallState> {
  String? _userId;

  /// Change avec le compte : une réponse d'avant n'est plus lue.
  int _generation = 0;
  final Map<String, Timer> _timers = <String, Timer>{};
  final Set<String> _sending = <String>{};
  final Map<String, int> _attempts = <String, int>{};

  /// Compte les réponses d'envoi : une lecture partie avant est périmée.
  final Map<String, int> _writes = <String, int>{};

  RollCallQueue get _queue => ref.read(rollCallQueueProvider);

  @override
  RollCallState build() {
    _userId = ref.watch(authProvider.select((AuthState s) => s.user?.id));
    _generation++;
    _sending.clear();
    _attempts.clear();
    _writes.clear();
    final AppLifecycleListener lifecycle = AppLifecycleListener(
      onResume: () {
        ref.read(rollCallQueueProvider).purge();
        _readQueue();
        flushAll();
      },
    );
    ref.onDispose(() {
      lifecycle.dispose();
      for (final Timer t in _timers.values) {
        t.cancel();
      }
      _timers.clear();
    });
    final String? userId = _userId;
    if (userId == null) return const RollCallState();
    final RollCallQueue queue = ref.watch(rollCallQueueProvider);
    final Map<String, RollCallEntry> pending = queue.read(userId);
    // Ce qu'un lancement précédent n'a pas envoyé part sans attendre qu'on
    // rouvre la sortie.
    final int generation = _generation;
    scheduleMicrotask(() {
      if (!ref.mounted || generation != _generation) return;
      for (final String id in pending.keys) {
        unawaited(flush(id));
      }
    });
    return RollCallState(
      pending: pending,
      persisted: queue.persisted(userId),
      unseenLost: queue.lost(userId),
    );
  }

  /// Faux dès que le compte a changé, même avant que le contrôleur ne soit
  /// reconstruit.
  bool _isCurrent(int generation, String account) =>
      ref.mounted &&
      generation == _generation &&
      ref.read(authProvider).user?.id == account;

  /// La page de la sortie s'ouvre : ses coches en attente suivent l'adresse
  /// actuelle de la sortie et repartent.
  Future<void> openRide(
    String teamSlug,
    String rideSlug,
    Iterable<String> groupIds,
  ) async {
    final String? userId = _userId;
    final int generation = _generation;
    if (userId == null || !_isCurrent(generation, userId)) return;
    for (final String id in groupIds) {
      final RollCallEntry? entry = state.pending[id];
      if (entry == null) continue;
      if (entry.teamSlug != teamSlug || entry.rideSlug != rideSlug) {
        await _queue.put(
          userId,
          id,
          RollCallEntry(
            teamSlug: teamSlug,
            rideSlug: rideSlug,
            marks: entry.marks,
            savedAt: entry.savedAt,
          ),
        );
      }
    }
    if (!_isCurrent(generation, userId)) return;
    _readQueue();
    for (final String id in groupIds) {
      if (state.pending.containsKey(id)) unawaited(flush(id));
    }
  }

  /// Lit la liste d'un groupe. Sans réseau, la dernière lue reste.
  Future<void> load(String teamSlug, String rideSlug, String groupId) async {
    final int generation = _generation;
    final String? account = _userId;
    if (account == null || !_isCurrent(generation, account)) return;
    final int writes = _writes[groupId] ?? 0;
    _update(
      groupId,
      (RollCallGroupState g) => g.copyWith(
        teamSlug: teamSlug,
        rideSlug: rideSlug,
        loadError: () => null,
      ),
    );
    try {
      final RollCallDto list = await ref
          .read(rideRepositoryProvider)
          .getRollCall(teamSlug, rideSlug, groupId);
      if (!_isCurrent(generation, account)) return;
      _update(
        groupId,
        (RollCallGroupState g) => g.copyWith(
          list: writes == (_writes[groupId] ?? 0) ? () => list : null,
        ),
      );
      if (state.pending.containsKey(groupId)) unawaited(flush(groupId));
    } catch (error, stackTrace) {
      if (!_isCurrent(generation, account)) return;
      final ApiError resolved = resolveApiError(error, stackTrace);
      final bool refused = _refuses(error, resolved);
      _update(
        groupId,
        (RollCallGroupState g) => g.copyWith(
          // Un refus : les noms n'ont plus à rester à l'écran.
          list: refused ? () => null : null,
          loadError: () => resolved.message,
        ),
      );
      // L'envoi dira combien de coches sont perdues.
      if (refused && state.pending.containsKey(groupId)) {
        unawaited(flush(groupId));
      }
    }
  }

  /// Un toucher : écrit dans la file, puis envoyé.
  Future<void> mark({
    required String teamSlug,
    required String rideSlug,
    required String groupId,
    required String userId,
    required bool present,
  }) async {
    final String? account = _userId;
    if (account == null || !_isCurrent(_generation, account)) return;
    final RollCallEntry? entry = state.pending[groupId];
    final Future<void> written = _queue.put(
      account,
      groupId,
      RollCallEntry(
        teamSlug: teamSlug,
        rideSlug: rideSlug,
        marks: <String, bool>{...?entry?.marks, userId: present},
        savedAt: ref.read(rollCallClockProvider)(),
      ),
    );
    _readQueue();
    _update(
      groupId,
      (RollCallGroupState g) =>
          g.copyWith(teamSlug: teamSlug, rideSlug: rideSlug),
    );
    _schedule(groupId, kRollCallSendDelay);
    final int generation = _generation;
    await written;
    if (_isCurrent(generation, account)) _readQueue();
  }

  void flushAll() {
    for (final String id in state.pending.keys.toList()) {
      unawaited(flush(id));
    }
  }

  /// Envoie les coches d'un groupe. Un seul envoi à la fois par groupe.
  Future<void> flush(String groupId) async {
    final String? account = _userId;
    final RollCallEntry? entry = state.pending[groupId];
    _timers.remove(groupId)?.cancel();
    if (account == null || entry == null || _sending.contains(groupId)) return;
    // Jamais sous le jeton d'un autre compte.
    if (!_isCurrent(_generation, account)) return;
    final Map<String, bool> sent = Map<String, bool>.fromEntries(
      entry.marks.entries.take(kRollCallBatch),
    );
    final int generation = _generation;
    _sending.add(groupId);
    try {
      final RollCallDto list = await ref
          .read(rideRepositoryProvider)
          .markRollCall(entry.teamSlug, entry.rideSlug, groupId, sent);
      // Le compte a changé pendant l'envoi : la file reste telle quelle.
      if (!_isCurrent(generation, account)) {
        if (generation == _generation) _sending.remove(groupId);
        return;
      }
      _sending.remove(groupId);
      _attempts.remove(groupId);
      _writes[groupId] = (_writes[groupId] ?? 0) + 1;
      await _confirm(account, groupId, sent, list);
      if (!_isCurrent(generation, account)) return;
      if (state.pending.containsKey(groupId)) {
        _schedule(groupId, kRollCallSendDelay);
      }
    } catch (error, stackTrace) {
      if (!_isCurrent(generation, account)) {
        if (generation == _generation) _sending.remove(groupId);
        return;
      }
      _sending.remove(groupId);
      final ApiError resolved = resolveApiError(error, stackTrace);
      if (_refuses(error, resolved)) {
        await _drop(account, groupId, resolved.message);
        return;
      }
      final int attempt = _attempts[groupId] ?? 0;
      _attempts[groupId] = attempt + 1;
      _schedule(
        groupId,
        kRollCallRetryDelays[attempt.clamp(0, kRollCallRetryDelays.length - 1)],
      );
    }
  }

  /// La personne a lu le message des coches perdues.
  void dismissLost(Iterable<String> groupIds) {
    final String? account = _userId;
    if (account == null) return;
    int seen = 0;
    for (final String id in groupIds) {
      seen += state.group(id).lost + state.group(id).gone.length;
    }
    unawaited(_queue.seeLost(account, seen));
    _readQueue();
    for (final String id in groupIds) {
      if (!state.groups.containsKey(id)) continue;
      _update(
        id,
        (RollCallGroupState g) =>
            g.copyWith(lost: 0, lostReason: () => null, gone: const <String>[]),
      );
    }
  }

  /// L'annonce au niveau de l'app a été vue : tout ce qui était perdu.
  void dismissAllLost() {
    final String? account = _userId;
    if (account == null) return;
    unawaited(_queue.seeLost(account, _queue.lost(account)));
    _readQueue();
    for (final String id in state.groups.keys.toList()) {
      _update(
        id,
        (RollCallGroupState g) =>
            g.copyWith(lost: 0, lostReason: () => null, gone: const <String>[]),
      );
    }
  }

  /// Une réponse qui ne changera pas en réessayant. Sans réponse, un 5xx, une
  /// session à renouveler, un quota, ou un 4xx sans code métier (la page d'un
  /// intermédiaire, pas le serveur) : on garde.
  bool _refuses(Object error, ApiError resolved) {
    if (resolved.code == 'ROLL_CALL_CLOSED') return true;
    final int? status = error is DioException
        ? error.response?.statusCode
        : null;
    return resolved.code != null &&
        status != null &&
        status >= 400 &&
        status < 500 &&
        !const <int>[401, 408, 429].contains(status);
  }

  Future<void> _confirm(
    String account,
    String groupId,
    Map<String, bool> sent,
    RollCallDto list,
  ) async {
    final Set<String> registered = <String>{
      for (final RollCallPersonDto p in list.people) p.user.id,
    };
    final Map<String, String> names = <String, String>{
      for (final RollCallPersonDto p
          in state.group(groupId).list?.people ?? const <RollCallPersonDto>[])
        p.user.id: p.user.displayName,
    };
    final List<String> gone = <String>[];
    int unnamed = 0;
    final RollCallEntry? entry = state.pending[groupId];
    final Map<String, bool> left = <String, bool>{...?entry?.marks};
    for (final MapEntry<String, bool> m in sent.entries) {
      if (!registered.contains(m.key)) {
        left.remove(m.key);
        final String? name = names[m.key];
        if (name == null) {
          unnamed++;
        } else {
          gone.add(name);
        }
      } else if (left[m.key] == m.value) {
        // Recochée pendant l'envoi : elle reste dans la file.
        left.remove(m.key);
      }
    }
    final Future<void> written = entry == null
        ? Future<void>.value()
        : _queue.put(
            account,
            groupId,
            RollCallEntry(
              teamSlug: entry.teamSlug,
              rideSlug: entry.rideSlug,
              marks: left,
              savedAt: entry.savedAt,
            ),
          );
    final Future<void> counted = gone.isEmpty && unnamed == 0
        ? Future<void>.value()
        : _queue.addLost(account, gone.length + unnamed);
    // La liste et la file dans le même cadre : la coche ne clignote pas.
    _readQueue();
    _update(
      groupId,
      (RollCallGroupState g) => g.copyWith(
        teamSlug: entry?.teamSlug,
        rideSlug: entry?.rideSlug,
        list: () => list,
        loadError: () => null,
        lost: g.lost + unnamed,
        gone: <String>[...g.gone, ...gone],
      ),
    );
    await written;
    await counted;
  }

  Future<void> _drop(String account, String groupId, String reason) async {
    final RollCallEntry? entry = state.pending[groupId];
    final Future<void> written = _queue.put(account, groupId, null);
    final Future<void> counted = _queue.addLost(
      account,
      entry?.marks.length ?? 0,
    );
    _readQueue();
    _update(
      groupId,
      (RollCallGroupState g) => g.copyWith(
        teamSlug: entry?.teamSlug,
        rideSlug: entry?.rideSlug,
        lost: g.lost + (entry?.marks.length ?? 0),
        lostReason: () => reason,
      ),
    );
    await written;
    await counted;
  }

  void _schedule(String groupId, Duration delay) {
    _timers.remove(groupId)?.cancel();
    _timers[groupId] = Timer(delay, () => unawaited(flush(groupId)));
  }

  void _readQueue() {
    final String? account = _userId;
    if (account == null) return;
    state = RollCallState(
      pending: _queue.read(account),
      groups: state.groups,
      persisted: _queue.persisted(account),
      unseenLost: _queue.lost(account),
    );
  }

  void _update(
    String groupId,
    RollCallGroupState Function(RollCallGroupState) change,
  ) {
    state = RollCallState(
      pending: state.pending,
      groups: <String, RollCallGroupState>{
        ...state.groups,
        groupId: change(state.group(groupId)),
      },
      persisted: state.persisted,
      unseenLost: state.unseenLost,
    );
  }
}

final NotifierProvider<RollCallController, RollCallState> rollCallProvider =
    NotifierProvider<RollCallController, RollCallState>(RollCallController.new);
