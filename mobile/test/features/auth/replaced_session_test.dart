import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';

/// API-275 — se reconnecter ferme la session que l'app remplace, et elle seule.
void main() {
  late _Storage storage;
  late _Repository repository;
  late AuthNotifier notifier;

  setUp(() {
    storage = _Storage();
    repository = _Repository();
    final container = ProviderContainer(
      overrides: [
        secureStorageProvider.overrideWithValue(storage),
        authRepositoryProvider.overrideWithValue(repository),
      ],
    );
    addTearDown(container.dispose);
    addTearDown(container.listen(authProvider, (_, _) {}).close);
    container.read(dioProvider).httpClientAdapter = _Refusing();
    notifier = container.read(authProvider.notifier);
  });

  test('une connexion ferme la session enregistrée avant elle', () async {
    storage.token = 'ancien';

    await notifier.loginWithPassword('a@example.com', 'mot-de-passe');
    await pumpEventQueue();

    expect(storage.token, 'nouveau');
    expect(repository.loggedOut, <String?>['ancien']);
  });

  test('sans session enregistrée, rien à fermer', () async {
    await notifier.loginWithPassword('a@example.com', 'mot-de-passe');
    await pumpEventQueue();

    expect(storage.token, 'nouveau');
    expect(repository.loggedOut, isEmpty);
  });

  test('un rafraîchissement ne ferme rien : même session', () async {
    storage.token = 'ancien';

    await notifier.initialize();
    await pumpEventQueue();

    expect(storage.token, 'nouveau');
    expect(repository.loggedOut, isEmpty);
  });

  test('une connexion refusée garde la session', () async {
    storage.token = 'ancien';
    repository.refuse = true;

    await expectLater(
      notifier.loginWithPassword('a@example.com', 'faux'),
      throwsA(isA<StateError>()),
    );
    await pumpEventQueue();

    expect(storage.token, 'ancien');
    expect(repository.loggedOut, isEmpty);
  });

  test('la fermeture ratée ne gêne pas la connexion', () async {
    storage.token = 'ancien';
    repository.logoutFails = true;

    await notifier.loginWithPassword('a@example.com', 'mot-de-passe');
    await pumpEventQueue();

    expect(storage.token, 'nouveau');
  });
}

class _Repository extends Fake implements AuthRepository {
  bool refuse = false;
  bool logoutFails = false;
  final List<String?> loggedOut = <String?>[];

  static const AuthResponse _response = AuthResponse(
    accessToken: 'acces',
    refreshToken: 'nouveau',
    expiresIn: 900,
  );

  @override
  Future<AuthResponse> loginWithPassword(String email, String password) async {
    if (refuse) throw StateError('refusé');
    return _response;
  }

  @override
  Future<AuthResponse> refreshToken(String refreshToken) async => _response;

  @override
  Future<void> logout(String? refreshToken) async {
    loggedOut.add(refreshToken);
    if (logoutFails) throw StateError('réseau');
  }
}

class _Storage extends Fake implements SecureTokenStorage {
  String? token;

  @override
  Future<String?> getRefreshToken() async => token;

  @override
  Future<void> saveRefreshToken(String value) async => token = value;
}

/// Le profil et les passkeys, relus après une connexion, ne comptent pas ici.
class _Refusing implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async => ResponseBody.fromString(
    jsonEncode(<String, String>{'code': 'INTERNAL_ERROR'}),
    500,
    headers: <String, List<String>>{
      Headers.contentTypeHeader: <String>['application/json'],
    },
  );

  @override
  void close({bool force = false}) {}
}
