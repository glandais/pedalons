import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/config/paths.generated.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/feed/presentation/widgets/publication_feed_view.dart';
import 'package:pedalons/features/feed/providers/publication_feed_provider.dart';
import 'package:pedalons/features/posts/data/post_repository.dart';
import 'package:pedalons/features/posts/presentation/widgets/post_manage_menu.dart';
import 'package:pedalons/features/tags/providers/team_tags_provider.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/teams/domain/member_filters.dart';
import 'package:pedalons/features/teams/presentation/pages/team_dashboard_page.dart';
import 'package:pedalons/features/teams/presentation/pages/team_home_page.dart';
import 'package:pedalons/features/teams/presentation/pages/team_members_page.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections_bar.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import '../posts/post_fixtures.dart';
import 'team_fixtures.dart';

/// Ledger `MOB-258` — une section que l'équipe n'offre pas montre le tableau
/// de bord, d'où que vienne l'adresse.
class _Teams implements TeamRepository {
  _Teams(this.team);

  TeamDetailDto team;
  int memberReads = 0;

  @override
  Future<TeamDetailDto> getTeam(String slug) async => team;

  @override
  Future<List<TeamDetailDto>> getMyTeams() async =>
      team.role == null ? <TeamDetailDto>[] : <TeamDetailDto>[team];

  @override
  Future<TeamDashboardDto> getDashboard(String slug) =>
      Completer<TeamDashboardDto>().future;

