import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';

/// MOB-297 — au lancement, un rafraîchissement **refusé** efface le jeton
/// enregistré ; un rafraîchissement raté le garde pour le lancement suivant.
void main() {
  late _Storage storage;
  late _Adapter adapter;
  late ProviderContainer container;

  setUp(() {
    storage = _Storage();
    adapter = _Adapter();
    container = ProviderContainer(
      overrides: [secureStorageProvider.overrideWithValue(storage)],
    );
    addTearDown(container.dispose);
    final sub = container.listen(authProvider, (_, _) {});
    addTearDown(sub.close);
    container.read(baseDioProvider).httpClientAdapter = adapter;
  });

  Future<void> initialize() async {
    await container.read(authProvider.notifier).initialize();

    expect(adapter.paths, <String>['/api/auth/refresh']);
    expect(container.read(authProvider).isInitialized, isTrue);
    expect(container.read(authProvider).isAuthenticated, isFalse);
  }

  for (final (int status, String code) in <(int, String)>[
    (400, 'SESSION_EXPIRED'),
    (401, 'UNAUTHORIZED'),
    (403, 'FORBIDDEN'),
  ]) {
    test('$status $code : le jeton enregistré est effacé', () async {
      adapter
        ..status = status
        ..code = code;

      await initialize();

      expect(storage.deleted, isTrue);
    });
  }

  for (final (int status, String? code) in <(int, String?)>[
    (400, 'VALIDATION_ERROR'),
    (400, null),
    (429, null),
    (500, 'INTERNAL_ERROR'),
    (503, null),
  ]) {
    test('$status ${code ?? 'sans code'} : le jeton reste', () async {
      adapter
        ..status = status
        ..code = code;

      await initialize();

      expect(storage.deleted, isFalse);
    });
  }

  test('coupure réseau : le jeton reste', () async {
    adapter.status = null;

    await initialize();

    expect(storage.deleted, isFalse);
  });
}

class _Adapter implements HttpClientAdapter {
  /// Null : le serveur n'est pas joint.
  int? status;
  String? code;
  final List<String> paths = <String>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    paths.add(options.path);
    final int? status = this.status;
    if (status == null) {
      throw DioException(
        requestOptions: options,
        type: DioExceptionType.connectionError,
      );
    }
    return ResponseBody.fromString(
      jsonEncode(<String, Object?>{'code': ?code}),
      status,
      headers: <String, List<String>>{
        Headers.contentTypeHeader: <String>['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

class _Storage extends Fake implements SecureTokenStorage {
  bool deleted = false;

  @override
  Future<String?> getRefreshToken() async => 'jeton-rafraichissement';

  @override
  Future<void> deleteRefreshToken() async => deleted = true;
}
