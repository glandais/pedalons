import 'dart:async';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/notifications/data/push_device_repository.dart';
import 'package:pedalons/features/notifications/domain/push_message.dart';
import 'package:pedalons/features/notifications/providers/push_provider.dart';
import 'package:pedalons/features/notifications/services/push_gateway.dart';

/// MOB-296 — se déconnecter désinscrit l'appareil, puis attend le réseau
/// session encore ouverte. Rien de ce qui arrive pendant cette attente ne doit
/// le réinscrire pour le compte qui s'en va.
///
/// Le vrai `AuthNotifier` et le vrai `pushAuthorizationProvider` : la course
/// est entre les deux.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late _Gateway gateway;
  late _Devices devices;
  late _Auth auth;
  late _Adapter adapter;
  late ProviderContainer container;

  setUp(() {
    gateway = _Gateway();
    devices = _Devices();
    auth = _Auth();
    adapter = _Adapter();
    container = ProviderContainer(
      overrides: [
        pushGatewayProvider.overrideWithValue(gateway),
        pushDeviceRepositoryProvider.overrideWithValue(devices),
        authRepositoryProvider.overrideWithValue(auth),
        secureStorageProvider.overrideWithValue(_Storage()),
      ],
    );
    addTearDown(container.dispose);
    addTearDown(container.listen(authProvider, (_, _) {}).close);
    addTearDown(container.listen(pushAuthorizationProvider, (_, _) {}).close);
    container.read(dioProvider).httpClientAdapter = adapter;
  });

  AuthNotifier notifier() => container.read(authProvider.notifier);
  bool signedIn() => container.read(authProvider).isAuthenticated;

  Future<void> signIn([String email = 'lea@example.test']) async {
    await notifier().loginWithPassword(email, 'secret');
    await pumpEventQueue();
    expect(signedIn(), isTrue);
  }

  Future<void> leaveAndResume() async {
    for (final AppLifecycleState state in <AppLifecycleState>[
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]) {
      TestWidgetsFlutterBinding.instance.handleAppLifecycleStateChanged(state);
    }
    await pumpEventQueue();
  }

  test('logout : revenir pendant l\'attente du réseau ne réinscrit pas, et le '
      'compte suivant s\'inscrit', () async {
    await signIn();
    auth.holdLogout = Completer<void>();
    final Future<void> leaving = notifier().logout();
    await pumpEventQueue();
    expect(signedIn(), isTrue);
    await leaveAndResume();
    auth.holdLogout!.complete();
    await leaving;
    await pumpEventQueue();

    expect(signedIn(), isFalse);
    expect(devices.calls, <String>['register tok-1', 'unregister tok-1']);

    await signIn('sam@example.test');
    expect(devices.calls, <String>[
      'register tok-1',
      'unregister tok-1',
      'register tok-1',
    ]);
  });

  test(
    'logoutAll : revenir pendant l\'attente du réseau ne réinscrit pas',
    () async {
      await signIn();
      adapter.holdLogoutAll = Completer<void>();
      final Future<void> leaving = notifier().logoutAll();
      await pumpEventQueue();
      await leaveAndResume();
      adapter.holdLogoutAll!.complete();
      await leaving;
      await pumpEventQueue();

      expect(signedIn(), isFalse);
      expect(devices.calls, <String>['register tok-1', 'unregister tok-1']);
    },
  );

  test('logoutAll refusé : la session reste, l\'appareil redevient '
      'inscrit', () async {
    await signIn();
    adapter.logoutAllStatus = 403;
    await expectLater(notifier().logoutAll(), throwsA(isA<DioException>()));
    await pumpEventQueue();

    expect(signedIn(), isTrue);
    expect(devices.calls, <String>[
      'register tok-1',
      'unregister tok-1',
      'register tok-1',
    ]);
    expect(container.read(registeredPushTokenProvider), 'tok-1');
  });

  test('revenir juste avant la déconnexion : le jeton lu trop tard ne part '
      'pas', () async {
    gateway.current = null;
    await signIn();
    gateway
      ..current = 'tok-1'
      ..holdToken = Completer<void>();
    await leaveAndResume();
    auth.holdLogout = Completer<void>();
    final Future<void> leaving = notifier().logout();
    await pumpEventQueue();
    gateway.holdToken!.complete();
    await pumpEventQueue();
    auth.holdLogout!.complete();
    await leaving;

    expect(devices.calls, isEmpty);
  });

  test('rotation du jeton et activation pendant la déconnexion : rien ne '
      'part', () async {
    await signIn();
    auth.holdLogout = Completer<void>();
    final Future<void> leaving = notifier().logout();
    await pumpEventQueue();
    gateway.current = 'tok-2';
    gateway.tokens.add('tok-2');
    await container
        .read(pushAuthorizationProvider.notifier)
        .requestAuthorization();
    await pumpEventQueue();
    auth.holdLogout!.complete();
    await leaving;

    expect(devices.calls, <String>['register tok-1', 'unregister tok-1']);
  });

  for (final bool fails in <bool>[false, true]) {
    test('une inscription en route est attendue, puis désinscrite '
        '(${fails ? 'ratée côté app' : 'réussie'})', () async {
      devices
        ..holdRegister = Completer<void>()
        ..failRegister = fails;
      await signIn();
      final Future<void> leaving = notifier().logout();
      await pumpEventQueue();
      expect(devices.calls, isEmpty);
      devices.holdRegister!.complete();
      await leaving;

      expect(devices.calls, <String>['register tok-1', 'unregister tok-1']);
      expect(signedIn(), isFalse);
    });
  }

  test('session perdue (endSession) : rien ne repart, et la suivante '
      's\'inscrit', () async {
    await signIn();
    await notifier().endSession();
    await leaveAndResume();
    expect(devices.calls, <String>['register tok-1']);

    await signIn('sam@example.test');
    expect(devices.calls, <String>['register tok-1', 'register tok-1']);
  });
}

