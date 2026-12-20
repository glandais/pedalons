import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/device/presentation/pages/device_verify_page.dart';
import 'package:pedalons/features/profile/data/profile_repository.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// docs/LEDGER_*.md MOB-285 — la page du Karoo n'affirme qu'un Karoo est
/// autorisé ou prêt que si elle le sait : un code autorisé ici, ou un Karoo
/// parmi les appareils appairés.
const String _authorized = 'Karoo autorisé sur votre compte.';
const String _ready = 'Votre Karoo est prêt';
const String _howTo = "Si votre Karoo n'est pas encore associé";

PairedDeviceDto _device(String type) =>
    PairedDeviceDto(id: type, type: type, pairedAt: '2026-12-01T08:00:00Z');

UserDto _user({required bool hammerhead}) => UserDto(
  plannerQuota: PlannerQuotaDto(used: 0, resetsOn: '2027-01-01'),
  id: 'u-me',
  email: 'moi@example.org',
  displayName: 'Moi',
  contactableByMembers: true,
  emailVerified: true,
  connectedServices: <GpsServiceConnectionDto>[
    if (hammerhead)
      const GpsServiceConnectionDto(
        serviceType: 'HAMMERHEAD',
        displayName: 'Hammerhead',
        connectedAt: '2026-12-01T08:00:00Z',
        autoSync: false,
        autoSyncState: 'OFF',
        autoSyncRouteCount: 0,
      ),
  ],
);

class _FakeAuthRepository implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeSecureStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(Ref ref, UserDto user)
    : super(_FakeAuthRepository(), _FakeSecureStorage(), ref) {
    state = AuthState(user: user, accessToken: 'token');
  }
}

class _FakeProfileRepository implements ProfileRepository {
  _FakeProfileRepository(this.read, {required this.offered});

  Future<List<PairedDeviceDto>> Function() read;
  final bool offered;
  int reads = 0;

  @override
  Future<List<PairedDeviceDto>> pairedDevices() {
    reads++;
    return read();
  }

