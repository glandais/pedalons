import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/material.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/utils/link_launcher.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/presentation/pages/reset_password_page.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// La réinitialisation rend la réponse choisie, sans jeton : la page ne touche
/// alors ni au stockage sécurisé ni à `getMe`.
class _FakeAuthRepository implements AuthRepository {
  _FakeAuthRepository(this.response);

  final AuthResponse response;
  final List<(String, String)> reset = <(String, String)>[];

  @override
  Future<AuthResponse> resetPassword(String token, String newPassword) async {
    reset.add((token, newPassword));
    return response;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Un mot de passe oublié demandé sur le site d'une équipe : la
/// réinitialisation rend `continueTo`, et l'app propose d'y revenir au lieu de
/// partir sur son accueil (docs/LEDGER_*.md MOB-251).
void main() {
  const CentralContinuationDto continuation = CentralContinuationDto(
    siteName: 'Les Rouleurs',
    url: 'https://rouleurs.example/auth/central/start?x=1',
  );

  setUpAll(loadTestTranslations);
  tearDown(() => debugLinkOpener = null);

  Future<_FakeAuthRepository> submit(
    WidgetTester tester, {
    CentralContinuationDto? continueTo,
  }) async {
    final _FakeAuthRepository repository = _FakeAuthRepository(
      AuthResponse(continueTo: continueTo),
    );
    final GoRouter router = GoRouter(
      initialLocation: '/lien',
      routes: <RouteBase>[
        GoRoute(path: '/', builder: (_, _) => const Text('accueil')),
        GoRoute(
          path: '/lien',
          builder: (_, _) => const ResetPasswordPage(token: 't0k3n'),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(repository),
          routerProvider.overrideWithValue(router),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await _pumpFew(tester);

    await tester.enterText(
      find.byKey(keys.login.resetPasswordField),
      'newpass1234',
    );
    await tester.enterText(
      find.byKey(keys.login.resetConfirmField),
      'newpass1234',
    );
    await tester.tap(find.byKey(keys.login.resetSubmitButton));
    await _pumpFew(tester);
    expect(tester.takeException(), isNull);
    expect(repository.reset, <(String, String)>[('t0k3n', 'newpass1234')]);
    return repository;
  }

  testWidgets('avec `continueTo`, le panneau « Mot de passe modifié »', (
    WidgetTester tester,
  ) async {
    final List<Uri> opened = <Uri>[];
    debugLinkOpener = (Uri url) async {
      opened.add(url);
      return true;
    };

    await submit(tester, continueTo: continuation);

    expect(find.text('Mot de passe modifié'), findsOneWidget);
    expect(find.text('Continuer vers Les Rouleurs'), findsOneWidget);
    expect(find.byKey(keys.login.resetSubmitButton), findsNothing);
    expect(find.text('accueil'), findsNothing);

    await tester.tap(find.byKey(keys.login.continueToSiteButton));
    await _pumpFew(tester);

    expect(opened, <Uri>[Uri.parse(continuation.url)]);
    expect(find.text('accueil'), findsOneWidget);
  });

  testWidgets('un navigateur qui refuse : le bandeau, et le panneau reste', (
    WidgetTester tester,
  ) async {
    debugLinkOpener = (Uri url) async => false;

    await submit(tester, continueTo: continuation);
    await tester.tap(find.byKey(keys.login.continueToSiteButton));
    await _pumpFew(tester);
    await tester.pump(const Duration(milliseconds: 500));

    // L'URL en clair : sans elle, la personne ne peut rien faire de l'échec.
    expect(find.byType(PdlBanner), findsOneWidget);
    expect(find.textContaining(continuation.url), findsOneWidget);
    expect(find.byKey(keys.login.continueToSiteButton), findsOneWidget);
    expect(find.text('accueil'), findsNothing);
  });

  testWidgets('sans `continueTo`, l\'accueil de l\'app comme avant', (
    WidgetTester tester,
  ) async {
    await submit(tester);

    expect(find.byKey(keys.login.continueToSiteButton), findsNothing);
    expect(find.text('accueil'), findsOneWidget);
  });
}

Future<void> _pumpFew(WidgetTester tester) async {
  for (int i = 0; i < 6; i++) {
    await tester.pump(const Duration(milliseconds: 10));
  }
}
