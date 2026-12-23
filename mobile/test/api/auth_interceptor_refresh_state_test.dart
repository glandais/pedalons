import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/interceptors/auth_interceptor.dart';
import 'package:pedalons/api/interceptors/locale_interceptor.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/config/app_config.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';

import '../support/auth_stub.dart';

/// L'état d'auth après un rafraîchissement (ledger `MOB-247`) et la langue des
/// requêtes authentifiées (ledger `MOB-249`).
void main() {
  late ProviderContainer container;
  late _Storage storage;
  late _Api api;
  late _Refresh refresh;
  late Dio dio;

  setUp(() {
    storage = _Storage();
    api = _Api();
    refresh = _Refresh();
    container = ProviderContainer(
      overrides: [secureStorageProvider.overrideWithValue(storage)],
    );
    addTearDown(container.dispose);
    addTearDown(() => setCurrentLocale('fr'));
    // Une session ouverte, jeton périmé.
    container.read(authProvider.notifier).setAccessToken('ancien');
    dio = Dio(BaseOptions(baseUrl: AppConfig.apiBaseUrl))
      ..httpClientAdapter = api;
    dio.interceptors.add(const LocaleInterceptor());
    dio.interceptors.add(
      container.read(
        Provider<AuthInterceptor>(
          (ref) => AuthInterceptor(ref, dio, refreshAdapter: refresh),
        ),
      ),
    );
  });

  /// Deux requêtes à la fois : la seconde attend en file le rafraîchissement
  /// de la première. Rend l'erreur de chacune.
  Future<List<Object?>> getBoth() => Future.wait(<Future<Object?>>[
    dio.get<Object?>('/api/a').then<Object?>((_) => null, onError: (e) => e),
    dio.get<Object?>('/api/b').then<Object?>((_) => null, onError: (e) => e),
  ]).timeout(const Duration(seconds: 2));

  test('rafraîchissement réussi : l\'état porte le nouveau jeton', () async {
    api.replies = <int>[401, 200];

    await dio.get<Object?>('/api/x');

    expect(container.read(authProvider).accessToken, 'nouveau');
    expect(container.read(accessTokenHolderProvider), 'nouveau');
    expect(storage.saved, 'nouveau-refresh');
  });

  // Chaque façon dont le serveur dit que la session est finie (ledger `MOB-297`) :
  // la session se ferme, et les requêtes en file échouent au lieu d'attendre.
  for (final (int status, String code) in <(int, String)>[
    (400, 'SESSION_EXPIRED'),
    (401, 'UNAUTHORIZED'),
    (403, 'FORBIDDEN'),
  ]) {
    test('rafraîchissement refusé ($status $code) : session fermée, file '
        'en échec', () async {
      api.replies = <int>[401, 401];
      refresh
        ..status = status
        ..errorCode = code
        ..delay = const Duration(milliseconds: 50);
      container.read(authProvider.notifier).state = const AuthState(
        user: stubMember,
        accessToken: 'ancien',
        isInitialized: true,
      );

      final List<Object?> errors = await getBoth();

      expect(errors, everyElement(isA<DioException>()));
      expect(container.read(authProvider).isAuthenticated, isFalse);
      expect(container.read(authProvider).accessToken, isNull);
      expect(container.read(accessTokenHolderProvider), isNull);
      expect(storage.deleted, isTrue);
      expect(refresh.calls, 1);
    });
  }

  // Le reste ne dit rien de la session : elle reste, la file échoue, et le 401
  // suivant relance un rafraîchissement (ledger `MOB-247`, `MOB-297`).
  for (final (int status, String? code) in <(int, String?)>[
    (400, 'VALIDATION_ERROR'),
    (400, null),
    (429, null),
    (500, 'INTERNAL_ERROR'),
    (503, null),
  ]) {
    test('rafraîchissement raté ($status ${code ?? 'sans code'}) : la session '
        'reste, le suivant réussit', () async {
      api.replies = <int>[401, 401, 401, 200];
      refresh
        ..status = status
        ..errorCode = code
        ..delay = const Duration(milliseconds: 50);

      final List<Object?> errors = await getBoth();

      expect(errors, everyElement(isA<DioException>()));
      expect(refresh.calls, 1);
      expect(container.read(authProvider).accessToken, 'ancien');
      expect(container.read(accessTokenHolderProvider), 'ancien');
      expect(storage.deleted, isFalse);

      refresh.status = 200;
      await dio.get<Object?>('/api/c');

      expect(container.read(authProvider).accessToken, 'nouveau');
    });
  }

  test(
    'un 401 pendant la fermeture de session échoue, sans attendre',
    () async {
      api.replies = <int>[401, 401];
      api.delays = <int, Duration>{1: const Duration(milliseconds: 50)};
      refresh.status = 401;
      storage.deleteDelay = const Duration(milliseconds: 150);

      final List<Object?> errors = await Future.wait(<Future<Object?>>[
        dio
            .get<Object?>('/api/a')
            .then<Object?>((_) => null, onError: (e) => e),
        dio
            .get<Object?>('/api/b')
            .then<Object?>((_) => null, onError: (e) => e),
      ]).timeout(const Duration(seconds: 2));

      expect(errors, everyElement(isA<DioException>()));
    },
  );

  test(
    'coupure réseau pendant le rafraîchissement : la session reste',
    () async {
      api.replies = <int>[401];
      refresh.failWithNetwork = true;

      await expectLater(
        dio.get<Object?>('/api/x'),
        throwsA(isA<DioException>()),
      );

      expect(container.read(authProvider).accessToken, 'ancien');
      expect(container.read(accessTokenHolderProvider), 'ancien');
      expect(storage.deleted, isFalse);
    },
  );

  test('deux 401 concurrents : un seul rafraîchissement', () async {
    api.replies = <int>[401, 401, 200, 200];
    refresh.delay = const Duration(milliseconds: 50);

    await Future.wait(<Future<Response<Object?>>>[
      dio.get<Object?>('/api/a'),
      dio.get<Object?>('/api/b'),
    ]);

    expect(refresh.calls, 1);
    expect(container.read(authProvider).accessToken, 'nouveau');
  });

  test('la langue de l\'app part sur la requête authentifiée', () async {
    setCurrentLocale('en');
    api.replies = <int>[200];

    await dio.get<Object?>('/api/x');

    expect(api.headers.single['Accept-Language'], 'en');
  });

  test('le rafraîchissement porte la langue de l\'app', () async {
    setCurrentLocale('en');
    api.replies = <int>[401, 200];

    await dio.get<Object?>('/api/x');

    expect(refresh.headers.single['Accept-Language'], 'en');
    expect(api.headers.last['Accept-Language'], 'en');
  });
}

