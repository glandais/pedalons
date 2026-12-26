import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/link_launcher.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/passkey_management_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/auth/services/passkey_service.dart';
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
    this.descriptions,
  });

  /// Ce que le serveur rend pour la lecture ; ou l'erreur qu'il rend.
  final OAuthAuthorizationRequestDto? description;
  final Object? describeError;

  /// Des lectures successives (la dernière se répète) : la relecture qui suit
  /// `OAUTH_CONSENT_REQUIRED` rend autre chose que la première.
  final List<OAuthAuthorizationRequestDto>? descriptions;
  final List<OAuthConsentRequest> described = <OAuthConsentRequest>[];

  final String? response;
  final Object? error;

  /// Une réponse qui n'arrive que quand le test le décide.
  final Completer<String>? pending;

  final List<OAuthConsentRequest> calls = <OAuthConsentRequest>[];

  /// Le `remembered` de chaque appel d'`authorize`.
  final List<bool> remembered = <bool>[];

  /// Nouvelle connexion (docs/LEDGER_*.md API-275). [onDescribe] remplace la
  /// réponse de la lecture, selon le ticket présenté ; [authorizeErrors] sont
  /// rendues une à une avant [response].
  Object Function(String? ticket)? onDescribe;
  final List<Object> authorizeErrors = <Object>[];
  Object? ticketError;
  final List<OAuthConsentRequest> ticketed = <OAuthConsentRequest>[];
  final List<String?> describedWith = <String?>[];
  final List<String?> authorizedWith = <String?>[];

  @override
  Future<String> reauthenticationTicket(OAuthConsentRequest r) async {
    ticketed.add(r);
    if (ticketError != null) throw ticketError!;
    return 'ticket-${ticketed.length}';
  }

  @override
  Future<OAuthAuthorizationRequestDto> describe(
    OAuthConsentRequest r, {
    String? reauthentication,
  }) async {
    described.add(r);
    describedWith.add(reauthentication);
    if (onDescribe != null) {
      final Object answer = onDescribe!(reauthentication);
      if (answer is OAuthAuthorizationRequestDto) return answer;
      throw answer;
    }
    if (describeError != null) throw describeError!;
    final List<OAuthAuthorizationRequestDto>? many = descriptions;
    if (many != null) {
      return many[(described.length - 1).clamp(0, many.length - 1)];
    }
    return description ?? _described;
  }

  @override
  Future<String> authorize(
    OAuthConsentRequest request, {
    bool remembered = false,
    String? reauthentication,
  }) async {
    authorizedWith.add(reauthentication);
    calls.add(request);
    this.remembered.add(remembered);
    if (pending != null) return pending!.future;
    if (authorizeErrors.isNotEmpty) throw authorizeErrors.removeAt(0);
    if (error != null) throw error!;
    return response!;
  }
}

class _FakeAuthRepository implements AuthRepository {
  Object? loginError;
  String userId = 'u-me';
  int logins = 0;
  int logouts = 0;

  AuthResponse get _session => AuthResponse(
    accessToken: 'token-$userId',
    refreshToken: 'refresh-$userId',
    user: _signedIn.user!.copyWith(id: userId, displayName: 'Léa'),
  );

  @override
  Future<AuthResponse> loginWithPassword(String email, String password) async {
    logins++;
    if (loginError != null) throw loginError!;
    return _session;
  }

  @override
  Future<AuthResponse> authenticateWithPasskey(
    Map<String, dynamic> credential,
  ) async {
    logins++;
    return _session;
  }

