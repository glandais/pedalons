import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/material.dart';
import 'package:pedalons/core/utils/link_launcher.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/presentation/pages/verify_email_page.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/auth/services/passkey_service.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// Le lien de vérification ouvre une page qui lit le lien d'elle-même.
///
/// Elle ne modifie aucun provider pendant la construction : lancé depuis
/// `initState`, un appel qui pose `isLoading` avant son premier `await`
/// déclenchait l'assertion de Riverpod « Tried to modify a provider while the
/// widget tree was building ». Et au chargement, elle ne fait que **lire** le
/// lien : rien n'est activé tant que le mot de passe n'est pas choisi
/// (docs/LEDGER_*.md SEC-9 et SEC-24).
class _FakeAuthRepository implements AuthRepository {
  _FakeAuthRepository({this.preview, this.activation});

  /// La réponse de l'aperçu ; nulle, il échoue.
  final EmailLinkPreviewResponse? preview;

  /// La réponse de l'activation ; nulle, elle échoue. Sans jeton : la page ne
  /// touche alors ni au stockage sécurisé ni à `getMe`.
  final AuthResponse? activation;
  final List<String> previewed = <String>[];
  final List<(String, String)> activated = <(String, String)>[];

  @override
  Future<EmailLinkPreviewResponse> previewEmailLink(String token) async {
    previewed.add(token);
    final EmailLinkPreviewResponse? response = preview;
    if (response == null) throw Exception('lien expiré');
    return response;
  }