  @override
  Future<List<GpsServiceType>> availableGpsServices() async => <GpsServiceType>[
    if (offered) GpsServiceType.hammerhead,
  ];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Le serveur du code d'appairage, sans réseau.
Dio _deviceServer({required String clientId, required bool authorized}) =>
    Dio(BaseOptions(baseUrl: 'https://test.invalid'))
      ..interceptors.add(
        InterceptorsWrapper(
          onRequest: (RequestOptions options, handler) => handler.resolve(
            Response<Map<String, dynamic>>(
              requestOptions: options,
              statusCode: 200,
              data: options.path.endsWith('/verify')
                  ? <String, dynamic>{
                      'userCode': 'ABC234',
                      'authorized': authorized,
                      'clientId': clientId,
                      'requestedAt': '2026-12-20T08:00:00Z',
                    }
                  : null,
            ),
          ),
        ),
      );

void main() {
  setUpAll(loadTestTranslations);

  Future<_FakeProfileRepository> pump(
    WidgetTester tester, {
    DeviceVerifyPage page = const DeviceVerifyPage(hammerheadStep: true),
    Future<List<PairedDeviceDto>> Function()? read,
    bool linked = true,
    bool offered = true,
    Dio? server,
    bool settle = true,
  }) async {
    final _FakeProfileRepository repository = _FakeProfileRepository(
      read ?? () async => const <PairedDeviceDto>[],
      offered: offered,
    );
    final GoRouter router = GoRouter(
      routes: <RouteBase>[
        GoRoute(path: '/', builder: (_, _) => page),
        GoRoute(path: Paths.apps(), builder: (_, _) => const Text('apps')),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          // Sans jeton, `refreshCurrentUser` ne lit rien.
          accessTokenHolderProvider.overrideWith((ref) => null),
          authProvider.overrideWith(
            (ref) => _StubAuthNotifier(ref, _user(hammerhead: linked)),
          ),
          profileRepositoryProvider.overrideWithValue(repository),
          if (server != null) dioProvider.overrideWithValue(server),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    if (settle) {
      await tester.pumpAndSettle();
    } else {
      await tester.pump(const Duration(milliseconds: 50));
    }
    return repository;
  }

  void expectNoKarooClaimed() {
    expect(find.text(_ready), findsNothing);
    expect(find.text(_authorized), findsNothing);
    expect(find.byKey(keys.device.success), findsNothing);
  }

  group('à l’étape Hammerhead', () {
    testWidgets('un Karoo dans la liste : « prêt »', (tester) async {
      await pump(
        tester,
        read: () async => <PairedDeviceDto>[
          _device('GARMIN'),
          _device('KAROO'),
        ],
      );

      expect(find.text(_ready), findsOneWidget);
      expect(find.byKey(keys.device.hammerheadOnly), findsNothing);
    });

    for (final (String name, List<String> types) in <(String, List<String>)>[
      ('liste vide', <String>[]),
      ('un Garmin et une application', <String>['GARMIN', 'OTHER']),
    ]) {
      testWidgets('$name : le compte Hammerhead seul', (tester) async {
        await pump(tester, read: () async => types.map(_device).toList());

        expect(find.byKey(keys.device.hammerheadOnly), findsOneWidget);
        expect(find.text('Compte Hammerhead associé'), findsOneWidget);
        expect(find.textContaining(_howTo), findsOneWidget);
        expectNoKarooClaimed();
      });
    }

    testWidgets('lecture en échec : rien n’est affirmé du Karoo', (
      tester,
    ) async {
      await pump(tester, read: () async => throw Exception('hors réseau'));

      expect(find.text('Compte Hammerhead associé'), findsOneWidget);
      expectNoKarooClaimed();
    });

    testWidgets('lecture en cours : un chargement, aucun texte', (
      tester,
    ) async {
      final Completer<List<PairedDeviceDto>> answer =
          Completer<List<PairedDeviceDto>>();
      await pump(tester, read: () => answer.future, settle: false);

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.byKey(keys.device.hammerheadOnly), findsNothing);
      expectNoKarooClaimed();

      answer.complete(<PairedDeviceDto>[_device('KAROO')]);
      await tester.pumpAndSettle();
      expect(find.text(_ready), findsOneWidget);
    });

    testWidgets('compte à associer, sans Karoo : pas de « Karoo autorisé »', (
      tester,
    ) async {
      await pump(tester, linked: false);

      expect(find.byKey(keys.device.hammerhead), findsOneWidget);
      expect(find.byKey(keys.device.karooAuthorized), findsNothing);
      expectNoKarooClaimed();
    });

    testWidgets('compte à associer, avec un Karoo : « Karoo autorisé »', (
      tester,
    ) async {
      await pump(
        tester,
        linked: false,
        read: () async => <PairedDeviceDto>[_device('KAROO')],
      );

      expect(find.byKey(keys.device.hammerhead), findsOneWidget);
      expect(find.text(_authorized), findsOneWidget);
    });

    testWidgets('refus chez Hammerhead, sans Karoo : le refus seul', (
      tester,
    ) async {
      await pump(
        tester,
        page: const DeviceVerifyPage(
          hammerheadStep: true,
          gpsError: 'access_denied',
        ),
        linked: false,
      );

      expect(find.byKey(keys.device.hammerheadError), findsOneWidget);
      expectNoKarooClaimed();
    });

    testWidgets('serveur sans Hammerhead : le compte n’est pas dit associé', (
      tester,
    ) async {
      await pump(tester, linked: false, offered: false);

      expect(find.text('Associer un Karoo'), findsOneWidget);
      expect(find.textContaining(_howTo), findsOneWidget);
      expect(
        find.textContaining('compte Hammerhead est associé'),
        findsNothing,
      );
      expectNoKarooClaimed();
    });

    testWidgets('le bouton mène aux applications', (tester) async {
      await pump(tester);
      await tester.tap(find.text('Comment appairer un appareil'));
      await tester.pumpAndSettle();

      expect(find.text('apps'), findsOneWidget);
    });

    testWidgets(
      'au retour au premier plan, un Karoo appairé entre-temps est vu, et un '
      'échec ne l’efface pas',
      (tester) async {
        Future<void> leaveAndResume() async {
          for (final AppLifecycleState state in <AppLifecycleState>[
            AppLifecycleState.inactive,
            AppLifecycleState.resumed,
          ]) {
            tester.binding.handleAppLifecycleStateChanged(state);
          }
          await tester.pumpAndSettle();
        }

        final _FakeProfileRepository repository = await pump(tester);
        expectNoKarooClaimed();

        repository.read = () async => <PairedDeviceDto>[_device('KAROO')];
        await leaveAndResume();
        expect(find.text(_ready), findsOneWidget);

        repository.read = () async => throw Exception('hors réseau');
        await leaveAndResume();
        expect(repository.reads, 3);
        expect(find.text(_ready), findsOneWidget);
      },
    );
  });

  group('un code autorisé sur la page', () {
    // Le Karoo n'entre dans la liste qu'en venant chercher ses jetons
    // (docs/LEDGER_*.md API-63) : la page ne doit pas s'y fier, ni la lire.
    for (final bool linked in <bool>[true, false]) {
      testWidgets(
        'Karoo, compte ${linked ? 'associé : « prêt »' : 'à associer : « Karoo autorisé »'}',
        (tester) async {
          final _FakeProfileRepository repository = await pump(
            tester,
            page: const DeviceVerifyPage(code: 'ABC234'),
            linked: linked,
            server: _deviceServer(clientId: 'karoo', authorized: false),
          );
          await tester.tap(find.byKey(keys.device.authorizeButton));
          await tester.pumpAndSettle();

          expect(find.text(linked ? _ready : _authorized), findsOneWidget);
          expect(repository.reads, 0);
        },
      );
    }

    testWidgets('code déjà autorisé : le Karoo est connu', (tester) async {
      final _FakeProfileRepository repository = await pump(
        tester,
        page: const DeviceVerifyPage(code: 'ABC234'),
        server: _deviceServer(clientId: 'karoo', authorized: true),
      );

      expect(find.text(_ready), findsOneWidget);
      expect(repository.reads, 0);
    });

    testWidgets('Garmin : « Connexion réussie ! », inchangé', (tester) async {
      final _FakeProfileRepository repository = await pump(
        tester,
        page: const DeviceVerifyPage(code: 'ABC234'),
        server: _deviceServer(clientId: 'garmin', authorized: false),
      );
      await tester.tap(find.byKey(keys.device.authorizeButton));
      await tester.pumpAndSettle();

      expect(find.text('Connexion réussie !'), findsOneWidget);
      expect(repository.reads, 0);
    });
  });
}