class _Storage extends Fake implements SecureTokenStorage {
  bool deleted = false;
  Duration deleteDelay = Duration.zero;
  String? saved;

  @override
  Future<String?> getRefreshToken() async => 'refresh';

  @override
  Future<void> saveRefreshToken(String token) async => saved = token;

  @override
  Future<void> deleteRefreshToken() async {
    if (deleteDelay > Duration.zero) await Future<void>.delayed(deleteDelay);
    deleted = true;
  }
}

ResponseBody _json(int status, Object body) => ResponseBody.fromString(
  jsonEncode(body),
  status,
  headers: <String, List<String>>{
    Headers.contentTypeHeader: <String>['application/json'],
  },
);

class _Api implements HttpClientAdapter {
  List<int> replies = <int>[];
  Map<int, Duration> delays = <int, Duration>{};
  int calls = 0;
  final List<Map<String, dynamic>> headers = <Map<String, dynamic>>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    headers.add(Map<String, dynamic>.of(options.headers));
    final int n = calls++;
    final Duration? delay = delays[n];
    if (delay != null) await Future<void>.delayed(delay);
    return _json(replies[n], <String, Object?>{});
  }

  @override
  void close({bool force = false}) {}
}

class _Refresh implements HttpClientAdapter {
  int status = 200;
  String? errorCode;
  bool failWithNetwork = false;
  Duration delay = Duration.zero;
  int calls = 0;
  final List<Map<String, dynamic>> headers = <Map<String, dynamic>>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    calls++;
    headers.add(Map<String, dynamic>.of(options.headers));
    if (delay > Duration.zero) await Future<void>.delayed(delay);
    if (failWithNetwork) {
      throw DioException(
        requestOptions: options,
        type: DioExceptionType.connectionError,
      );
    }
    if (status != 200) {
      return _json(status, <String, Object?>{'code': ?errorCode});
    }
    return _json(status, <String, Object?>{
      'accessToken': 'nouveau',
      'refreshToken': 'nouveau-refresh',
    });
  }

  @override
  void close({bool force = false}) {}
}
