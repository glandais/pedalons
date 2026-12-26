import 'dart:async';
import 'dart:math';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';
import '../../../core/utils/api_error_handler.dart';
import '../../auth/domain/auth_state.dart';
import '../../auth/providers/auth_provider.dart';
import '../data/outbox_storage.dart';
import '../domain/pending_message.dart';
import 'conversation_providers.dart';
import 'messaging_signals.dart';
import 'thread_provider.dart';

/// Le rythme des nouveaux essais d'un message retenu par le réseau.
const Duration kOutboxRetry = Duration(seconds: 10);

/// Au-delà, un message en attente ne part plus seul : « on part dans cinq
/// minutes » ne doit pas arriver le lendemain.
const Duration kOutboxExpiry = Duration(hours: 24);

/// L'horloge de la file, remplacée dans les tests.
final Provider<DateTime Function()> outboxClockProvider =
    Provider<DateTime Function()>((Ref ref) => DateTime.now);

/// Ce qui est écrit ici et pas encore confirmé (ledger `MSG-2`). Montée à la
/// racine : un message retenu part au retour du réseau, conversation fermée.
///
/// Une file par compte : elle se relit quand la personne change, et un envoi
/// en cours pour le compte précédent n'y écrit plus.
final outboxProvider = NotifierProvider<OutboxNotifier, List<PendingMessage>>(
  OutboxNotifier.new,
);

class OutboxNotifier extends Notifier<List<PendingMessage>> {
  String? _userId;
  Completer<void> _loaded = Completer<void>();
  Timer? _timer;

  /// Une conversation est vidée par un seul envoi à la fois, dans l'ordre où
  /// ses messages ont été écrits.
  final Set<String> _flushing = <String>{};
  Future<void> _writes = Future<void>.value();

  @override
  List<PendingMessage> build() {
    final String? userId = ref.watch(
      authProvider.select(
        (AuthState s) => s.isAuthenticated ? s.user?.id : null,
      ),
    );
    _userId = userId;
    _flushing.clear();
    _loaded = Completer<void>();
    ref.listen<MessageSignal>(messageSignalProvider, (
      MessageSignal? _,
      MessageSignal signal,
    ) {
      // La connexion vient de revenir.
      if (signal.revs == null) flushAll();
    });
    ref.onDispose(() {
      _timer?.cancel();
      _timer = null;
    });
    if (userId != null) unawaited(_load(userId, _loaded));
    return const <PendingMessage>[];
  }

  bool _current(String? userId) => ref.mounted && _userId == userId;

  Future<void> _load(String userId, Completer<void> loaded) async {
    List<PendingMessage> stored;
    try {
      stored = await ref.read(outboxStorageProvider).read(userId);
    } catch (_) {
      // Illisible : rien à renvoyer, l'écriture suivante la remplace.
      stored = const <PendingMessage>[];
    }
    if (_current(userId) && stored.isNotEmpty) {
      state = <PendingMessage>[...stored, ...state];
    }
    loaded.complete();
    if (_current(userId)) flushAll();
  }

  /// Montre le message tout de suite, le garde, et l'envoie.
  void send(String conversationId, String text, {int? replyToSeq}) {
    if (_userId == null) return;
    state = <PendingMessage>[
      ...state,
      PendingMessage(
        clientId: _uuid(),
        conversationId: conversationId,
        text: text,
        writtenAt: ref.read(outboxClockProvider)(),
        replyToSeq: replyToSeq,
        status: PendingStatus.sending,
      ),
    ];
    _save();
    unawaited(_flush(conversationId));
  }

  /// La personne le renvoie : son attente repart de zéro.
  void retry(PendingMessage message) {
    _replace(
      message.clientId,
      (PendingMessage m) =>
          m.to(PendingStatus.waiting, at: ref.read(outboxClockProvider)()),
    );
    unawaited(_flush(message.conversationId));
  }

  void discard(PendingMessage message) => _remove(message.clientId);

  /// Le compte est supprimé : ses messages en attente partent avec lui.
  Future<void> clear(String userId) {
    if (_current(userId)) state = const <PendingMessage>[];
    return _write(userId, const <PendingMessage>[]);
  }

  void flushAll() {
    for (final String id in <String>{
      for (final PendingMessage m in state)
        if (m.status != PendingStatus.failed) m.conversationId,
    }) {
      unawaited(_flush(id));
    }
  }