  @override
  Future<AuthResponse> activateAccount(String token, String password) async {
    activated.add((token, password));
    final AuthResponse? response = activation;
    if (response == null) throw Exception('arrêt du test');
    return response;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Un appareil avec ou sans clé d'accès.
class _Passkeys implements PasskeyService {
  _Passkeys({required this.supported});

  final bool supported;

  @override
  Future<bool> isSupported() async => supported;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// L'app écoute l'état d'authentification au-dessus de chaque page (routeur,
/// shell) : sans écouteur, un changement d'état ne notifie personne et
/// l'assertion ne se déclenche pas.
class _AuthListener extends ConsumerWidget {
  const _AuthListener({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(authProvider.select((AuthState s) => s.isLoading));
    return child;
  }
}

void main() {
  Future<void> open(
    WidgetTester tester,
    _FakeAuthRepository repository, {
    String? token,
  }) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [authRepositoryProvider.overrideWithValue(repository)],
        child: MaterialApp(
          home: _AuthListener(child: VerifyEmailPage(token: token)),
        ),
      ),
    );
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  testWidgets(
    'le lien est lu après la première image, sans modifier un provider '
    'pendant la construction',
    (WidgetTester tester) async {
      final _FakeAuthRepository repository = _FakeAuthRepository();

      await open(tester, repository, token: 't0k3n');

      expect(tester.takeException(), isNull);
      expect(repository.previewed, <String>['t0k3n']);
      expect(find.byKey(keys.login.verifyError), findsOneWidget);
      expect(find.byKey(keys.login.verifyBackToLoginButton), findsOneWidget);
    },
  );

  testWidgets(
    'un lien d\'inscription montre son adresse et n\'active rien avant le '
    'mot de passe',
    (WidgetTester tester) async {
      final _FakeAuthRepository repository = _FakeAuthRepository(
        preview: const EmailLinkPreviewResponse(
          email: 'bob@example.com',
          kind: 'SIGN_UP',
        ),
      );

      await open(tester, repository, token: 't0k3n');

      expect(tester.takeException(), isNull);
      expect(find.byKey(keys.login.verifyAddress), findsOneWidget);
      expect(find.byKey(keys.login.verifyPasswordField), findsOneWidget);
      expect(repository.activated, isEmpty);

      await tester.enterText(
        find.byKey(keys.login.verifyPasswordField),
        'ownerpass123',
      );
      await tester.enterText(
        find.byKey(keys.login.verifyConfirmField),
        'ownerpass123',
      );
      await tester.tap(find.byKey(keys.login.verifyActivateButton));
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }

      expect(repository.activated, <(String, String)>[
        ('t0k3n', 'ownerpass123'),
      ]);
    },
  );

  testWidgets('sans jeton, la page le dit sans appeler l\'API', (
    WidgetTester tester,
  ) async {
    final _FakeAuthRepository repository = _FakeAuthRepository();

    await open(tester, repository);

    expect(tester.takeException(), isNull);
    expect(repository.previewed, isEmpty);
    expect(find.byKey(keys.login.verifyError), findsOneWidget);
  });

  // Une inscription commencée sur le site d'une équipe : l'activation rend
  // `continueTo`, et l'app propose d'y revenir (docs/LEDGER_*.md MOB-251).
  group('retour sur le site de l\'équipe', () {
    const CentralContinuationDto continuation = CentralContinuationDto(
      siteName: 'Les Rouleurs',
      url: 'https://rouleurs.example/auth/central/start?x=1',
    );

    setUpAll(loadTestTranslations);
    tearDown(() => debugLinkOpener = null);

    Future<GoRouter> activate(
      WidgetTester tester, {
      required CentralContinuationDto? continueTo,
      required bool passkeys,
    }) async {
      final _FakeAuthRepository repository = _FakeAuthRepository(
        preview: const EmailLinkPreviewResponse(
          email: 'bob@example.com',
          kind: 'SIGN_UP',
        ),
        activation: AuthResponse(continueTo: continueTo),
      );
      final GoRouter router = GoRouter(
        initialLocation: '/lien',
        routes: <RouteBase>[
          GoRoute(path: '/', builder: (_, _) => const Text('accueil')),
          GoRoute(
            path: '/lien',
            builder: (_, _) =>
                const _AuthListener(child: VerifyEmailPage(token: 't0k3n')),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authRepositoryProvider.overrideWithValue(repository),
            passkeyServiceProvider.overrideWithValue(
              _Passkeys(supported: passkeys),
            ),
            routerProvider.overrideWithValue(router),
          ],
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await _pumpFew(tester);

      await tester.enterText(
        find.byKey(keys.login.verifyPasswordField),
        'ownerpass123',
      );
      await tester.enterText(
        find.byKey(keys.login.verifyConfirmField),
        'ownerpass123',
      );
      await tester.tap(find.byKey(keys.login.verifyActivateButton));
      await _pumpFew(tester);
      expect(tester.takeException(), isNull);
      return router;
    }

    testWidgets(
      'sans clé d\'accès, le panneau nomme le site et confie son adresse '
      'exacte au navigateur',
      (WidgetTester tester) async {
        final List<Uri> opened = <Uri>[];
        debugLinkOpener = (Uri url) async {
          opened.add(url);
          return true;
        };

        await activate(tester, continueTo: continuation, passkeys: false);

        expect(find.text('Compte activé'), findsOneWidget);
        expect(find.text('Continuer vers Les Rouleurs'), findsOneWidget);
        expect(find.byKey(keys.login.stayInAppButton), findsOneWidget);
        expect(find.byKey(keys.login.verifyContinueButton), findsNothing);

        await tester.tap(find.byKey(keys.login.continueToSiteButton));
        await _pumpFew(tester);

        expect(opened, <Uri>[Uri.parse(continuation.url)]);
        expect(find.text('accueil'), findsOneWidget);
      },
    );

    testWidgets('« Rester dans l\'app » mène à l\'accueil sans rien ouvrir', (
      WidgetTester tester,
    ) async {
      final List<Uri> opened = <Uri>[];
      debugLinkOpener = (Uri url) async {
        opened.add(url);
        return true;
      };

      await activate(tester, continueTo: continuation, passkeys: false);
      await tester.tap(find.byKey(keys.login.stayInAppButton));
      await _pumpFew(tester);

      expect(opened, isEmpty);
      expect(find.text('accueil'), findsOneWidget);
    });

    testWidgets('sans `continueTo`, l\'écran « Compte activé » habituel', (
      WidgetTester tester,
    ) async {
      await activate(tester, continueTo: null, passkeys: false);

      expect(find.byKey(keys.login.verifySuccess), findsOneWidget);
      expect(find.byKey(keys.login.continueToSiteButton), findsNothing);

      await tester.tap(find.byKey(keys.login.verifyContinueButton));
      await _pumpFew(tester);
      expect(find.text('accueil'), findsOneWidget);
    });

    testWidgets('une adresse qui n\'est pas http(s) est ignorée', (
      WidgetTester tester,
    ) async {
      await activate(
        tester,
        continueTo: const CentralContinuationDto(
          siteName: 'Piège',
          url: 'javascript:alert(1)',
        ),
        passkeys: false,
      );

      expect(find.byKey(keys.login.verifySuccess), findsOneWidget);
      expect(find.byKey(keys.login.continueToSiteButton), findsNothing);
    });

    testWidgets('avec clé d\'accès, sa proposition d\'abord, puis le site', (
      WidgetTester tester,
    ) async {
      await activate(tester, continueTo: continuation, passkeys: true);

      expect(find.byKey(keys.login.verifyLaterButton), findsOneWidget);
      expect(find.byKey(keys.login.continueToSiteButton), findsNothing);

      await tester.tap(find.byKey(keys.login.verifyLaterButton));
      await _pumpFew(tester);

      expect(find.byKey(keys.login.continueToSiteButton), findsOneWidget);
      expect(find.text('accueil'), findsNothing);
    });
  });
}

Future<void> _pumpFew(WidgetTester tester) async {
  for (int i = 0; i < 6; i++) {
    await tester.pump(const Duration(milliseconds: 10));
  }
}
