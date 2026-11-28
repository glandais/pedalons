import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart' show TestFailure, find;
import 'package:patrol/patrol.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/app.dart';

import 'api/backend_client.dart' show Json;

/// Answers chosen requests of the running app with a fixed JSON — the Patrol counterpart of the
/// web suite's `page.route(…, route.fulfill({ json }))` (`route-generator.e2e.ts`,
/// `route-retouch.e2e.ts`).
///
/// For what the e2e stack cannot produce: its osm-route-details has no graph, so the route
/// generator and the retouch only ever refuse there (`docker-compose.e2e.yml`). As in
/// `server_errors.dart`, an interceptor is added from the test to the app's authenticated `Dio`
/// (`dioProvider`) and answers the request before it leaves; everything above the `Dio` — the
/// Retrofit client, the DTO parsing, the providers, the screen — runs as against a server that
/// answered so. A request with no answer set goes to the real server, and an answer can be set,
/// replaced or withdrawn at any point of a test. The app itself carries no test hook.
///
/// The JSON is built from the generated DTOs (`lib/api/generated/models/`), so a contract change
/// that breaks it breaks the analysis of the test, not its run.
final class FakeResponses {
  FakeResponses._(this._dio, this._interceptor);

  /// Starts intercepting the running app's requests; nothing is answered until [answer].
  static FakeResponses install(PatrolIntegrationTester $) {
    final container = ProviderScope.containerOf(
      $.tester.element(find.byType(PedalonsApp)),
    );
    final dio = container.read(dioProvider);
    final interceptor = _FakeInterceptor();
    dio.interceptors.add(interceptor);
    return FakeResponses._(dio, interceptor);
  }

  final Dio _dio;
  final _FakeInterceptor _interceptor;

  /// Answers the [method] requests whose path is exactly [apiPath] (`/api/teams/x/route-generator`)
  /// with [body] — a DTO (anything `jsonEncode` takes) — and [status]. A status of 400 or more
  /// is a refusal: [body] is then the error body (`{'code': …, 'message': …}`).
  void answer(String method, String apiPath, Object? body, {int status = 200}) {
    _interceptor.answers[(method, apiPath)] = (
      status: status,
      body: jsonDecode(jsonEncode(body)),
    );
  }

  /// Lets the [method] requests of [apiPath] reach the real server again.
  void passThrough(String method, String apiPath) =>
      _interceptor.answers.remove((method, apiPath));

  /// The bodies of the [method] requests of [apiPath] answered so far, oldest first.
  List<Json> bodies(String method, String apiPath) => <Json>[
    for (final call in _interceptor.calls)
      if (call.method == method && call.path == apiPath)
        call.body ?? <String, dynamic>{},
  ];

  /// How many [method] requests of [apiPath] were answered so far.
  int calls(String method, String apiPath) => bodies(method, apiPath).length;

  /// Waits until [count] requests of [method] [apiPath] were answered, then lets the app take the
  /// answer (a frame or two).
  Future<void> waitForCalls(
    PatrolIntegrationTester $,
    String method,
    String apiPath, {
    required int count,
    Duration timeout = const Duration(seconds: 20),
  }) async {
    final deadline = DateTime.now().add(timeout);
    while (calls(method, apiPath) < count) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure(
          '$method $apiPath answered ${calls(method, apiPath)} times, not $count, after $timeout',
        );
      }
      await $.pump(const Duration(milliseconds: 200));
    }
    await $.pump(const Duration(milliseconds: 500));
  }

  /// Removes the interceptor: every request reaches the real server again.
  void stop() => _dio.interceptors.remove(_interceptor);
}

typedef _Answer = ({int status, Object? body});

final class _FakeInterceptor extends Interceptor {
  final Map<(String, String), _Answer> answers = {};
  final List<({String method, String path, Json? body})> calls = [];

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final answer = answers[(options.method, options.uri.path)];
    if (answer == null) {
      handler.next(options);
      return;
    }
    final Object? sent = options.data == null
        ? null
        : jsonDecode(jsonEncode(options.data));
    calls.add((
      method: options.method,
      path: options.uri.path,
      body: sent is Map<String, dynamic> ? sent : null,
    ));
    final response = Response<dynamic>(
      requestOptions: options,
      statusCode: answer.status,
      data: answer.body,
    );
    if (answer.status >= 400) {
      handler.reject(
        DioException(
          requestOptions: options,
          type: DioExceptionType.badResponse,
          response: response,
        ),
      );
      return;
    }
    handler.resolve(response);
  }
}
