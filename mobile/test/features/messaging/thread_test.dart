import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/messaging/domain/thread.dart';

import 'messaging_fixtures.dart';

MessagesResponse _page(
  List<MessageDto> messages, {
  int rev = 20,
  int firstSeq = 1,
  int lastSeq = 10,
}) => MessagesResponse(
  reset: false,
  rev: rev,
  firstSeq: firstSeq,
  lastSeq: lastSeq,
  messages: messages,
);

List<int> _seqs(MessageThread t) => <int>[
  for (final MessageDto m in t.messages) m.seq,
];

/// Ce que l'app tient d'une conversation : ni trou ni doublon, dans quelque
/// ordre que les réponses arrivent (ledger `MSG-2`). Les cas du site,
/// `thread.test.ts`.
void main() {
  final MessageThread thread = MessageThread.fromPage(
    _page(<MessageDto>[message(10), message(9), message(8)]),
  );

  test('la dernière page se lit du plus ancien au plus récent', () {
    expect(_seqs(thread), <int>[8, 9, 10]);
    expect(thread.hasOlder, isTrue);
  });

  test(
    'les changements s\'ajoutent, corrigent, et ne comptent qu\'une fois',
    () {
      final MessagesResponse changes = _page(<MessageDto>[
        message(9, rev: 21, text: 'corrigé'),
        message(11, rev: 22),
      ], rev: 22);
      final MessageThread once = thread.applyChanges(changes);
      expect(_seqs(once), <int>[8, 9, 10, 11]);
      expect(once.messages[1].text, 'corrigé');
      expect(once.rev, 22);
      expect(once.applyChanges(changes).messages, once.messages);
    },
  );

  test('un changement plus ancien que ce qui est tenu ferait un trou', () {
    final MessageThread after = thread.applyChanges(
      _page(<MessageDto>[message(3, rev: 21)], rev: 21),
    );
    expect(_seqs(after), <int>[8, 9, 10]);
  });

  test('jamais de retour à un état antérieur d\'un message', () {
    final MessageThread late = thread
        .applyOwn(message(10, rev: 25, text: 'dernier état'))
        .applyChanges(_page(<MessageDto>[message(10, rev: 24)], rev: 24));
    expect(late.messages.last.text, 'dernier état');
  });

  test('son propre message n\'avance pas ce qu\'il reste à demander', () {
    final MessageThread sent = thread.applyOwn(message(12, rev: 23));
    expect(_seqs(sent), <int>[8, 9, 10, 12]);
    expect(sent.rev, 20);
    expect(sent.lastSeq, 12);
  });

  test('on remonte page par page jusqu\'au premier message', () {
    final MessageThread all = thread.prependPage(
      _page(<MessageDto>[message(8), message(7), message(6)], firstSeq: 6),
    );
    expect(_seqs(all), <int>[6, 7, 8, 9, 10]);
    expect(all.hasOlder, isFalse);
  });

  test('ce que la durée de conservation a effacé disparaît', () {
    expect(
      _seqs(thread.applyChanges(_page(<MessageDto>[], firstSeq: 9))),
      <int>[9, 10],
    );
  });
}
