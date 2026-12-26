import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/passkey_management_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/auth/providers/pending_sign_in_link.dart';
import 'package:pedalons/features/oauth/data/oauth_repository.dart';
import 'package:pedalons/features/oauth/domain/oauth_consent_request.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// Sans session, avec le **vrai routeur** (docs/LEDGER_*.md API-275) : la
/// connexion faite sur la page de consentement relance la redirection, qui ne
/// doit ni quitter la page ni la recréer — son ticket serait perdu.
class _FakeOAuth extends Fake implements OAuthRepository {
  int tickets = 0;
  final List<String?> describedWith = <String?>[];

  @override
  Future<String> reauthenticationTicket(OAuthConsentRequest r) async =>
      'ticket-${++tickets}';

  @override
  Future<OAuthAuthorizationRequestDto> describe(
    OAuthConsentRequest r, {
    String? reauthentication,
  }) async {
    describedWith.add(reauthentication);
    return const OAuthAuthorizationRequestDto(
      clientId: 'pdl_1',
      applicationName: 'Mon appli',
      redirectUri: 'https://app.example.org/cb',
      redirectKind: 'HTTPS',
      scopes: <OAuthScope>[OAuthScope.openid],
      denyRedirectUri: 'https://app.example.org/cb?error=access_denied',
      newScopes: <OAuthScope>[OAuthScope.openid],
      decision: 'ASK',
      clientKind: 'REGISTERED',
      remembersConsent: true,
    );
  }
}

class _FakeAuthRepository extends Fake implements AuthRepository {
  @override
  Future<AuthResponse> loginWithPassword(String email, String password) async =>
      const AuthResponse(
        accessToken: 'token',
        refreshToken: 'refresh',
        user: UserDto(
          plannerQuota: PlannerQuotaDto(used: 0, resetsOn: '2026-12-01'),
          id: 'u-me',
          email: 'lea@example.org',
          displayName: 'Léa',
          emailVerified: true,
          contactableByMembers: true,
        ),
      );
}

class _FakeStorage extends Fake implements SecureTokenStorage {
  @override
  Future<void> saveRefreshToken(String token) async {}

  @override
  Future<String?> getRefreshToken() async => null;
}

class _FakeUsers extends Fake implements UsersClient {
  @override
  Future<UserDto> getMe() => throw Exception('hors ligne');
}

class _FakePasskeys extends Fake implements PasskeyManagementRepository {
  @override
  Future<List<PasskeyDto>> listPasskeys() async => <PasskeyDto>[];
}

class _SignedOut extends AuthNotifier {
  _SignedOut(Ref ref) : super(_FakeAuthRepository(), _FakeStorage(), ref) {
    state = const AuthState(isInitialized: true);
  }
}

void main() {
  setUpAll(loadTestTranslations);

  testWidgets('sans session : une seule connexion, la page reste', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(400, 3200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final _FakeOAuth oauth = _FakeOAuth();
    final ProviderContainer container = ProviderContainer(
      overrides: [
        oauthRepositoryProvider.overrideWithValue(oauth),
        usersClientProvider.overrideWithValue(_FakeUsers()),
        passkeyManagementRepositoryProvider.overrideWithValue(_FakePasskeys()),
        authProvider.overrideWith(_SignedOut.new),
      ],
    );
    addTearDown(container.dispose);
    final GoRouter router = container.read(routerProvider);
    // La transition de page quittée doit être finie : sinon l'écran de
    // connexion ordinaire est encore monté sous la page de consentement.
    Future<void> settle() async {
      for (int i = 0; i < 40; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await settle();

    final String link =
        '${Paths.oauthAuthorize()}?response_type=code&client_id=pdl_1'
        '&redirect_uri=https%3A%2F%2Fapp.example.org%2Fcb'
        '&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
        '&code_challenge_method=S256&prompt=login';
    final PendingSignInLink pending = container.read(pendingSignInLinkProvider);
    await openDeepLink(router, link, signedIn: false, pending: pending);
    await settle();

    await tester.enterText(
      find.byKey(keys.login.emailField),
      'lea@example.org',
    );
    await tester.enterText(find.byKey(keys.login.passwordField), 'secret');
    await tester.tap(find.byKey(keys.login.submitButton));
    await settle();

    expect(find.byKey(keys.oauth.consent), findsOneWidget);
    expect(find.byKey(keys.login.submitButton), findsNothing);
    expect(oauth.tickets, 1);
    expect(oauth.describedWith, <String?>['ticket-1']);
    expect(pending.location, isNull);
    expect(router.routerDelegate.currentConfiguration.uri.toString(), link);
  });
}