  @override
  Future<void> logout(String? refreshToken) async => logouts++;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeSecureStorage implements SecureTokenStorage {
  String? saved;

  @override
  Future<void> saveRefreshToken(String token) async => saved = token;

  @override
  Future<String?> getRefreshToken() async => saved;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeUsers extends Fake implements UsersClient {
  @override
  Future<UserDto> getMe() => throw Exception('hors ligne');
}

class _FakePasskeys extends Fake implements PasskeyManagementRepository {
  @override
  Future<List<PasskeyDto>> listPasskeys() async => <PasskeyDto>[];
}

class _FakePasskeyService extends Fake implements PasskeyService {
  _FakePasskeyService(this.ref);

  final Ref ref;

  @override
  Future<bool> isSupported() async => true;

  @override
  Future<void> authenticate() => ref
      .read(authProvider.notifier)
      .authenticateWithPasskey(<String, dynamic>{});
}

class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(
    Ref ref,
    AuthState initial, {
    _FakeAuthRepository? repository,
    _FakeSecureStorage? storage,
  }) : super(
         repository ?? _FakeAuthRepository(),
         storage ?? _FakeSecureStorage(),
         ref,
       ) {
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
  scopes: <OAuthScope>[OAuthScope.openid, OAuthScope.read],
  denyRedirectUri: _denyRedirect,
  newScopes: <OAuthScope>[OAuthScope.openid, OAuthScope.read],
  decision: 'ASK',
  clientKind: 'REGISTERED',
  remembersConsent: true,
);

const String _errorRedirect =
    'https://app.example.org/callback?from=x&error=login_required&state=a+b&iss=https%3A%2F%2Fpedalons.fr';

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
    tester.view.physicalSize = const Size(400, 3200);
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
    // Rien de ce que le lien prétend n'est repris : ni question, ni
    // identifiant, ni liste d'autorisations.
    expect(find.byKey(keys.oauth.question), findsNothing);
    expect(find.byKey(keys.oauth.clientId), findsNothing);
    expect(find.byKey(keys.oauth.scopeList), findsNothing);
    expect(find.textContaining('Mon appli'), findsNothing);
    expect(launched, isEmpty);
  });

  testWidgets('client connu : son nom et ses scopes en clair', (
    WidgetTester tester,
  ) async {
    await open(tester, _FakeOAuth(response: 'x'));

    expect(
      find.text(
        'L\'application « Mon appli » demande à accéder au compte Léa.',
      ),
      findsOneWidget,
    );
    expect(find.byKey(keys.oauth.scopeList), findsOneWidget);
    expect(find.byKey(keys.oauth.scope(OAuthScope.openid)), findsOneWidget);
    expect(find.byKey(keys.oauth.scope(OAuthScope.read)), findsOneWidget);
    expect(find.text('Vous reconnaître'), findsOneWidget);
    expect(find.text('Lire vos équipes'), findsOneWidget);
    expect(find.byKey(keys.oauth.scopeUnknown), findsNothing);
    expect(
      find.byWidgetPredicate(
        (Widget w) => w is Text && (w.data ?? '').startsWith('oauth.scopes.'),
      ),
      findsNothing,
    );
  });

  testWidgets(
    'un scope sans libellé : la ligne générique, et Autoriser reste possible',
    (WidgetTester tester) async {
      const String serverRedirect =
          'https://app.example.org/callback?from=x&code=c0d3&state=a+b';
      final _FakeOAuth oauth = _FakeOAuth(
        response: serverRedirect,
        description: _described.copyWith(
          scopes: <OAuthScope>[OAuthScope.openid, OAuthScope.$unknown],
          newScopes: <OAuthScope>[OAuthScope.openid, OAuthScope.$unknown],
        ),
      );
      await open(tester, oauth, location: '${_link()}&scope=openid+futur');

      expect(find.byKey(keys.oauth.scope(OAuthScope.openid)), findsOneWidget);
      expect(find.byKey(keys.oauth.scopeUnknown), findsOneWidget);
      expect(find.text('Une autre autorisation'), findsOneWidget);
      // Le nom brut tiré du lien n'est jamais montré.
      expect(find.textContaining('futur'), findsNothing);
      expect(button(tester, keys.oauth.authorizeButton).onPressed, isNotNull);

      await tester.tap(find.byKey(keys.oauth.authorizeButton));
      await settle(tester);

      expect(oauth.calls.single.scope, 'openid futur');
      expect(launched, <Uri>[Uri.parse(serverRedirect)]);
    },
  );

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

  testWidgets(
    'ASK : une ligne par autorisation, dans l\'ordre, sans « Nouveau »',
    (WidgetTester tester) async {
      await open(tester, _FakeOAuth(response: 'x'));

      expect(find.byKey(keys.oauth.scopeList), findsOneWidget);
      expect(find.byKey(keys.oauth.scope(OAuthScope.openid)), findsOneWidget);
      expect(find.byKey(keys.oauth.scope(OAuthScope.read)), findsOneWidget);
      expect(
        find.byKey(keys.oauth.scope(OAuthScope.participate)),
        findsNothing,
      );
      final double openid = tester
          .getTopLeft(find.byKey(keys.oauth.scope(OAuthScope.openid)))
          .dy;
      final double read = tester
          .getTopLeft(find.byKey(keys.oauth.scope(OAuthScope.read)))
          .dy;
      expect(openid, lessThan(read));
      expect(find.text('Vous reconnaître'), findsOneWidget);
      expect(find.text('Lire vos équipes'), findsOneWidget);
      // Aucun accord n'existait : tout est nouveau, rien à marquer.
      expect(find.byKey(keys.oauth.scopeNew(OAuthScope.read)), findsNothing);
      expect(find.byKey(keys.oauth.limits), findsOneWidget);
      expect(find.textContaining('tout ce que votre compte'), findsNothing);
      expect(find.textContaining('retiendra votre accord'), findsOneWidget);
    },
  );

  testWidgets(
    'ASK avec un accord existant : « Nouveau » sur ce qui s\'ajoute',
    (WidgetTester tester) async {
      await open(
        tester,
        _FakeOAuth(
          response: 'x',
          description: _described.copyWith(
            newScopes: const <OAuthScope>[OAuthScope.read],
          ),
        ),
      );

      expect(find.byKey(keys.oauth.scopeNew(OAuthScope.read)), findsOneWidget);
      expect(find.byKey(keys.oauth.scopeNew(OAuthScope.openid)), findsNothing);
    },
  );

  testWidgets('une adresse locale : l\'accord n\'est pas retenu, et le dit', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(
        response: 'x',
        description: _described.copyWith(
          redirectKind: 'PRIVATE_SCHEME',
          remembersConsent: false,
        ),
      ),
    );
    expect(find.textContaining('à chaque fois'), findsOneWidget);
    expect(find.textContaining('retiendra votre accord'), findsNothing);
  });

  testWidgets('le client intégré : prévenu qu\'il tourne sur cet ordinateur', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(
        response: 'x',
        description: _described.copyWith(
          clientId: 'pedalons:mcp',
          applicationName: 'Pédalons MCP',
          redirectKind: 'LOOPBACK',
          clientKind: 'BUILTIN',
          remembersConsent: false,
        ),
      ),
    );
    expect(find.textContaining('serveur MCP de Pédalons'), findsOneWidget);
    expect(find.textContaining("n'a pas vérifié"), findsNothing);
    expect(find.textContaining('à chaque fois'), findsOneWidget);
  });

  testWidgets(
    'un client décrit par un document : hôtes, non vérifié, à chaque fois',
    (WidgetTester tester) async {
      await open(
        tester,
        _FakeOAuth(
          response: 'x',
          description: _described.copyWith(
            clientId: 'https://client.example.org/oauth/client.json',
            applicationName: 'Assistant',
            clientKind: 'METADATA_DOCUMENT',
            remembersConsent: false,
            clientHost: 'client.example.org',
            redirectHost: 'client.example.org',
          ),
        ),
      );
      expect(
        find.textContaining('publié sur client.example.org'),
        findsOneWidget,
      );
      expect(find.byKey(keys.oauth.redirectHost), findsOneWidget);
      expect(find.byKey(keys.oauth.hostsDiffer), findsNothing);
      expect(find.textContaining('à chaque connexion'), findsOneWidget);
      expect(find.textContaining('retiendra votre accord'), findsNothing);
    },
  );

  testWidgets('hôtes différents : l\'avertissement', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(
        response: 'x',
        description: _described.copyWith(
          clientKind: 'METADATA_DOCUMENT',
          remembersConsent: false,
          clientHost: 'client.example.org',
          redirectHost: 'elsewhere.example.net',
        ),
      ),
    );
    expect(find.byKey(keys.oauth.hostsDiffer), findsOneWidget);
    expect(find.textContaining('elsewhere.example.net'), findsWidgets);
  });

  testWidgets(
    'document illisible, à la lecture ou à Autoriser : dit sur place',
    (WidgetTester tester) async {
      await open(
        tester,
        _FakeOAuth(
          describeError: _apiError(400, 'OAUTH_CLIENT_METADATA_INVALID'),
        ),
      );
      expect(find.byKey(keys.oauth.metadataInvalid), findsOneWidget);
      expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
    },
  );

  testWidgets('trop de demandes de lecture : dit sur place', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(
        describeError: _apiError(429, 'OAUTH_CLIENT_METADATA_RATE_LIMITED'),
      ),
    );
    expect(find.byKey(keys.oauth.metadataRateLimited), findsOneWidget);
  });

  testWidgets('Autoriser : le document a changé, dit sur place', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(error: _apiError(400, 'OAUTH_CLIENT_METADATA_INVALID')),
    );
    await tester.tap(find.byKey(keys.oauth.authorizeButton));
    await settle(tester);
    expect(find.byKey(keys.oauth.metadataInvalid), findsOneWidget);
    expect(launched, isEmpty);
  });

  testWidgets(
    'ISSUE : un seul authorize(remembered), puis l\'adresse du serveur',
    (WidgetTester tester) async {
      const String serverRedirect =
          'https://app.example.org/callback?from=x&code=c0d3&state=a+b';
      final _FakeOAuth oauth = _FakeOAuth(
        response: serverRedirect,
        description: _described.copyWith(decision: 'ISSUE'),
      );
      await open(tester, oauth);

      expect(oauth.calls, hasLength(1));
      expect(oauth.remembered, <bool>[true]);
      expect(launched, <Uri>[Uri.parse(serverRedirect)]);
      expect(find.byKey(keys.oauth.returning), findsOneWidget);
      expect(find.text('Retour vers « Mon appli »…'), findsOneWidget);
      expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
      expect(find.byKey(keys.oauth.consent), findsNothing);
    },
  );

  testWidgets('ISSUE, lancement refusé : le dire, sans nouvel appel', (
    WidgetTester tester,
  ) async {
    launchAccepted = false;
    final _FakeOAuth oauth = _FakeOAuth(
      response: 'myapp://cb?code=c0d3',
      description: _described.copyWith(decision: 'ISSUE'),
    );
    await open(tester, oauth);

    expect(find.byKey(keys.oauth.cannotOpen), findsOneWidget);
    launchAccepted = true;
    await tester.tap(find.byKey(keys.oauth.retryButton));
    await settle(tester);
    expect(oauth.calls, hasLength(1));
    expect(launched, hasLength(2));
  });

  testWidgets(
    'ISSUE refusé (OAUTH_CONSENT_REQUIRED) : relit, puis montre l\'écran',
    (WidgetTester tester) async {
      final _FakeOAuth oauth = _FakeOAuth(
        error: _apiError(400, 'OAUTH_CONSENT_REQUIRED'),
        descriptions: <OAuthAuthorizationRequestDto>[
          _described.copyWith(decision: 'ISSUE'),
          _described,
        ],
      );
      await open(tester, oauth);

      expect(oauth.described, hasLength(2));
      expect(oauth.calls, hasLength(1), reason: 'pas de boucle');
      expect(find.byKey(keys.oauth.consent), findsOneWidget);
      expect(find.byKey(keys.oauth.authorizeButton), findsOneWidget);
      expect(launched, isEmpty);
    },
  );

  testWidgets(
    'ISSUE refusé tandis que le serveur redit ISSUE : l\'écran, pas de boucle',
    (WidgetTester tester) async {
      final _FakeOAuth oauth = _FakeOAuth(
        error: _apiError(400, 'OAUTH_CONSENT_REQUIRED'),
        description: _described.copyWith(decision: 'ISSUE'),
      );
      await open(tester, oauth);

      expect(oauth.calls, hasLength(1));
      expect(find.byKey(keys.oauth.consent), findsOneWidget);
    },
  );

  testWidgets('RETURN_ERROR : ouvre errorRedirectUri sans rien émettre', (
    WidgetTester tester,
  ) async {
    final _FakeOAuth oauth = _FakeOAuth(
      response: 'x',
      description: _described.copyWith(
        decision: 'RETURN_ERROR',
        errorRedirectUri: _errorRedirect,
      ),
    );
    await open(tester, oauth, location: '${_link()}&prompt=none');

    expect(oauth.calls, isEmpty);
    expect(launched, <Uri>[Uri.parse(_errorRedirect)]);
    expect(find.byKey(keys.oauth.returning), findsOneWidget);
    expect(oauth.described.single.prompt, 'none');
  });

  testWidgets('OFFER_RETURN : une carte, aucune ouverture sans le clic', (
    WidgetTester tester,
  ) async {
    final _FakeOAuth oauth = _FakeOAuth(
      response: 'x',
      description: _described.copyWith(
        decision: 'OFFER_RETURN',
        errorRedirectUri: _errorRedirect,
      ),
    );
    await open(tester, oauth, location: '${_link()}&prompt=none');

    expect(find.byKey(keys.oauth.offerReturn), findsOneWidget);
    expect(find.text('Retour vers l\'application'), findsOneWidget);
    expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
    expect(oauth.calls, isEmpty);
    expect(launched, isEmpty);

    await tester.tap(find.byKey(keys.oauth.offerReturnButton));
    await settle(tester);

    expect(oauth.calls, isEmpty);
    expect(launched, <Uri>[Uri.parse(_errorRedirect)]);
  });

  testWidgets('OAUTH_SCOPE_INVALID : une carte sur place, rien n\'est ouvert', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(describeError: _apiError(400, 'OAUTH_SCOPE_INVALID')),
    );
    expect(find.byKey(keys.oauth.scopeInvalid), findsOneWidget);
    expect(find.text('Autorisations demandées invalides'), findsOneWidget);
    expect(find.byKey(keys.oauth.authorizeButton), findsNothing);
    expect(launched, isEmpty);
  });

  testWidgets('OAUTH_TARGET_INVALID : une carte sur place', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(describeError: _apiError(400, 'OAUTH_TARGET_INVALID')),
    );
    expect(find.byKey(keys.oauth.targetInvalid), findsOneWidget);
    expect(find.text('Service inconnu'), findsOneWidget);
    expect(launched, isEmpty);
  });

  testWidgets('OAUTH_REQUEST_UNSUPPORTED : une carte sur place', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeOAuth(describeError: _apiError(400, 'OAUTH_REQUEST_UNSUPPORTED')),
    );
    expect(find.byKey(keys.oauth.requestUnsupported), findsOneWidget);
    expect(find.text('Demande non prise en charge'), findsOneWidget);
    expect(launched, isEmpty);
  });

  group('nouvelle connexion (API-275)', () {
    late _FakeAuthRepository auth;
    late _FakeSecureStorage storage;
    late ProviderContainer container;

    setUp(() {
      auth = _FakeAuthRepository();
      storage = _FakeSecureStorage();
    });

    DioException required() =>
        _apiError(400, 'OAUTH_REAUTHENTICATION_REQUIRED');

    /// Refuse tant qu'aucun ticket n'est présenté, comme le serveur pour une
    /// connexion trop ancienne.
    Object staleUntilTicket(String? ticket) =>
        ticket == null ? required() : _described;

    Future<GoRouter> openReauth(
      WidgetTester tester,
      _FakeOAuth oauth, {
      required String query,
      AuthState initial = _signedIn,
    }) async {
      tester.view.physicalSize = const Size(400, 3200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final GoRouter router = GoRouter(
        initialLocation: '${_link()}$query',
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
      container = ProviderContainer(
        overrides: [
          oauthRepositoryProvider.overrideWithValue(oauth),
          usersClientProvider.overrideWithValue(_FakeUsers()),
          passkeyManagementRepositoryProvider.overrideWithValue(
            _FakePasskeys(),
          ),
          passkeyServiceProvider.overrideWith(_FakePasskeyService.new),
          authProvider.overrideWith(
            (ref) => _StubAuthNotifier(
              ref,
              initial,
              repository: auth,
              storage: storage,
            ),
          ),
        ],
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(
            theme: PedalonsTheme.build(Brightness.light),
            routerConfig: router,
          ),
        ),
      );
      await settle(tester);
      return router;
    }

    Future<void> signIn(WidgetTester tester) async {
      await tester.enterText(
        find.byKey(keys.login.emailField),
        'lea@example.org',
      );
      await tester.enterText(find.byKey(keys.login.passwordField), 'secret');
      await tester.tap(find.byKey(keys.login.submitButton));
      await settle(tester);
    }

    testWidgets('connexion trop ancienne pour max_age : exigée, puis aboutit', (
      WidgetTester tester,
    ) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'myapp://cb?code=c')
        ..onDescribe = staleUntilTicket;
      await openReauth(tester, oauth, query: '&max_age=60');

      expect(find.byKey(keys.login.reauthTitle), findsOneWidget);
      expect(find.text('Confirmez votre identité'), findsOneWidget);
      expect(
        find.text(
          'L\'application demande une nouvelle connexion avant de continuer.',
        ),
        findsOneWidget,
      );
      expect(find.textContaining('Mon appli'), findsNothing);
      expect(find.byKey(keys.login.showRegisterButton), findsNothing);
      expect(find.byKey(keys.login.discoverFeaturesButton), findsNothing);
      // Lue d'abord, sans ticket ; le ticket avant le formulaire.
      expect(oauth.describedWith, <String?>[null]);
      expect(oauth.ticketed, hasLength(1));

      await signIn(tester);

      expect(find.byKey(keys.oauth.consent), findsOneWidget);
      expect(oauth.describedWith, <String?>[null, 'ticket-1']);
      await tester.tap(find.byKey(keys.oauth.authorizeButton));
      await settle(tester);
      expect(oauth.authorizedWith, <String?>['ticket-1']);
      expect(oauth.calls.single.maxAge, '60');
      expect(find.byKey(keys.oauth.granted), findsOneWidget);
    });

    testWidgets('connexion récente pour max_age : aucun écran de plus', (
      WidgetTester tester,
    ) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'x');
      await openReauth(tester, oauth, query: '&max_age=86400');

      expect(find.byKey(keys.oauth.consent), findsOneWidget);
      expect(oauth.ticketed, isEmpty);
      expect(auth.logins, 0);
    });

    testWidgets('prompt=login avec une session : exigée, et un autre compte', (
      WidgetTester tester,
    ) async {
      auth.userId = 'u-autre';
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..onDescribe = staleUntilTicket;
      await openReauth(tester, oauth, query: '&prompt=login');
      expect(find.byKey(keys.login.submitButton), findsOneWidget);

      await signIn(tester);

      expect(find.byKey(keys.oauth.consent), findsOneWidget);
      expect(container.read(authProvider).user?.id, 'u-autre');
      expect(storage.saved, 'refresh-u-autre');
      expect(auth.logouts, 0);
    });

    testWidgets('la clé d\'accès compte aussi', (WidgetTester tester) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..onDescribe = staleUntilTicket;
      await openReauth(tester, oauth, query: '&prompt=login');

      await tester.tap(find.text('Se connecter avec une clé d\'accès'));
      await settle(tester);

      expect(find.byKey(keys.oauth.consent), findsOneWidget);
      expect(oauth.describedWith.last, 'ticket-1');
    });

    testWidgets('max_age=0 : une connexion après le ticket, sans boucle', (
      WidgetTester tester,
    ) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..onDescribe = staleUntilTicket;
      await openReauth(tester, oauth, query: '&max_age=0');
      await signIn(tester);

      expect(find.byKey(keys.oauth.consent), findsOneWidget);
      expect(oauth.ticketed, hasLength(1));
      expect(auth.logins, 1);
    });

    testWidgets('sans session : une seule connexion', (
      WidgetTester tester,
    ) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'x');
      await openReauth(
        tester,
        oauth,
        query: '&prompt=login',
        initial: const AuthState(isInitialized: true),
      );

      // Rien lu avant la connexion : le ticket, puis le formulaire.
      expect(oauth.described, isEmpty);
      expect(oauth.ticketed, hasLength(1));
      await signIn(tester);

      expect(oauth.describedWith, <String?>['ticket-1']);
      expect(find.byKey(keys.oauth.consent), findsOneWidget);
      expect(find.byKey(keys.login.submitButton), findsNothing);
      expect(auth.logins, 1);
    });

    testWidgets('un échec de connexion se dit, et garde la session', (
      WidgetTester tester,
    ) async {
      auth.loginError = _apiError(401, 'INVALID_CREDENTIALS');
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..onDescribe = staleUntilTicket;
      await openReauth(tester, oauth, query: '&prompt=login');
      await signIn(tester);

      expect(find.byKey(keys.login.loginError), findsOneWidget);
      expect(container.read(authProvider).isAuthenticated, isTrue);
      expect(container.read(authProvider).accessToken, 'token');
      expect(oauth.described, hasLength(1));
    });

    testWidgets('renoncer : l\'accueil, la session reste ouverte', (
      WidgetTester tester,
    ) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..onDescribe = staleUntilTicket;
      await openReauth(tester, oauth, query: '&prompt=login');

      await tester.tap(find.byKey(keys.login.reauthCancelButton));
      await settle(tester);

      expect(find.text('accueil'), findsOneWidget);
      expect(container.read(authProvider).isAuthenticated, isTrue);
      expect(auth.logouts, 0);
      expect(oauth.calls, isEmpty);
    });

    testWidgets('pas de ticket, pas de formulaire ; Réessayer', (
      WidgetTester tester,
    ) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..onDescribe = staleUntilTicket
        ..ticketError = Exception('500');
      await openReauth(tester, oauth, query: '&prompt=login');

      expect(find.byKey(keys.oauth.reauthFailed), findsOneWidget);
      expect(find.byKey(keys.login.submitButton), findsNothing);

      oauth.ticketError = null;
      await tester.tap(find.byKey(keys.oauth.reauthRetryButton));
      await settle(tester);
      expect(find.byKey(keys.login.submitButton), findsOneWidget);
    });

    testWidgets('encore exigée après connexion : un formulaire neuf, sans '
        'boucle', (WidgetTester tester) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..onDescribe = (_) => required();
      await openReauth(tester, oauth, query: '&prompt=login');
      await signIn(tester);

      expect(find.byKey(keys.login.submitButton), findsOneWidget);
      expect(oauth.ticketed, hasLength(2));
      expect(oauth.described, hasLength(2));
      expect(auth.logins, 1);
      expect(
        tester
            .widget<EditableText>(
              find.descendant(
                of: find.byKey(keys.login.passwordField),
                matching: find.byType(EditableText),
              ),
            )
            .controller
            .text,
        isEmpty,
      );
    });

    testWidgets('max_age expiré à l\'accord : la connexion, puis l\'accord', (
      WidgetTester tester,
    ) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'myapp://cb?code=c')
        ..authorizeErrors.add(required());
      await openReauth(tester, oauth, query: '&max_age=5');

      await tester.tap(find.byKey(keys.oauth.authorizeButton));
      await settle(tester);
      expect(find.byKey(keys.login.submitButton), findsOneWidget);
      expect(launched, isEmpty);

      await signIn(tester);
      await tester.tap(find.byKey(keys.oauth.authorizeButton));
      await settle(tester);
      expect(oauth.authorizedWith, <String?>[null, 'ticket-1']);
      expect(launched, <Uri>[Uri.parse('myapp://cb?code=c')]);
    });

    testWidgets('ISSUE refusé faute de connexion : le formulaire, puis '
        'l\'émission avec le ticket', (WidgetTester tester) async {
      final _FakeOAuth oauth = _FakeOAuth(
        response: 'myapp://cb?code=c',
        description: _described.copyWith(decision: 'ISSUE'),
      )..authorizeErrors.add(required());
      await openReauth(tester, oauth, query: '&max_age=5');
      expect(find.byKey(keys.login.submitButton), findsOneWidget);

      await signIn(tester);

      expect(oauth.authorizedWith, <String?>[null, 'ticket-1']);
      expect(oauth.remembered, <bool>[true, true]);
      expect(launched, <Uri>[Uri.parse('myapp://cb?code=c')]);
    });

    testWidgets('prompt=none trop ancien : jamais de formulaire', (
      WidgetTester tester,
    ) async {
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..onDescribe = (_) => _described.copyWith(
          decision: 'RETURN_ERROR',
          errorRedirectUri: _errorRedirect,
        );
      await openReauth(tester, oauth, query: '&prompt=none&max_age=5');

      expect(find.byKey(keys.login.submitButton), findsNothing);
      expect(oauth.ticketed, isEmpty);
      expect(launched, <Uri>[Uri.parse(_errorRedirect)]);
    });

    testWidgets('prompt=none refusé à l\'accord : relit, login_required', (
      WidgetTester tester,
    ) async {
      int reads = 0;
      final _FakeOAuth oauth = _FakeOAuth(response: 'x')
        ..authorizeErrors.add(required());
      oauth.onDescribe = (_) => ++reads == 1
          ? _described.copyWith(
              decision: 'ISSUE',
              errorRedirectUri: _errorRedirect,
            )
          : _described.copyWith(
              decision: 'RETURN_ERROR',
              errorRedirectUri: _errorRedirect,
            );
      await openReauth(tester, oauth, query: '&prompt=none&max_age=5');

      expect(oauth.ticketed, isEmpty);
      expect(find.byKey(keys.login.submitButton), findsNothing);
      expect(launched, <Uri>[Uri.parse(_errorRedirect)]);
    });

    testWidgets(
      'prompt=none, serveur qui redit ISSUE : un échec, sans boucle',
      (WidgetTester tester) async {
        final _FakeOAuth oauth = _FakeOAuth(
          error: required(),
          description: _described.copyWith(decision: 'ISSUE'),
        );
        await openReauth(tester, oauth, query: '&prompt=none&max_age=5');

        expect(find.byKey(keys.oauth.loadFailed), findsOneWidget);
        expect(oauth.calls, hasLength(2));
        expect(oauth.ticketed, isEmpty);
      },
    );
  });
}
