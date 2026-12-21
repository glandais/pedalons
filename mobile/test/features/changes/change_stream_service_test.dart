import 'dart:async';
import 'dart:math';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/changes/change_stream_service.dart';
import 'package:pedalons/features/changes/sse_parser.dart';

/// La boucle de connexion du canal de changements (ledger `MOB-210`) : un
/// flux simulé, des délais que le test déclenche lui-même.
void main() {
  late List<StreamController<SseEvent>> streams;
  late List<Object?> openResults;
  late List<Duration> waits;
  late List<Completer<void>> waitGates;
  late int connected;
  late List<bool> reconnects;
  late List<ChangeEventDto> changes;
  late int resyncs;
  late ChangeStreamService service;
  late DateTime clock;

  /// Chaque ouverture prend le résultat suivant de [openResults] : `null`
  /// ouvre un flux neuf, une exception est levée.
  Future<Stream<SseEvent>> open(CancelToken cancel) async {
    final Object? next = openResults.isEmpty ? null : openResults.removeAt(0);
    if (next != null) throw next;
    final StreamController<SseEvent> c = StreamController<SseEvent>();
    streams.add(c);
    return c.stream;
  }

  Future<void> wait(Duration d) {
    waits.add(d);
    final Completer<void> gate = Completer<void>();
    waitGates.add(gate);
    return gate.future;
  }

  Future<void> settle() => Future<void>.delayed(Duration.zero);

  setUp(() {
    streams = <StreamController<SseEvent>>[];
    openResults = <Object?>[];
    waits = <Duration>[];
    waitGates = <Completer<void>>[];
    connected = 0;
    reconnects = <bool>[];
    changes = <ChangeEventDto>[];
    resyncs = 0;
    clock = DateTime(2026, 12, 9, 10);
    service = ChangeStreamService(
      now: () => clock,
      opener: open,
      onConnected: (bool reconnect) {
        connected++;
        reconnects.add(reconnect);
      },
      batchWindow: Duration.zero,
      onChange: changes.add,
      onResync: () => resyncs++,
      wait: wait,
      random: Random(1),
    );
    addTearDown(service.stop);
  });

  const String changeJson =
      '{"type":"RIDE","team":"n-peloton","slug":"np-1","id":"1",'
      '"natures":["WEATHER"]}';

  test('un événement change est décodé, resync relit tout', () async {
    service.start();
    await settle();
    expect(connected, 1);
    streams.single.add(const SseEvent(event: 'change', data: changeJson));
    streams.single.add(const SseEvent(event: 'resync', data: '{}'));
    streams.single.add(const SseEvent(event: 'autre', data: 'x'));
    await settle();
    expect(changes.single.slug, 'np-1');
    expect(changes.single.type, ChangeEventDtoTypeType.ride);
    expect(changes.single.natures, <String>['WEATHER']);
    expect(resyncs, 1);
  });

  test('un change illisible vaut un resync', () async {
    service.start();
    await settle();
    streams.single.add(const SseEvent(event: 'change', data: 'pas du json'));
    await settle();
    expect(changes, isEmpty);
    expect(resyncs, 1);
  });

  test('la fin du flux rouvre après un délai ; une fin propre suivie d\'une '
      'réouverture rapide ne relit rien (MOB-237)', () async {
    service.start();
    await settle();
    await streams.single.close();
    await settle();
    expect(waits, hasLength(1));
    expect(waits.single, lessThanOrEqualTo(const Duration(seconds: 1)));
    expect(streams, hasLength(1));

    waitGates.single.complete();
    await settle();
    expect(streams, hasLength(2));
    expect(connected, 2);
    expect(reconnects, <bool>[false, false]);
  });

  test('une fin propre suivie d\'une réouverture tardive relit', () async {
    service.start();
    await settle();
    await streams.single.close();
    await settle();
    clock = clock.add(const Duration(seconds: 16));
    waitGates.single.complete();
    await settle();
    expect(reconnects, <bool>[false, true]);
  });

  test('une coupure (erreur, silence) relit, même vite rouverte', () async {
    service.start();
    await settle();
    streams.single.addError(StateError('coupé'));
    await settle();
    waitGates.single.complete();
    await settle();
    expect(reconnects, <bool>[false, true]);
  });

  test(
    'un arrêt par l\'app (arrière-plan) relit au retour, même bref',
    () async {
      service.start();
      await settle();
      service.stop();
      clock = clock.add(const Duration(seconds: 2));
      service.start();
      await settle();
      expect(reconnects, <bool>[false, true]);
    },
  );

  test('les échecs allongent le délai jusqu\'à 30 s, une connexion le remet à zéro', () async {
    openResults = <Object?>[
      for (int i = 0; i < 8; i++) StateError('hors ligne'),
    ];
    service.start();
    for (int i = 0; i < 8; i++) {
      await settle();
      waitGates[i].complete();
    }
    await settle();
    expect(waits.length, 8);
    for (int i = 1; i < 6; i++) {
      expect(waits[i], greaterThan(waits[i - 1] ~/ 2));
    }
    expect(waits.last, lessThanOrEqualTo(const Duration(seconds: 30)));
    expect(waits.last, greaterThanOrEqualTo(const Duration(seconds: 15)));
    // La neuvième ouverture réussit : après sa fin, on repart de 1 s.
    expect(streams, hasLength(1));
    await streams.single.close();
    await settle();
    expect(waits.last, lessThanOrEqualTo(const Duration(seconds: 1)));
  });

  test('un 503 attend le Retry-After', () async {
    openResults = <Object?>[const ChangeStreamBusy(Duration(seconds: 40))];
    service.start();
    await settle();
    expect(waits.single, greaterThanOrEqualTo(const Duration(seconds: 40)));
    expect(streams, isEmpty);
    waitGates.single.complete();
    await settle();
    expect(streams, hasLength(1));
  });

  test('stop ferme le flux et ne rouvre pas', () async {
    service.start();
    await settle();
    service.stop();
    await settle();
    expect(streams.single.hasListener, isFalse);
    expect(service.running, isFalse);
    expect(waits, isEmpty);
    // Un événement tardif n'est plus remis.
    expect(changes, isEmpty);
  });

  test('stop pendant la lecture : l\'annulation que dio pousse dans le corps ne fuit pas', () async {
    // Comme dio : le jeton annulé ajoute son erreur au flux d'octets, que
    // `parseSse` (un `async*` suspendu dans son `await for`) lit encore. Elle
    // arrive dans le futur de `cancel()` de l'abonnement, sans pile : non
    // attrapée, elle faisait échouer chaque test Patrol qui se déconnecte.
    final StreamController<List<int>> body = StreamController<List<int>>();
    final ChangeStreamService reading = ChangeStreamService(
      opener: (CancelToken cancel) async {
        unawaited(
          cancel.whenCancel.then((DioException e) {
            body.addError(e);
            unawaited(body.close());
          }),
        );
        return parseSse(body.stream);
      },
      onConnected: (_) {},
      onChange: (_) {},
      onResync: () {},
      wait: wait,
      random: Random(1),
    );
    reading.start();
    await settle();
    body.add(': ping\n\n'.codeUnits);
    await settle();
    reading.stop();
    await settle();
    await settle();
    expect(reading.running, isFalse);
  });

  test('stop pendant le délai, puis start : une seule boucle', () async {
    service.start();
    await settle();
    await streams.single.close();
    await settle();
    service.stop();
    service.start();
    await settle();
    expect(streams, hasLength(2));
    // L'ancien délai finit : l'ancienne boucle est morte, rien de plus ne s'ouvre.
    waitGates.first.complete();
    await settle();
    expect(streams, hasLength(2));
  });

  test('start deux fois n\'ouvre qu\'un flux', () async {
    service.start();
    service.start();
    await settle();
    expect(streams, hasLength(1));
  });

  test('une rafale est regroupée et dédoublonnée sur la fenêtre', () async {
    final ChangeStreamService batched = ChangeStreamService(
      opener: open,
      onConnected: (_) {},
      onChange: changes.add,
      onResync: () => resyncs++,
      batchWindow: const Duration(milliseconds: 30),
      wait: wait,
    );
    addTearDown(batched.stop);
    batched.start();
    await settle();
    const String thumb =
        '{"type":"RIDE","team":"n-peloton","slug":"np-1","id":"1",'
        '"natures":["THUMBNAIL"]}';
    for (int i = 0; i < 20; i++) {
      streams.single.add(const SseEvent(event: 'change', data: thumb));
    }
    streams.single.add(const SseEvent(event: 'change', data: changeJson));
    await settle();
    expect(changes, isEmpty, reason: 'rien avant la fin de la fenêtre');
    await Future<void>.delayed(const Duration(milliseconds: 60));
    expect(changes, hasLength(2));
  });

  test('un silence du flux (connexion à moitié morte) rouvre', () async {
    final ChangeStreamService silent = ChangeStreamService(
      opener: (CancelToken _) async {
        final StreamController<SseEvent> c = StreamController<SseEvent>();
        streams.add(c);
        return c.stream.timeout(const Duration(milliseconds: 20));
      },
      onConnected: (_) {},
      onChange: changes.add,
      onResync: () {},
      batchWindow: Duration.zero,
      wait: wait,
    );
    addTearDown(silent.stop);
    silent.start();
    // Attendre la fermeture, pas une durée : sur une machine chargée, un délai
    // fixe finissait avant que le silence de 20 ms soit traité.
    final Stopwatch elapsed = Stopwatch()..start();
    while (waits.isEmpty && elapsed.elapsed < const Duration(seconds: 5)) {
      await Future<void>.delayed(const Duration(milliseconds: 5));
    }
    expect(waits, hasLength(1), reason: 'le silence a fermé la connexion');
    waitGates.single.complete();
    await settle();
    expect(streams, hasLength(2));
  });
}