  Future<void> _flush(String conversationId) async {
    final String? userId = _userId;
    if (userId == null) return;
    // Un message gardé d'avant part avant celui qu'on vient d'écrire.
    await _loaded.future;
    if (!_current(userId) || !_flushing.add(conversationId)) return;
    try {
      while (_current(userId)) {
        final PendingMessage? next = state
            .where(
              (PendingMessage m) =>
                  m.conversationId == conversationId &&
                  m.status != PendingStatus.failed,
            )
            .firstOrNull;
        if (next == null) return;
        final DateTime now = ref.read(outboxClockProvider)();
        if (now.difference(next.writtenAt) > kOutboxExpiry) {
          _replace(
            next.clientId,
            (PendingMessage m) => m.to(PendingStatus.failed),
          );
          continue;
        }
        _replace(
          next.clientId,
          (PendingMessage m) => m.to(PendingStatus.sending),
          save: false,
        );
        try {
          final MessageDto sent = await ref
              .read(messagingClientProvider)
              .sendMessage(
                conversationId: conversationId,
                body: MessageRequest(
                  clientId: next.clientId,
                  text: next.text,
                  replyToSeq: next.replyToSeq,
                ),
              );
          if (!_current(userId)) {
            // Parti, mais la personne a changé entre-temps : sa file sur
            // l'appareil le dit encore à envoyer, et le même identifiant n'en
            // fera qu'un message.
            return;
          }
          if (ref.read(threadProvider(conversationId).exists)) {
            final ThreadNotifier thread = ref.read(
              threadProvider(conversationId).notifier,
            );
            thread.applyOwn(sent);
            unawaited(thread.refresh());
          }
          _remove(next.clientId);
          invalidateConversations(ref.invalidate);
        } catch (error, stackTrace) {
          if (!_current(userId)) return;
          final int? status = error is DioException
              ? error.response?.statusCode
              : null;
          if (error is DioException &&
              (status == null || status >= 500 || status == 401)) {
            // Pas de réponse, ou aucune qui dise non : le message est
            // peut-être même arrivé. Le même identifiant tranchera.
            _replace(
              next.clientId,
              (PendingMessage m) => m.to(PendingStatus.waiting),
            );
            return;
          }
          final String reason = resolveApiError(error, stackTrace).message;
          _replace(
            next.clientId,
            (PendingMessage m) => m.to(PendingStatus.failed, error: reason),
          );
        }
      }
    } finally {
      if (_current(userId)) _flushing.remove(conversationId);
    }
  }

  void _replace(
    String clientId,
    PendingMessage Function(PendingMessage) change, {
    bool save = true,
  }) {
    state = <PendingMessage>[
      for (final PendingMessage m in state)
        if (m.clientId == clientId) change(m) else m,
    ];
    if (save) _save();
    _arm();
  }

  void _remove(String clientId) {
    state = <PendingMessage>[
      for (final PendingMessage m in state)
        if (m.clientId != clientId) m,
    ];
    _save();
    _arm();
  }

  /// Un essai toutes les [kOutboxRetry], tant que quelque chose attend.
  void _arm() {
    final bool waiting = state.any(
      (PendingMessage m) => m.status == PendingStatus.waiting,
    );
    if (!waiting) {
      _timer?.cancel();
      _timer = null;
      return;
    }
    _timer ??= Timer.periodic(kOutboxRetry, (_) {
      if (appInForeground) flushAll();
    });
  }

  void _save() {
    final String? userId = _userId;
    if (userId == null) return;
    // Rien ne s'écrit avant d'avoir relu ce qui était gardé.
    unawaited(
      _loaded.future.then((_) {
        if (_current(userId)) return _write(userId, state);
      }),
    );
  }

  /// Les écritures l'une après l'autre : la dernière est la bonne.
  Future<void> _write(String userId, List<PendingMessage> messages) {
    final OutboxStorage storage = ref.read(outboxStorageProvider);
    return _writes = _writes.then((_) async {
      try {
        await storage.write(userId, messages);
      } catch (_) {
        // Reste en mémoire, et part si l'app reste ouverte.
      }
    });
  }

  static String _uuid() {
    final Random random = Random.secure();
    final List<int> bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final String hex = <String>[
      for (final int b in bytes) b.toRadixString(16).padLeft(2, '0'),
    ].join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-'
        '${hex.substring(12, 16)}-${hex.substring(16, 20)}-'
        '${hex.substring(20)}';
  }
}
