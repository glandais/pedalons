import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/changes/change_stream_opener.dart';
import 'package:pedalons/features/changes/change_stream_service.dart';
import 'package:pedalons/features/changes/sse_parser.dart';

/// Un adaptateur qui rend un corps tenu à la main (ou une réponse d'erreur).
class _FakeAdapter implements HttpClientAdapter {
  _FakeAdapter({this.status = 200, this.headers = const {}, this.delay});

  final int status;
  final Map<String, List<String>> headers;
  final Duration? delay;
  final StreamController<Uint8List> body = StreamController<Uint8List>();

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (delay != null) {
      await Future.any<void>(<Future<void>>[
        Future<void>.delayed(delay!),
        ?cancelFuture,
      ]);
    }
    return ResponseBody(body.stream, status, headers: headers);
  }

  void send(String text) => body.add(Uint8List.fromList(utf8.encode(text)));

  @override
  void close({bool force = false}) {}
}

Dio _dio(
  _FakeAdapter adapter, {
  Duration receive = const Duration(milliseconds: 60),
}) =>
    Dio(BaseOptions(baseUrl: 'http://test', receiveTimeout: receive))
      ..httpClientAdapter = adapter;

void main() {
  test('a silence longer than the client receiveTimeout does not cut the '
      'stream; one longer than the read timeout does (MOB-235)', () async {
    final _FakeAdapter adapter = _FakeAdapter();
    final Stream<SseEvent> stream = await openChangeStream(
      _dio(adapter),
      CancelToken(),
      readTimeout: const Duration(milliseconds: 400),
    );
    final List<String> events = <String>[];
    Object? error;
    final Completer<void> done = Completer<void>();
    stream.listen(
      (SseEvent e) => events.add(e.event),
      onError: (Object e) {
        error = e;
        if (!done.isCompleted) done.complete();
      },
      onDone: () {
        if (!done.isCompleted) done.complete();
      },
    );

    adapter.send('event: change\ndata: {}\n\n');
    // Trois fois le receiveTimeout du client : avant MOB-235, dio coupait ici.
    await Future<void>.delayed(const Duration(milliseconds: 200));
    expect(done.isCompleted, isFalse);
    adapter.send(': battement\n\n');
    await Future<void>.delayed(const Duration(milliseconds: 200));
    expect(done.isCompleted, isFalse);
    expect(events, <String>['change']);

    await done.future.timeout(const Duration(seconds: 2));
    expect(error, isA<TimeoutException>());
  });

  test('headers that never come give up after the headers timeout', () async {
    final _FakeAdapter adapter = _FakeAdapter(
      delay: const Duration(seconds: 5),
    );
    await expectLater(
      openChangeStream(
        _dio(adapter, receive: Duration.zero),
        CancelToken(),
        headersTimeout: const Duration(milliseconds: 100),
      ).timeout(const Duration(seconds: 2)),
      throwsA(
        isA<DioException>().having(
          (DioException e) => e.type,
          'type',
          DioExceptionType.cancel,
        ),
      ),
    );
  });

  test('cancelling the caller token interrupts the opening', () async {
    final _FakeAdapter adapter = _FakeAdapter(
      delay: const Duration(seconds: 5),
    );
    final CancelToken cancel = CancelToken();
    final Future<Stream<SseEvent>> opening = openChangeStream(
      _dio(adapter),
      cancel,
    );
    cancel.cancel('stopped');
    await expectLater(
      opening.timeout(const Duration(seconds: 2)),
      throwsA(isA<DioException>()),
    );
  });

  test('a 404 or 403 (a server without the channel) waits ten minutes '
      '(MOB-240)', () async {
    for (final int status in <int>[403, 404]) {
      final _FakeAdapter adapter = _FakeAdapter(status: status);
      unawaited(adapter.body.close());
      await expectLater(
        openChangeStream(_dio(adapter), CancelToken()),
        throwsA(
          isA<ChangeStreamBusy>().having(
            (ChangeStreamBusy b) => b.retryAfter,
            'retryAfter',
            kChangeStreamUnavailableDelay,
          ),
        ),
      );
    }
  });

  test('a 503 becomes ChangeStreamBusy with the Retry-After delay', () async {
    final _FakeAdapter adapter = _FakeAdapter(
      status: 503,
      headers: <String, List<String>>{
        'retry-after': <String>['12'],
      },
    );
    unawaited(adapter.body.close());
    await expectLater(
      openChangeStream(_dio(adapter), CancelToken()),
      throwsA(
        isA<ChangeStreamBusy>().having(
          (ChangeStreamBusy b) => b.retryAfter,
          'retryAfter',
          const Duration(seconds: 12),
        ),
      ),
    );
  });
}
