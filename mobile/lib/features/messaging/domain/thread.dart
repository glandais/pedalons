import '../../../api/generated/export.dart';

/// Ce que l'app tient d'une conversation (ledger `MSG-2`) : ses derniers
/// messages, sans trou, du plus ancien au plus récent. Le pendant du site,
/// `lib/messaging/thread.ts`.
class MessageThread {
  const MessageThread({
    required this.messages,
    required this.rev,
    required this.firstSeq,
    required this.lastSeq,
  });

  /// Depuis la dernière page, rendue du plus récent au plus ancien.
  factory MessageThread.fromPage(MessagesResponse page) => MessageThread(
    messages: page.messages.reversed.toList(),
    rev: page.rev,
    firstSeq: page.firstSeq,
    lastSeq: page.lastSeq,
  );

  final List<MessageDto> messages;

  /// Ce depuis quoi demander les changements.
  final int rev;

  /// Le premier message qui reste à lire.
  final int firstSeq;

  /// Le dernier de la conversation, pour ce que l'app en sait.
  final int lastSeq;

  bool get hasOlder => messages.isNotEmpty && messages.first.seq > firstSeq;

  /// Chaque message une fois, dans son dernier état ; rien de plus ancien que
  /// ce qui est tenu, qui laisserait un trou.
  List<MessageDto> _merge(Iterable<MessageDto> received) {
    final int oldest = messages.isEmpty ? 0 : messages.first.seq;
    final Map<int, MessageDto> bySeq = <int, MessageDto>{
      for (final MessageDto m in messages) m.seq: m,
    };
    for (final MessageDto m in received) {
      final MessageDto? known = bySeq[m.seq];
      if (m.seq < oldest || (known != null && known.rev > m.rev)) continue;
      bySeq[m.seq] = m;
    }
    return bySeq.values.toList()
      ..sort((MessageDto a, MessageDto b) => a.seq.compareTo(b.seq));
  }

  /// La réponse à `sinceRev` ; appliquée deux fois, ou tard, elle ne change
  /// rien de plus.
  MessageThread applyChanges(MessagesResponse changes) => MessageThread(
    messages: _merge(changes.messages)
        .where((MessageDto m) => m.seq >= changes.firstSeq)
        .toList(),
    rev: _max(rev, changes.rev),
    firstSeq: _max(firstSeq, changes.firstSeq),
    lastSeq: _max(lastSeq, changes.lastSeq),
  );

  /// La page qui précède le plus ancien message tenu.
  MessageThread prependPage(MessagesResponse page) {
    final Set<int> known = <int>{for (final MessageDto m in messages) m.seq};
    return MessageThread(
      messages: <MessageDto>[
        ...page.messages.reversed.where(
          (MessageDto m) => !known.contains(m.seq),
        ),
        ...messages,
      ],
      rev: rev,
      firstSeq: page.firstSeq,
      lastSeq: lastSeq,
    );
  }

  /// La réponse du serveur à un message envoyé ou corrigé ici. [rev] ne bouge
  /// pas : ce que d'autres ont écrit juste avant reste à demander.
  MessageThread applyOwn(MessageDto message) => MessageThread(
    messages: _merge(<MessageDto>[message]),
    rev: rev,
    firstSeq: firstSeq,
    lastSeq: _max(lastSeq, message.seq),
  );

  static int _max(int a, int b) => a > b ? a : b;
}
