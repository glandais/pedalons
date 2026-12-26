import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/notifications/presentation/notification_display.dart';
import 'package:pedalons/features/teams/data/team_join_requests_repository.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/teams/presentation/pages/team_home_page.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_discovery_card.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'team_fixtures.dart';

/// Demander à rejoindre une équipe (ledger `API-341`) : les états de l'en-tête,
/// la feuille, le retrait, et les trois notifications.
class _Teams implements TeamRepository {
  _Teams(this.team);

  TeamDetailDto team;
  int reads = 0;

  @override
  Future<TeamDetailDto> getTeam(String slug) async {
    reads++;
    return team;
  }

  @override
  Future<List<TeamDetailDto>> getMyTeams() async => const <TeamDetailDto>[];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Requests implements TeamJoinRequestsRepository {
  _Requests(this.teams);

  final _Teams teams;
  Object? requestError;
  Object? withdrawError;

  /// La demande venait d'être acceptée : le retrait réussit, sans rien retirer.
  bool acceptedMeanwhile = false;
  final List<String?> messages = <String?>[];
  int withdrawals = 0;

  @override
  Future<JoinRequestDto> request(String teamSlug, {String? message}) async {
    final Object? error = requestError;
    if (error != null) throw error;
    messages.add(message);
    teams.team = _closed(joinRequest: _pending);
    return _pending;
  }

  @override
  Future<void> withdraw(String teamSlug) async {
    final Object? error = withdrawError;
    if (error != null) throw error;
    withdrawals++;
    teams.team = _closed(role: acceptedMeanwhile ? 'MEMBER' : null);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const JoinRequestDto _pending = JoinRequestDto(
  status: 'PENDING',
  createdAt: '2026-11-15T10:00:00Z',
);

const JoinRequestDto _declined = JoinRequestDto(
  status: 'DECLINED',
  createdAt: '2026-11-15T10:00:00Z',
  retryAt: '2026-12-15T10:00:00Z',
);

TeamDetailDto _closed({JoinRequestDto? joinRequest, String? role}) =>
    fixtureTeam(joinable: false, joinRequest: joinRequest, role: role);

DioException _apiError(int status, String code) => DioException(
  requestOptions: RequestOptions(path: '/'),
  type: DioExceptionType.badResponse,
  response: Response<Map<String, Object?>>(
    requestOptions: RequestOptions(path: '/'),
    statusCode: status,
    data: <String, Object?>{'code': code},
  ),
);

NotificationDto _notification(List<NotificationChange> changes) =>
    NotificationDto(
      id: 'n1',
      type: 'TEAM_INVITATION',
      subjectType: 'TEAM',
      subjectSlug: 'n-peloton',
      subjectName: 'N-Peloton',
      teamSlug: 'n-peloton',
      teamName: 'N-Peloton',
      actorName: 'Léa',
      changes: changes,
      createdAt: '2026-11-15T10:00:00Z',
      read: false,
      expired: false,
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> open(
    WidgetTester tester,
    _Teams teams,
    _Requests requests, {
    Size size = const Size(1200, 2400),
    Brightness brightness = Brightness.light,
    double textScale = 1,
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          teamRepositoryProvider.overrideWithValue(teams),
          teamJoinRequestsRepositoryProvider.overrideWithValue(requests),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(brightness),
          builder: (BuildContext context, Widget? child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
          home: const TeamHomePage(
            teamSlug: 'n-peloton',
            section: TeamSectionKind.about,
          ),
        ),
      ),
    );
    await settle(tester);
  }

  testWidgets('envoyer : le message part, l\'équipe relue dit « Demande '
      'envoyée »', (WidgetTester tester) async {
    final _Teams teams = _Teams(_closed());
    final _Requests requests = _Requests(teams);
    await open(tester, teams, requests);

    await tester.tap(find.byKey(keys.team.requestJoinButton));
    await settle(tester);
    expect(find.textContaining('verra votre nom'), findsOneWidget);
    await tester.enterText(
      find.byKey(keys.joinRequestSheet.message),
      'Bonjour',
    );
    await tester.pump();
    await tester.tap(find.byKey(keys.joinRequestSheet.send));
    await settle(tester);

    expect(requests.messages, <String?>['Bonjour']);
    expect(find.byKey(keys.team.requestPending), findsOneWidget);
    expect(find.text('Demande envoyée.'), findsOneWidget);
  });

  testWidgets('un échec garde la feuille et le texte ; 281 caractères '
      'n\'envoient rien', (WidgetTester tester) async {
    final _Teams teams = _Teams(_closed());
    final _Requests requests = _Requests(teams)
      ..requestError = _apiError(429, 'TEAM_JOIN_REQUEST_RATE_LIMITED');
    await open(tester, teams, requests);
    await tester.tap(find.byKey(keys.team.requestJoinButton));
    await settle(tester);

    final Finder field = find.byKey(keys.joinRequestSheet.message);
    await tester.enterText(field, 'a' * 281);
    await tester.pump();
    expect(find.text('281 / 280'), findsOneWidget);
    expect(
      tester.widget<PdlButton>(find.byKey(keys.joinRequestSheet.send)).enabled,
      isFalse,
    );

    await tester.enterText(field, 'Mon texte');
    await tester.pump();
    await tester.tap(find.byKey(keys.joinRequestSheet.send));
    await settle(tester);

    expect(find.byKey(keys.joinRequestSheet.error), findsOneWidget);
    expect(find.textContaining('Réessayez demain'), findsOneWidget);
    expect(find.text('Mon texte'), findsOneWidget);
    expect(requests.messages, isEmpty);
  });

  testWidgets('retirer relit l\'équipe', (WidgetTester tester) async {
    final _Teams teams = _Teams(_closed(joinRequest: _pending));
    final _Requests requests = _Requests(teams);
    await open(tester, teams, requests);

    await tester.tap(find.byKey(keys.team.requestPending));
    await settle(tester);
    await tester.tap(find.byKey(keys.team.requestWithdraw));
    await settle(tester);

    expect(requests.withdrawals, 1);
    expect(find.byKey(keys.team.requestJoinButton), findsOneWidget);
    expect(find.text('Demande retirée.'), findsOneWidget);
  });

  testWidgets('retirer une demande tout juste acceptée : pas de « Demande '
      'retirée »', (WidgetTester tester) async {
    final _Teams teams = _Teams(_closed(joinRequest: _pending));
    final _Requests requests = _Requests(teams)..acceptedMeanwhile = true;
    await open(tester, teams, requests);

    await tester.tap(find.byKey(keys.team.requestPending));
    await settle(tester);
    await tester.tap(find.byKey(keys.team.requestWithdraw));
    await settle(tester);

    expect(requests.withdrawals, 1);
    expect(find.byKey(keys.team.requestPending), findsNothing);
    expect(find.text('Demande retirée.'), findsNothing);
  });

  for (final String code in <String>[
    'ALREADY_MEMBER',
    'TEAM_JOIN_REQUEST_NOT_NEEDED',
    'TEAM_JOIN_REQUEST_TOO_SOON',
  ]) {
    testWidgets('$code : la feuille se ferme, le message se dit', (
      WidgetTester tester,
    ) async {
      final _Teams teams = _Teams(_closed());
      final _Requests requests = _Requests(teams)
        ..requestError = _apiError(409, code);
      await open(tester, teams, requests);
      await tester.tap(find.byKey(keys.team.requestJoinButton));
      await settle(tester);
      final int reads = teams.reads;
      await tester.tap(find.byKey(keys.joinRequestSheet.send));
      await settle(tester);

      expect(find.byKey(keys.joinRequestSheet.send), findsNothing);
      expect(find.byType(SnackBar), findsOneWidget);
      expect(find.text('Demande envoyée.'), findsNothing);
      expect(teams.reads, greaterThan(reads));
    });
  }

  testWidgets('un retrait en échec se dit en bandeau', (
    WidgetTester tester,
  ) async {
    final _Teams teams = _Teams(_closed(joinRequest: _pending));
    final _Requests requests = _Requests(teams)
      ..withdrawError = _apiError(403, 'FORBIDDEN');
    await open(tester, teams, requests);

    await tester.tap(find.byKey(keys.team.requestPending));
    await settle(tester);
    await tester.tap(find.byKey(keys.team.requestWithdraw));
    await settle(tester);

    expect(find.byType(PdlBanner), findsOneWidget);
    expect(find.byKey(keys.team.requestPending), findsOneWidget);
  });

  testWidgets('après un refus : bouton désactivé et date', (
    WidgetTester tester,
  ) async {
    final _Teams teams = _Teams(_closed(joinRequest: _declined));
    await open(tester, teams, _Requests(teams));

    expect(
      tester.widget<PdlButton>(find.byKey(keys.team.requestJoinButton)).enabled,
      isFalse,
    );
    expect(find.byKey(keys.team.requestDeclinedNotice), findsOneWidget);
    expect(find.textContaining('15 décembre 2026'), findsOneWidget);
  });

  testWidgets('membre : rien de la demande', (WidgetTester tester) async {
    final _Teams teams = _Teams(_closed(role: 'MEMBER'));
    await open(tester, teams, _Requests(teams));

    expect(find.byKey(keys.team.leaveButton), findsOneWidget);
    expect(find.byKey(keys.team.requestJoinButton), findsNothing);
  });

  testWidgets(
    'petit écran, sombre, texte agrandi : l\'en-tête ne déborde pas',
    (WidgetTester tester) async {
      final _Teams teams = _Teams(_closed());
      await open(
        tester,
        teams,
        _Requests(teams),
        size: const Size(320, 800),
        brightness: Brightness.dark,
        textScale: 1.6,
      );

      expect(find.byKey(keys.team.requestJoinButton), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('découverte : « Demander à rejoindre » ouvre l\'équipe', (
    WidgetTester tester,
  ) async {
    final TeamDetailDto team = _closed();
    final GoRouter router = GoRouter(
      initialLocation: '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (_, _) => Scaffold(body: TeamDiscoveryCard(team: team)),
        ),
        GoRoute(
          path: Paths.team(team.slug),
          builder: (_, _) => const Text('page de l\'équipe'),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      MaterialApp.router(
        theme: PedalonsTheme.build(Brightness.light),
        routerConfig: router,
      ),
    );
    await settle(tester);

    await tester.tap(find.widgetWithText(PdlButton, 'Demander à rejoindre'));
    await settle(tester);

    expect(find.text('page de l\'équipe'), findsOneWidget);
  });

  group('notifications', () {
    test('titre, icône et chemin des trois changements', () {
      final NotificationDto asked = _notification(<NotificationChange>[
        NotificationChange.joinRequested,
      ]);
      expect(asked.title(), 'Léa demande à rejoindre N-Peloton');
      expect(asked.icon(), PdlIcons.personAdd);
      expect(asked.path(), Paths.teamAdminMembers('n-peloton'));

      final NotificationDto accepted = _notification(<NotificationChange>[
        NotificationChange.joinAccepted,
      ]);
      expect(
        accepted.title(),
        'Votre demande est acceptée : bienvenue dans N-Peloton',
      );
      expect(accepted.icon(), PdlIcons.invitation);
      expect(accepted.path(), Paths.team('n-peloton'));

      final NotificationDto declined = _notification(<NotificationChange>[
        NotificationChange.joinDeclined,
      ]);
      expect(
        declined.title(),
        'Votre demande pour rejoindre N-Peloton n\'a pas été acceptée',
      );
      expect(declined.icon(), PdlIcons.notifications);
      expect(declined.path(), Paths.team('n-peloton'));
    });

    test('un changement inconnu retombe sur l\'invitation', () {
      final NotificationDto other = _notification(<NotificationChange>[
        NotificationChange.$unknown,
      ]);
      expect(other.title(), 'Léa vous invite à rejoindre N-Peloton');
      expect(other.path(), Paths.teams());
    });
  });
}
