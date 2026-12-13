import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/material.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/link_launcher.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/oauth/data/oauth_repository.dart';
import 'package:pedalons/features/oauth/domain/oauth_consent_request.dart';
import 'package:pedalons/features/oauth/presentation/pages/oauth_consent_page.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// L'écran de consentement OAuth dans l'app (docs/LEDGER_*.md API-200) : ce
/// qu'il montre, ce que chaque réponse envoie au serveur et au système, et ce
/// qu'il dit quand l'un ou l'autre refuse.
class _FakeOAuth implements OAuthRepository {
  _FakeOAuth({
    this.response,
    this.error,
    this.pending,
    this.describeError,
    this.description,
  });

  /// Ce que le serveur rend pour la lecture ; ou l'erreur qu'il rend.
  final OAuthAuthorizationRequestDto? description;
  final Object? describeError;
  final List<OAuthConsentRequest> described = <OAuthConsentRequest>[];

  final String? response;
  final Object? error;

  /// Une réponse qui n'arrive que quand le test le décide.
  final Completer<String>? pending;

  final List<OAuthConsentRequest> calls = <OAuthConsentRequest>[];

  @override
  Future<OAuthAuthorizationRequestDto> describe(OAuthConsentRequest r) async {
    described.add(r);
    if (describeError != null) throw describeError!;
    return description ?? _described;
  }

  @override
  Future<String> authorize(OAuthConsentRequest request) async {
    calls.add(request);
    if (pending != null) return pending!.future;
    if (error != null) throw error!;
    return response!;
  }
}

class _FakeAuthRepository implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeSecureStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(Ref ref, AuthState initial)
    : super(_FakeAuthRepository(), _FakeSecureStorage(), ref) {
    state = initial;
  }
}

const AuthState _signedIn = AuthState(
  isInitialized: true,
  user: UserDto(
    plannerQuota: PlannerQuotaDto(used: 0, resetsOn: '2026-12-01'),
    id: 'u-me',
    email: 'lea@example.org',
    displayName: 'Léa',
    emailVerified: true,
    contactableByMembers: true,
  ),
  accessToken: 'token',
);

const String _challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
const String _redirect = 'https://app.example.org/callback?from=x';

const String _denyRedirect =
    'https://app.example.org/callback?from=x&error=access_denied&state=a+b&iss=https%3A%2F%2Fpedalons.fr';

const OAuthAuthorizationRequestDto _described = OAuthAuthorizationRequestDto(
  clientId: 'pdl_0123456789abcdef0123456789abcdef',
  applicationName: 'Mon appli',
  redirectUri: _redirect,
  redirectKind: 'HTTPS',
  scopes: <String>[],
  denyRedirectUri: _denyRedirect,
);

DioException _apiError(int status, String code) => DioException(
  requestOptions: RequestOptions(path: '/api/oauth/authorize'),
  response: Response<Map<String, dynamic>>(
    requestOptions: RequestOptions(path: '/api/oauth/authorize'),
    statusCode: status,
    data: <String, dynamic>{'code': code, 'message': 'x'},
  ),
  type: DioExceptionType.badResponse,
);

String _link({String clientId = 'Mon appli', String? challenge}) =>
    '${Paths.oauthAuthorize()}?response_type=code'
    '&client_id=${Uri.encodeQueryComponent(clientId)}'
    '&redirect_uri=${Uri.encodeQueryComponent(_redirect)}'
    '&code_challenge=${challenge ?? _challenge}'
    '&code_challenge_method=S256&state=a+b';

