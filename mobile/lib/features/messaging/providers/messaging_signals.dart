import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import 'conversation_providers.dart';

/// Le canal de changements est ouvert. Sinon, ce qui est affiché de la
/// messagerie se relit à intervalle.
final changeStreamLiveProvider = StateProvider<bool>((Ref ref) => false);

/// Ce que le canal vient de dire des conversations : jusqu'où chacune est
/// allée, ou [revs] nul quand des événements ont pu être perdus — tout ce qui
/// est ouvert se relit. [n] change à chaque signal.
typedef MessageSignal = ({int n, Map<String, int>? revs});

final messageSignalProvider = StateProvider<MessageSignal>(
  (Ref ref) => (n: 0, revs: null),
);

/// Rapporte les événements `message` (docs/LEDGER_*.md MSG-2). Sans [events],
/// ou vides : tout relire. Un événement sans `rev` dit seulement que la
/// personne a lu sur un autre appareil : ses compteurs, pas les messages.
void signalMessages(Ref ref, [List<MessageEventDto>? events]) {
  Map<String, int>? revs;
  if (events != null && events.isNotEmpty) {
    revs = <String, int>{};
    for (final MessageEventDto event in events) {
      final int rev = event.rev ?? 0;
      if (rev > (revs[event.conversationId] ?? -1)) {
        revs[event.conversationId] = rev;
      }
    }
  }
  if (revs == null) {
    ref.invalidate(conversationProvider);
  } else {
    for (final String id in revs.keys) {
      ref.invalidate(conversationProvider(id));
    }
  }
  invalidateConversations(ref.invalidate);
  final StateController<MessageSignal> signal = ref.read(
    messageSignalProvider.notifier,
  );
  signal.state = (n: signal.state.n + 1, revs: revs);
}

/// L'app est au premier plan : en poche, rien ne se relit à intervalle.
bool get appInForeground => switch (WidgetsBinding.instance.lifecycleState) {
  null || AppLifecycleState.resumed || AppLifecycleState.inactive => true,
  _ => false,
};