class _Gateway extends Fake implements PushGateway {
  String? current = 'tok-1';
  Completer<void>? holdToken;
  final StreamController<String> tokens = StreamController<String>.broadcast();

  @override
  Future<void> ensureInitialized() async {}

  @override
  Future<PushAuthorization> authorization() async => PushAuthorization.granted;

  @override
  Future<PushAuthorization> requestAuthorization() async =>
      PushAuthorization.granted;

  @override
  Future<String?> token() async {
    await holdToken?.future;
    return current;
  }

  @override
  Stream<String> tokenRefreshes() => tokens.stream;

  @override
  Stream<PushMessage> foregroundMessages() => const Stream<PushMessage>.empty();

  @override
  Stream<PushMessage> taps() => const Stream<PushMessage>.empty();

  @override
  Future<PushMessage?> initialMessage() async => null;
}

/// Les appels dans l'ordre où le serveur les traite.
class _Devices extends Fake implements PushDeviceRepository {
  final List<String> calls = <String>[];
  Completer<void>? holdRegister;
  bool failRegister = false;

  @override
  Future<void> register(String token) async {
    await holdRegister?.future;
    calls.add('register $token');
    if (failRegister) throw StateError('réponse perdue');
  }

  @override
  Future<void> unregister(String token) async => calls.add('unregister $token');
}

class _Auth extends Fake implements AuthRepository {
  Completer<void>? holdLogout;

  @override
  Future<AuthResponse> loginWithPassword(String email, String password) async =>
      AuthResponse(
        accessToken: 'jeton-$email',
        user: UserDto(
          id: email,
          email: email,
          displayName: email,
          contactableByMembers: false,
          emailVerified: true,
          plannerQuota: const PlannerQuotaDto(used: 0, resetsOn: '2027-01-01'),
        ),
      );

  @override
  Future<void> logout(String? refreshToken) async => holdLogout?.future;
}

class _Storage extends Fake implements SecureTokenStorage {
  @override
  Future<String?> getRefreshToken() async => 'jeton-rafraichissement';

  @override
  Future<void> deleteRefreshToken() async {}
}

/// Seul `logout-all` répond ; le profil relu à la connexion échoue, et l'app
/// garde alors la personne rendue par la connexion.
class _Adapter implements HttpClientAdapter {
  Completer<void>? holdLogoutAll;
  int logoutAllStatus = 204;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (!options.path.endsWith('/api/auth/logout-all')) {
      return ResponseBody.fromString('', 500);
    }
    await holdLogoutAll?.future;
    return ResponseBody.fromString('', logoutAllStatus);
  }

  @override
  void close({bool force = false}) {}
}