  @override
  Future<PageResult<MemberDto>> fetchMembers({
    required MemberFilters filters,
    int page = 0,
    int size = kDefaultPageSize,
  }) async {
    memberReads++;
    return const PageResult<MemberDto>(items: <MemberDto>[], total: 0);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Posts implements PostRepository {
  final List<String> deleted = <String>[];

  @override
  Future<void> deletePost(String teamSlug, String postSlug) async =>
      deleted.add(postSlug);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _EmptyFeed extends PublicationFeedNotifier {
  _EmptyFeed(PublicationFeedKey key) : super(PublicationsClient(Dio()), key);

  @override
  Future<PageResult<PublicationDto>> fetchPage(int page) async =>
      const PageResult<PublicationDto>(items: <PublicationDto>[], total: 0);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  late GoRouter router;
  late _Posts posts;
  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    posts = _Posts();
  });

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 16; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  /// Ouvre [location] : une adresse de l'équipe, rendue comme `router.dart`.
  Future<ProviderContainer> open(
    WidgetTester tester,
    _Teams teams,
    String location,
  ) async {
    tester.view.physicalSize = const Size(1200, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const String slug = 'n-peloton';

    GoRoute page(String path, TeamSectionTarget Function(GoRouterState) to) =>
        GoRoute(
          path: path,
          builder: (BuildContext _, GoRouterState state) {
            final TeamSectionTarget target = to(state);
            return TeamHomePage(
              teamSlug: slug,
              section: target.kind,
              agendaType: target.type,
              agendaScope: target.scope,
              agendaView: target.view,
            );
          },
        );
    TeamSectionTarget Function(GoRouterState) bare(TeamSectionKind kind) =>
        (_) => (
          kind: kind,
          type: null,
          scope: AgendaScope.all,
          view: AgendaView.cards,
        );

    router = GoRouter(
      initialLocation: location,
      routes: <RouteBase>[
        page(
          Paths.team(slug),
          (GoRouterState s) => resolveTeamRootSection(s.uri.queryParameters),
        ),
        page(
          Paths.teamAgenda(slug),
          (GoRouterState s) => agendaTarget(s.uri.queryParameters),
        ),
        page(
          Paths.teamCalendar(slug),
          (GoRouterState s) =>
              agendaTarget(s.uri.queryParameters, view: AgendaView.calendar),
        ),
        page(Paths.teamPosts(slug), bare(TeamSectionKind.posts)),
        page(Paths.routes(slug), bare(TeamSectionKind.routes)),
        page(Paths.teamAds(slug), bare(TeamSectionKind.ads)),
        page(Paths.teamMembers(slug), bare(TeamSectionKind.members)),
        // Une publication ouverte sans page dessous.
        GoRoute(
          path: '/publication',
          builder: (_, _) => Consumer(
            builder: (BuildContext context, WidgetRef ref, _) => Scaffold(
              body: TextButton(
                onPressed: () => showPostManageMenu(
                  context,
                  ref,
                  fixturePost(),
                  canReport: false,
                ),
                child: const Text('gérer'),
              ),
            ),
          ),
        ),
        GoRoute(
          path: '/editeur',
          builder: (_, _) => const Scaffold(body: TextField()),
        ),
      ],
    );
    addTearDown(router.dispose);
    final ProviderContainer container = ProviderContainer(
      retry: (int _, Object _) => null,
      overrides: [
        sharedPreferencesProvider.overrideWithValue(prefs),
        unitSystemProvider.overrideWithValue(UnitSystem.metric),
        teamRepositoryProvider.overrideWithValue(teams),
        postRepositoryProvider.overrideWithValue(posts),
        teamTagsProvider.overrideWith(
          (ref, key) async => const <TagWithUsageDto>[],
        ),
        publicationFeedProvider.overrideWith((ref, key) => _EmptyFeed(key)),
        publicationFeedCountProvider.overrideWith((ref, key) async => 0),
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
    return container;
  }

  Future<void> close(WidgetTester tester) async {
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 1));
  }

  /// Le tableau de bord, sa puce en avant.
  void expectDashboard(WidgetTester tester) {
    expect(find.byType(TeamDashboardPage), findsOneWidget);
    expect(
      tester.widget<TeamSectionChips>(find.byType(TeamSectionChips)).current,
      TeamSectionKind.dashboard,
    );
  }

  final TeamDetailDto member = fixtureTeam(role: 'MEMBER');

  for (final (String name, String Function() location, TeamDetailDto team)
      in <(String, String Function(), TeamDetailDto)>[
        (
          'Agenda sans sorties ni voyages',
          () => Paths.teamAgenda('n-peloton'),
          member.copyWith(enableRides: false, enableTrips: false),
        ),
        (
          'calendrier sans parcours',
          () => Paths.teamCalendar('n-peloton'),
          member.copyWith(enableRoutes: false),
        ),
        (
          'Publications coupées',
          () => Paths.teamPosts('n-peloton'),
          member.copyWith(enablePosts: false),
        ),
        (
          'Publications coupées, par l\'ancienne adresse',
          () => '${Paths.team('n-peloton')}?tab=publications&type=post',
          member.copyWith(enablePosts: false),
        ),
        (
          'Parcours coupés',
          () => Paths.routes('n-peloton'),
          member.copyWith(enableRoutes: false),
        ),
        (
          'Annonces coupées',
          () => Paths.teamAds('n-peloton'),
          member.copyWith(enableAds: false),
        ),
        (
          'Annonces, pour un visiteur',
          () => Paths.teamAds('n-peloton'),
          fixtureTeam(),
        ),
      ]) {
    testWidgets('$name : le tableau de bord', (WidgetTester tester) async {
      await open(tester, _Teams(team), location());
      expectDashboard(tester);
      await close(tester);
    });
  }

  testWidgets('Membres refusés : le tableau de bord, sans demander la liste '
      'que le serveur refuserait', (WidgetTester tester) async {
    final _Teams teams = _Teams(member);
    await open(tester, teams, Paths.teamMembers('n-peloton'));
    expectDashboard(tester);
    expect(find.byType(TeamMembersPage), findsNothing);
    expect(teams.memberReads, 0);
    await close(tester);
  });

  testWidgets('le module là, la section demandée', (WidgetTester tester) async {
    await open(
      tester,
      _Teams(member),
      '${Paths.team('n-peloton')}?tab=publications&type=post',
    );
    expect(find.byType(TeamDashboardPage), findsNothing);
    expect(find.byType(PublicationFeedView), findsOneWidget);
    expect(
      tester.widget<TeamSectionChips>(find.byType(TeamSectionChips)).current,
      TeamSectionKind.posts,
    );
    await close(tester);
  });

  testWidgets('publication supprimée sans page dessous, publications '
      'coupées : le tableau de bord', (WidgetTester tester) async {
    await open(
      tester,
      _Teams(member.copyWith(enablePosts: false)),
      '/publication',
    );
    await tester.tap(find.text('gérer'));
    await settle(tester);
    await tester.tap(find.byKey(keys.postManage.delete));
    await settle(tester);
    await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
    await settle(tester);

    expect(posts.deleted, hasLength(1));
    expectDashboard(tester);
    await close(tester);
  });

  testWidgets('module coupé pendant qu\'un éditeur est ouvert par-dessus : il '
      'reste, saisie comprise', (WidgetTester tester) async {
    final _Teams teams = _Teams(member);
    final ProviderContainer container = await open(
      tester,
      teams,
      Paths.teamPosts('n-peloton'),
    );
    unawaited(router.push('/editeur'));
    await settle(tester);
    await tester.enterText(find.byType(TextField), 'ma saisie');

    teams.team = member.copyWith(enablePosts: false);
    container.invalidate(teamDetailProvider('n-peloton'));
    await settle(tester);
    expect(find.text('ma saisie'), findsOneWidget);

    router.pop();
    await settle(tester);
    expectDashboard(tester);
    await close(tester);
  });
}
