import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';
import '../domain/thread.dart';
import 'conversation_providers.dart';
import 'messaging_signals.dart';

/// Le rythme de relecture d'une conversation ouverte, canal coupé.
const Duration kThreadPoll = Duration(seconds: 30);

/// Les messages d'une conversation ouverte (ledger `MSG-2`) : la dernière
/// page, puis seulement ce qui a changé, demandé quand le canal le dit. En
/// mémoire, et oubliés à la fermeture de l'écran.
final threadProvider = AsyncNotifierProvider.autoDispose
    .family<ThreadNotifier, MessageThread, String>(ThreadNotifier.new);

class ThreadNotifier extends AsyncNotifier<MessageThread> {
  ThreadNotifier(this.conversationId);

  final String conversationId;

  Future<void>? _refreshing;
  bool _again = false;

  MessagingClient get _client => ref.read(messagingClientProvider);

  @override
  Future<MessageThread> build() async {
    final MessagingClient client = ref.watch(messagingClientProvider);
    ref.listen<MessageSignal>(messageSignalProvider, (
      MessageSignal? _,
      MessageSignal signal,
    ) {
      final Map<String, int>? revs = signal.revs;
      final int? rev = revs?[conversationId];
      if (revs != null && rev == null) return;
      if (rev != null && (state.value?.rev ?? -1) >= rev) return;
      unawaited(refresh());
    });
    Timer? poll;
    ref.listen<bool>(changeStreamLiveProvider, (bool? _, bool live) {
      poll?.cancel();
      poll = live
          ? null
          : Timer.periodic(kThreadPoll, (_) {
              if (appInForeground) unawaited(refresh());
            });
    }, fireImmediately: true);
    ref.onDispose(() => poll?.cancel());
    return MessageThread.fromPage(
      await client.listMessages(conversationId: conversationId),
    );
  }

  /// Demande ce qui a changé. Un signal reçu pendant la demande en refait une
  /// après : ce qu'il annonce a pu manquer la réponse en route.
  Future<void> refresh() {
    if (_refreshing case final Future<void> running) {
      _again = true;
      return running;
    }
    return _refreshing = _refresh().whenComplete(() => _refreshing = null);
  }

  Future<void> _refresh() async {
    do {
      _again = false;
      final MessageThread? held = state.value;
      // La première lecture est en route, ou a échoué : son écran propose de
      // réessayer.
      if (held == null) {
        if (state.isLoading) {
          try {
            await future;
          } catch (_) {
            return;
          }
          continue;
        }
        ref.invalidateSelf();
        return;
      }
      try {
        MessagesResponse answer = await _client.listMessages(
          conversationId: conversationId,
          sinceRev: held.rev,
        );
        final bool reset = answer.reset;
        if (reset) {
          answer = await _client.listMessages(conversationId: conversationId);
        }
        if (!ref.mounted) return;
        // Relu : un message a pu partir, une page plus ancienne arriver.
        state = AsyncData<MessageThread>(
          reset
              ? MessageThread.fromPage(answer)
              : (state.value ?? held).applyChanges(answer),
        );
      } catch (error, stackTrace) {
        if (!ref.mounted) return;
        // Plus du groupe, ou plus de l'équipe : ce qui a été lu part avec le
        // droit de le lire. Tout autre échec laisse la conversation affichée.
        if (isAccessRefused(error)) {
          state = AsyncError<MessageThread>(error, stackTrace);
        }
        return;
      }
    } while (_again);
  }

  /// La page qui précède.
  Future<void> loadOlder() async {
    final MessageThread? held = state.value;
    if (held == null || !held.hasOlder) return;
    final MessagesResponse page = await _client.listMessages(
      conversationId: conversationId,
      beforeSeq: held.messages.first.seq,
    );
    if (!ref.mounted) return;
    final MessageThread? now = state.value;
    if (now != null) state = AsyncData<MessageThread>(now.prependPage(page));
  }

  /// Un message envoyé ou corrigé d'ici, tel que le serveur l'a gardé.
  void applyOwn(MessageDto message) {
    final MessageThread? held = state.value;
    if (held != null) state = AsyncData<MessageThread>(held.applyOwn(message));
  }

  Future<void> edit(String messageId, String text) async {
    final MessageDto message = await _client.editMessage(
      conversationId: conversationId,
      messageId: messageId,
      body: MessageEditRequest(text: text),
    );
    if (!ref.mounted) return;
    applyOwn(message);
    invalidateConversations(ref.invalidate);
  }

  Future<void> delete(String messageId) async {
    await _client.deleteMessage(
      conversationId: conversationId,
      messageId: messageId,
    );
    if (!ref.mounted) return;
    invalidateConversations(ref.invalidate);
    await refresh();
  }

  /// Sans bruit : personne n'a rien demandé, le prochain message ou la
  /// prochaine visite marquera à nouveau. Rend faux si rien n'est parti.
  Future<bool> markRead(int seq) async {
    try {
      await _client.markConversationRead(
        conversationId: conversationId,
        body: ConversationReadRequest(seq: seq),
      );
    } catch (_) {
      return false;
    }
    if (ref.mounted) {
      invalidateConversations(ref.invalidate);
    }
    return true;
  }
}

/// Le serveur refuse cette conversation, ou ne la connaît plus.
bool isAccessRefused(Object? error) =>
    error is DioException &&
    (error.response?.statusCode == 403 || error.response?.statusCode == 404);