/// Des pas fixes plutôt que `pumpAndSettle` : l'icône d'un état vide respire
/// en boucle, et un bouton en chargement tourne.
Future<void> settle(WidgetTester tester) async {
  for (int i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

void main() {
  setUpAll(loadTestTranslations);

  late List<Uri> launched;
  late bool launchAccepted;

  setUp(() {
    launched = <Uri>[];
    launchAccepted = true;
    debugLinkOpener = (Uri url) async {
      launched.add(url);
      return launchAccepted;
    };
  });
  tearDown(() => debugLinkOpener = null);

  Future<void> open(
    WidgetTester tester,
    _FakeOAuth oauth, {
    String? location,
  }) async {
    // Un téléphone en hauteur : tout l'écran tient sans défilement, les
    // boutons du bas compris.
    tester.view.physicalSize = const Size(400, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final GoRouter router = GoRouter(
      initialLocation: location ?? _link(),
      routes: <RouteBase>[
        GoRoute(path: '/', builder: (_, _) => const Text('accueil')),
        GoRoute(
          path: Paths.oauthAuthorize(),
          builder: (_, GoRouterState s) =>
              OAuthConsentPage(query: s.uri.queryParametersAll),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          oauthRepositoryProvider.overrideWithValue(oauth),
          authProvider.overrideWith((ref) => _StubAuthNotifier(ref, _signedIn)),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await settle(tester);
  }

  PdlButton button(WidgetTester tester, Key key) =>
      tester.widget<PdlButton>(find.byKey(key));

  testWidgets('un lien incorrect : une impasse, aucune demande montrée', (
    WidgetTester tester,
  ) async {
    final _FakeOAuth oauth = _FakeOAuth(response: 'x');
    await open(tester, oauth, location: _link(challenge: 'court'));

    expect(find.byKey(keys.oauth.invalid), findsOneWidget);
    expect(find.text('Demande invalide'), findsOneWidget);
    expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
    expect(find.byKey(keys.oauth.denyButton), findsNothing);
    expect(oauth.calls, isEmpty);
    expect(launched, isEmpty);
  });

  testWidgets('montre qui demande, pour quel compte, et l\'adresse entière', (
    WidgetTester tester,
  ) async {
    await open(tester, _FakeOAuth(response: 'x'));

    expect(find.byKey(keys.oauth.consent), findsOneWidget);
    expect(find.text('Autoriser cette application ?'), findsOneWidget);
    expect(
      find.text(
        'L\'application « Mon appli » demande à accéder au compte Léa.',
      ),
      findsOneWidget,
    );
    expect(
      find.text('Après votre réponse, Pédalons ouvrira :'),
      findsOneWidget,
    );
    final SelectableText uri = tester.widget<SelectableText>(
      find.byKey(keys.oauth.redirectUri),
    );
    expect(uri.data, _redirect);
    expect(
      find.textContaining('Pédalons n\'a pas vérifié cette application'),
      findsOneWidget,
    );
    expect(find.byKey(keys.oauth.authorizeButton), findsOneWidget);
    expect(find.byKey(keys.oauth.denyButton), findsOneWidget);
    expect(find.byKey(keys.oauth.unverified), findsOneWidget);
    expect(find.byKey(keys.oauth.localApp), findsNothing);
  });

  testWidgets('le nom affiché est celui du serveur, pas le client_id du lien', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(response: 'x'),
      location: _link(clientId: 'Nom truqué'),
    );

    expect(find.textContaining('Nom truqué'), findsNothing);
    expect(
      find.text(
        'L\'application « Mon appli » demande à accéder au compte Léa.',
      ),
      findsOneWidget,
    );
    expect(find.byKey(keys.oauth.clientId), findsOneWidget);
    expect(
      find.textContaining(_described.clientId, findRichText: true),
      findsOneWidget,
    );
  });

  testWidgets('une adresse locale : le dire', (WidgetTester tester) async {
    await open(
      tester,
      _FakeOAuth(
        response: 'x',
        description: _described.copyWith(redirectKind: 'PRIVATE_SCHEME'),
      ),
    );
    expect(find.byKey(keys.oauth.localApp), findsOneWidget);
  });

  testWidgets('client inconnu : dit sur place, aucun bouton', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(describeError: _apiError(400, 'OAUTH_CLIENT_UNKNOWN')),
    );
    expect(find.byKey(keys.oauth.unknownClient), findsOneWidget);
    expect(find.text('Application inconnue'), findsOneWidget);
    expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
    expect(launched, isEmpty);
  });

  testWidgets('adresse non enregistrée : dit sur place', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(
        describeError: _apiError(400, 'OAUTH_REDIRECT_URI_NOT_REGISTERED'),
      ),
    );
    expect(find.byKey(keys.oauth.unregisteredRedirect), findsOneWidget);
    expect(find.text('Adresse de retour non reconnue'), findsOneWidget);
    expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
  });

  testWidgets('autre 400 : demande invalide', (WidgetTester tester) async {
    await open(
      tester,
      _FakeOAuth(describeError: _apiError(400, 'BAD_REQUEST')),
    );
    expect(find.byKey(keys.oauth.invalid), findsOneWidget);
    expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
  });

  testWidgets('lecture en échec : réessayer relit la demande', (
    WidgetTester tester,
  ) async {
    final _FakeOAuth oauth = _FakeOAuth(describeError: Exception('500'));
    await open(tester, oauth);
    expect(find.byKey(keys.oauth.loadFailed), findsOneWidget);
    expect(find.text('La demande n\'a pas pu être vérifiée.'), findsOneWidget);
    expect(oauth.described, hasLength(1));

    await tester.tap(find.byKey(keys.oauth.loadRetryButton));
    await settle(tester);
    expect(oauth.described, hasLength(2));
  });

  testWidgets('autoriser sur un client supprimé entre-temps : dit sur place', (
    WidgetTester tester,
  ) async {
    final _FakeOAuth oauth = _FakeOAuth(
      error: _apiError(400, 'OAUTH_CLIENT_UNKNOWN'),
    );
    await open(tester, oauth);

    await tester.tap(find.byKey(keys.oauth.authorizeButton));
    await settle(tester);

    expect(find.byKey(keys.oauth.unknownClient), findsOneWidget);
    expect(launched, isEmpty);
  });

  testWidgets(
    'un paramètre de plus dans le lien n\'autorise rien sans le geste',
    (WidgetTester tester) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'myapp://cb?code=c0d3');
      await open(
        tester,
        oauth,
        location: '${_link()}&confirmed=true&prompt=none&auto_approve=1',
      );

      expect(find.byKey(keys.oauth.consent), findsOneWidget);
      expect(button(tester, keys.oauth.authorizeButton).onPressed, isNotNull);
      expect(oauth.calls, isEmpty);
      expect(launched, isEmpty);
    },
  );

  testWidgets('autoriser : le corps du site, puis l\'adresse du serveur', (
    WidgetTester tester,
  ) async {
    const String serverRedirect =
        'https://app.example.org/callback?from=x&code=c0d3&state=a+b';
    final _FakeOAuth oauth = _FakeOAuth(response: serverRedirect);
    await open(tester, oauth, location: '${_link()}&scope=openid&nonce=n1');

    await tester.tap(find.byKey(keys.oauth.authorizeButton));
    await settle(tester);

    expect(oauth.calls, hasLength(1));
    final OAuthConsentRequest sent = oauth.calls.single;
    expect(sent.clientId, 'Mon appli');
    expect(sent.redirectUri, _redirect);
    expect(sent.codeChallenge, _challenge);
    expect(sent.state, 'a b');
    expect(sent.scope, 'openid');
    expect(sent.nonce, 'n1');
    expect(launched, <Uri>[Uri.parse(serverRedirect)]);
    expect(find.byKey(keys.oauth.granted), findsOneWidget);
    expect(find.text('Accès accordé à « Mon appli »'), findsOneWidget);
    // Revenu dans l'app, plus rien ne permet d'émettre un second code.
    expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
    expect(find.byKey(keys.oauth.cannotOpen), findsNothing);
  });

  testWidgets('refuser : aucun appel, l\'erreur et le state à l\'application', (
    WidgetTester tester,
  ) async {
    final _FakeOAuth oauth = _FakeOAuth(response: 'x');
    await open(tester, oauth);

    await tester.tap(find.byKey(keys.oauth.denyButton));
    await settle(tester);

    expect(oauth.calls, isEmpty);
    expect(launched, <Uri>[Uri.parse(_denyRedirect)]);
    expect(find.byKey(keys.oauth.denied), findsOneWidget);
    expect(find.text('Accès refusé'), findsOneWidget);
    expect(find.byKey(keys.oauth.denyButton), findsNothing);
  });

  testWidgets('un appel qui échoue le dit, et laisse réessayer', (
    WidgetTester tester,
  ) async {
    final _FakeOAuth oauth = _FakeOAuth(error: Exception('500'));
    await open(tester, oauth);

    await tester.tap(find.byKey(keys.oauth.authorizeButton));
    await settle(tester);

    expect(find.byKey(keys.oauth.authorizeError), findsOneWidget);
    expect(
      find.text('L\'autorisation a échoué. Veuillez réessayer.'),
      findsOneWidget,
    );
    expect(launched, isEmpty);
    expect(button(tester, keys.oauth.authorizeButton).onPressed, isNotNull);
    expect(button(tester, keys.oauth.denyButton).onPressed, isNotNull);
  });

  testWidgets('un geste à la fois : pendant l\'appel, refuser est éteint', (
    WidgetTester tester,
  ) async {
    final Completer<String> answer = Completer<String>();
    final _FakeOAuth oauth = _FakeOAuth(pending: answer);
    await open(tester, oauth);

    await tester.tap(find.byKey(keys.oauth.authorizeButton));
    await tester.pump();

    expect(button(tester, keys.oauth.authorizeButton).loading, isTrue);
    expect(button(tester, keys.oauth.authorizeButton).onPressed, isNull);
    expect(button(tester, keys.oauth.denyButton).onPressed, isNull);
    await tester.tap(find.byKey(keys.oauth.denyButton), warnIfMissed: false);
    await tester.tap(
      find.byKey(keys.oauth.authorizeButton),
      warnIfMissed: false,
    );
    await tester.pump();
    expect(oauth.calls, hasLength(1));
    expect(launched, isEmpty);

    answer.complete('myapp://cb?code=c0d3');
    await settle(tester);
    expect(launched, <Uri>[Uri.parse('myapp://cb?code=c0d3')]);
  });

  testWidgets('lancement refusé : le dire, puis relancer la même adresse', (
    WidgetTester tester,
  ) async {
    launchAccepted = false;
    final _FakeOAuth oauth = _FakeOAuth(response: 'myapp://cb?code=c0d3');
    await open(tester, oauth);

    await tester.tap(find.byKey(keys.oauth.authorizeButton));
    await settle(tester);

    expect(find.byKey(keys.oauth.granted), findsOneWidget);
    expect(find.byKey(keys.oauth.cannotOpen), findsOneWidget);
    expect(find.text('Copier'), findsNothing);

    launchAccepted = true;
    await tester.tap(find.byKey(keys.oauth.retryButton));
    await settle(tester);

    expect(oauth.calls, hasLength(1), reason: 'aucun nouvel appel');
    expect(launched, <Uri>[
      Uri.parse('myapp://cb?code=c0d3'),
      Uri.parse('myapp://cb?code=c0d3'),
    ]);
    expect(find.byKey(keys.oauth.cannotOpen), findsNothing);
  });

  testWidgets('« Retour à l\'accueil » mène à l\'accueil', (
    WidgetTester tester,
  ) async {
    await open(tester, _FakeOAuth(response: 'x'));
    await tester.tap(find.byKey(keys.oauth.denyButton));
    await settle(tester);

    await tester.tap(find.byKey(keys.oauth.homeButton));
    await settle(tester);

    expect(find.text('accueil'), findsOneWidget);
  });
}
