import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/messaging/data/outbox_storage.dart';
import 'package:pedalons/features/messaging/domain/pending_message.dart';
import 'package:pedalons/features/messaging/providers/outbox_provider.dart';

import '../../support/auth_stub.dart';
import '../../support/localization.dart';
import 'messaging_fixtures.dart';

final RequestOptions _request = RequestOptions(path: '/messages');

final DioException _offline = DioException(
  requestOptions: _request,
  type: DioExceptionType.connectionError,
);

DioException _refused(int status, {String? code}) => DioException(
  requestOptions: _request,
  type: DioExceptionType.badResponse,
  response: Response<Object?>(
    requestOptions: _request,
    statusCode: status,
    data: code == null ? null : <String, Object?>{'code': code},
  ),
);

Future<void> _settle() => pumpEventQueue();

/// L'envoi d'un message (ledger `MSG-2`) : jamais deux fois, jamais perdu en
/// silence, jamais pour un autre compte.
void main() {
  setUpAll(loadTestTranslations);

  late FakeMessaging api;
  late MemoryOutbox storage;
  late DateTime now;
  late StubAuthNotifier auth;

  setUp(() {
    api = FakeMessaging();
    storage = MemoryOutbox();
    now = DateTime(2026, 12, 26, 12);
  });

  ProviderContainer start() {
    final ProviderContainer container = ProviderContainer(
      overrides: [
        messagingClientProvider.overrideWithValue(api),
        outboxStorageProvider.overrideWithValue(storage),
        outboxClockProvider.overrideWithValue(() => now),
        authProvider.overrideWith(
          (Ref ref) => auth = StubAuthNotifier(ref, memberSignedIn),
        ),
      ],
    );
    addTearDown(container.dispose);
    container.listen(outboxProvider, (_, _) {});
    return container;
  }

  List<PendingMessage> pending(ProviderContainer c) => c.read(outboxProvider);

  test('envoyé, il quitte la file et l\'appareil', () async {
    final ProviderContainer c = start();
    c.read(outboxProvider.notifier).send('c1', 'Bonjour', replyToSeq: 4);
    expect(pending(c).single.status, PendingStatus.sending);
    await _settle();
    expect(pending(c), isEmpty);
    expect(api.sent.single.text, 'Bonjour');
    expect(api.sent.single.replyToSeq, 4);
    expect(
      api.sent.single.clientId,
      matches(
        RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-'
          r'[0-9a-f]{12}$',
        ),
      ),
    );
    expect(storage.kept['u1'], isEmpty);
  });

  test('hors réseau il attend, gardé ; puis tout part dans l\'ordre, sous le '
      'même identifiant', () async {
    api.sendError = () => _offline;
    final ProviderContainer c = start();
    final OutboxNotifier outbox = c.read(outboxProvider.notifier)
      ..send('c1', 'un');
    outbox.send('c1', 'deux');
    await _settle();
    expect(pending(c).first.status, PendingStatus.waiting);
    expect(storage.kept['u1'], hasLength(2));

    // L'app a été fermée : une autre reprend la file.
    c.dispose();
    api.sendError = null;
    final ProviderContainer again = start();
    await _settle();
    expect(pending(again), isEmpty);
    expect(
      <String>[for (final MessageDto m in api.messages) m.text!],
      <String>['un', 'deux'],
    );
    final String first = api.sent.first.clientId;
    expect(
      api.sent.where((MessageRequest m) => m.text == 'un'),
      everyElement(
        isA<MessageRequest>().having((m) => m.clientId, 'clientId', first),
      ),
    );
  });

  for (final int status in <int>[500, 503, 401]) {
    test('un $status ne dit pas non : il attend', () async {
      api.sendError = () => _refused(status);
      final ProviderContainer c = start();
      c.read(outboxProvider.notifier).send('c1', 'un');
      await _settle();
      expect(pending(c).single.status, PendingStatus.waiting);
    });
  }

  test('refusé, il le dit et laisse partir le suivant ; on peut le renvoyer '
      'ou l\'abandonner', () async {
    int calls = 0;
    api.sendError = () =>
        calls++ == 0 ? _refused(403, code: 'RIDE_MESSAGE_CLOSED') : null;
    final ProviderContainer c = start();
    final OutboxNotifier outbox = c.read(outboxProvider.notifier)
      ..send('c1', 'refusé');
    outbox.send('c1', 'suivant');
    await _settle();
    final PendingMessage left = pending(c).single;
    expect(left.text, 'refusé');
    expect(left.status, PendingStatus.failed);
    expect(left.error, isNotEmpty);
    expect(api.messages.single.text, 'suivant');

    outbox.retry(left);
    await _settle();
    expect(pending(c), isEmpty);
    expect(api.messages.last.text, 'refusé');
  });

  test('après vingt-quatre heures il ne part plus seul', () async {
    api.sendError = () => _offline;
    final ProviderContainer c = start();
    final OutboxNotifier outbox = c.read(outboxProvider.notifier)
      ..send('c1', 'on part dans cinq minutes');
    await _settle();
    api.sendError = null;
    now = now.add(const Duration(hours: 25));
    outbox.flushAll();
    await _settle();
    final PendingMessage late = pending(c).single;
    expect(late.status, PendingStatus.failed);
    expect(late.error, isNull);
    expect(api.messages, isEmpty);

    outbox.discard(late);
    await _settle();
    expect(pending(c), isEmpty);
    expect(storage.kept['u1'], isEmpty);
  });

  test('la file d\'un compte ne part jamais sous un autre', () async {
    api.sendError = () => _offline;
    final ProviderContainer c = start();
    c.read(outboxProvider.notifier).send('c1', 'à moi');
    await _settle();
    api.sendError = null;
    final int before = api.sent.length;

    auth.set(memberSignedIn.copyWith(user: stubMember.copyWith(id: 'autre')));
    await _settle();
    expect(pending(c), isEmpty);
    expect(api.sent, hasLength(before));

    auth.set(nobodySignedIn);
    await _settle();
    c.read(outboxProvider.notifier).send('c1', 'personne');
    expect(pending(c), isEmpty);

    auth.set(memberSignedIn);
    await _settle();
    expect(api.messages.single.text, 'à moi');
  });

  test('le compte supprimé, sa file part avec lui', () async {
    api.sendError = () => _offline;
    final ProviderContainer c = start();
    c.read(outboxProvider.notifier).send('c1', 'à moi');
    await _settle();
    await c.read(outboxProvider.notifier).clear('u1');
    expect(pending(c), isEmpty);
    expect(storage.kept['u1'], isEmpty);
  });
}
