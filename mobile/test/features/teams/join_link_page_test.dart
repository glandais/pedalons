import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/provider_retry.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/auth/providers/pending_sign_in_link.dart';
import 'package:pedalons/features/teams/data/invitations_repository.dart';
import 'package:pedalons/features/teams/presentation/pages/join_link_page.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';
import 'team_fixtures.dart';

/// La page du lien d'invitation d'une équipe (docs/LEDGER_*.md API-340).
class _FakeInvitations implements InvitationsRepository {
  _FakeInvitations({this.previewError, this.joinError, this.memberSlug});

  Object? previewError;
  final Object? joinError;
  final String? memberSlug;
  int previews = 0;
  final List<String> joined = <String>[];

  @override
  Future<InviteLinkPreviewDto> previewLink(String token) async {
    previews++;
    final Object? error = previewError;
    if (error != null) throw error;
    return InviteLinkPreviewDto(teamName: 'N-Peloton', teamSlug: memberSlug);
  }

  @override
  Future<MemberDto> joinByLink(String token) async {
    final Object? error = joinError;
    if (error != null) throw error;
    joined.add(token);
    return const MemberDto(
      team: kMemberTeam,
      id: 'm1',
      user: PublicUserDto(id: 'u-me', displayName: 'Léa'),
      role: 'MEMBER',
      joinedAt: '2026-12-24T10:00:00Z',
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _NoAuth implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _NoStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubAuth extends AuthNotifier {
  _StubAuth(Ref ref, AuthState initial) : super(_NoAuth(), _NoStorage(), ref) {
    state = initial;
  }

  void signIn() => state = _signedIn;
}

const AuthState _signedOut = AuthState(isInitialized: true);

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

DioException _apiError(
  int status,
  String code, {
  Map<String, Object?>? details,
}) => DioException(
  requestOptions: RequestOptions(path: '/'),
  type: DioExceptionType.badResponse,
  response: Response<Map<String, Object?>>(
    requestOptions: RequestOptions(path: '/'),
    statusCode: status,
    data: <String, Object?>{'code': code, 'errorDetails': ?details},
  ),
);

Future<void> settle(WidgetTester tester) async {
  for (int i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

void main() {
  setUpAll(loadTestTranslations);

  final k = keys.joinLink;
  late PendingSignInLink pending;
  late _StubAuth authNotifier;
  int teamReads = 0;

  Future<void> open(
    WidgetTester tester,
    _FakeInvitations invitations, {
    AuthState auth = _signedIn,
    String? token = 't0k3n',
  }) async {
    pending = PendingSignInLink();
    teamReads = 0;
    final GoRouter router = GoRouter(
      initialLocation: token == null
          ? Paths.teamJoin()
          : '${Paths.teamJoin()}?token=$token',
      routes: <RouteBase>[
        GoRoute(path: '/', builder: (_, _) => const Text('accueil')),
        GoRoute(
          path: Paths.teamJoin(),
          builder: (_, GoRouterState s) =>
              JoinLinkPage(token: s.uri.queryParameters['token']),
        ),
        GoRoute(
          path: Paths.login(),
          builder: (_, _) => const Text('connexion'),
        ),
        GoRoute(path: Paths.teams(), builder: (_, _) => const Text('équipes')),
        GoRoute(
          path: Paths.team(kMemberTeam.slug),
          builder: (_, _) => const Text('page de l’équipe'),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        retry: providerRetry,
        overrides: [
          invitationsRepositoryProvider.overrideWithValue(invitations),
          authProvider.overrideWith(
            (ref) => authNotifier = _StubAuth(ref, auth),
          ),
          pendingSignInLinkProvider.overrideWithValue(pending),
          routerProvider.overrideWithValue(router),
          myTeamsProvider.overrideWith((ref) async => const <TeamDetailDto>[]),
          teamDetailProvider.overrideWith((ref, slug) async {
            teamReads++;
            return fixtureTeam(slug: slug);
          }),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await settle(tester);
  }

  testWidgets('hors session : l’équipe, la connexion qui ramène ici, puis '
      'l’aperçu relu', (WidgetTester tester) async {
    final _FakeInvitations invitations = _FakeInvitations();
    await open(tester, invitations, auth: _signedOut);

    expect(find.text('Rejoindre N-Peloton'), findsOneWidget);
    expect(find.byKey(k.joinButton), findsNothing);

    await tester.tap(find.byKey(k.signInButton));
    await settle(tester);
    expect(find.text('connexion'), findsOneWidget);
    expect(pending.location, '${Paths.teamJoin()}?token=t0k3n');
    expect(invitations.joined, isEmpty);
  });

  testWidgets('la connexion sur la page relit l’aperçu', (
    WidgetTester tester,
  ) async {
    final _FakeInvitations invitations = _FakeInvitations();
    await open(tester, invitations, auth: _signedOut);
    expect(invitations.previews, 1);

    authNotifier.signIn();
    await settle(tester);

    expect(invitations.previews, 2);
    expect(find.byKey(k.joinButton), findsOneWidget);
  });

  testWidgets('connecté : rien sans le bouton, qui rejoint et mène à '
      'l’équipe', (WidgetTester tester) async {
    final _FakeInvitations invitations = _FakeInvitations();
    await open(tester, invitations);
    expect(invitations.joined, isEmpty);

    await tester.tap(find.byKey(k.joinButton));
    await settle(tester);

    expect(invitations.joined, <String>['t0k3n']);
    expect(find.text('page de l’équipe'), findsOneWidget);
  });

  testWidgets('rejoindre fait relire la fiche d’une équipe déjà ouverte', (
    WidgetTester tester,
  ) async {
    await open(tester, _FakeInvitations());
    final ProviderContainer container = ProviderScope.containerOf(
      tester.element(find.byType(JoinLinkPage)),
      listen: false,
    );
    await container.read(teamDetailProvider(kMemberTeam.slug).future);
    expect(teamReads, 1);

    await tester.tap(find.byKey(k.joinButton));
    await settle(tester);
    await container.read(teamDetailProvider(kMemberTeam.slug).future);

    expect(teamReads, 2);
  });

  testWidgets('déjà membre : la page de l’équipe, pas de « Rejoindre »', (
    WidgetTester tester,
  ) async {
    await open(tester, _FakeInvitations(memberSlug: kMemberTeam.slug));

    expect(find.byKey(k.alreadyMember), findsOneWidget);
    expect(find.byKey(k.joinButton), findsNothing);
  });

  testWidgets('lien refusé : indisponible, sans rien de l’équipe', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeInvitations(previewError: _apiError(400, 'TEAM_INVITE_INVALID')),
    );

    expect(find.byKey(k.unavailable), findsOneWidget);
    expect(find.textContaining('N-Peloton'), findsNothing);
  });

  testWidgets('sans jeton : indisponible, aucune requête', (
    WidgetTester tester,
  ) async {
    final _FakeInvitations invitations = _FakeInvitations();
    await open(tester, invitations, token: null);

    expect(find.byKey(k.unavailable), findsOneWidget);
    expect(invitations.previews, 0);
  });

  testWidgets('révoqué entre l’aperçu et le bouton : indisponible', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _FakeInvitations(joinError: _apiError(400, 'TEAM_INVITE_INVALID')),
    );
    await tester.tap(find.byKey(k.joinButton));
    await settle(tester);

    expect(find.byKey(k.unavailable), findsOneWidget);
  });

  testWidgets('équipe complète : la limite', (WidgetTester tester) async {
    await open(
      tester,
      _FakeInvitations(
        joinError: _apiError(
          409,
          'TEAM_MEMBER_LIMIT_REACHED',
          details: <String, Object?>{'limit': 25, 'current': 25},
        ),
      ),
    );
    await tester.tap(find.byKey(k.joinButton));
    await settle(tester);

    expect(find.byKey(k.teamFull), findsOneWidget);
    expect(find.textContaining('a atteint 25 membres'), findsOneWidget);
  });

  testWidgets('panne : « Réessayer », jamais « indisponible »', (
    WidgetTester tester,
  ) async {
    final _FakeInvitations invitations = _FakeInvitations(
      previewError: _apiError(403, 'WHATEVER'),
    );
    await open(tester, invitations);

    expect(find.byKey(k.loadError), findsOneWidget);
    expect(find.byKey(k.unavailable), findsNothing);

    invitations.previewError = null;
    await tester.tap(find.byKey(k.retryButton));
    await settle(tester);
    expect(find.byKey(k.joinButton), findsOneWidget);
  });
}
