import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/widgets/refresh_failure.dart';
import 'package:pedalons/features/ads/data/ad_repository.dart';
import 'package:pedalons/features/calendar/providers/calendar_month_provider.dart';
import 'package:pedalons/features/feed/providers/publication_feed_provider.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/tags/providers/team_tags_provider.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/teams/domain/member_filters.dart';
import 'package:pedalons/features/teams/presentation/pages/team_home_page.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_sections_bar.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'team_fixtures.dart';

/// Ledger `MOB-257` — l'équipe se relit au « tirer pour rafraîchir » de chaque
/// section, et une relecture en échec ne casse pas l'écran.
class _Teams implements TeamRepository {
  _Teams(this.team);

  TeamDetailDto team;

  /// Si posé, `getTeam` lève cette erreur.
  Object? failWith;
  int teamReads = 0;
  int myTeamsReads = 0;
  int dashboardReads = 0;

  @override
  Future<TeamDetailDto> getTeam(String slug) async {
    teamReads++;
    final Object? error = failWith;
    if (error != null) throw error;
    return team;
  }

  @override
  Future<List<TeamDetailDto>> getMyTeams() async {
    myTeamsReads++;
    return <TeamDetailDto>[team];
  }

  @override
  Future<TeamDashboardDto> getDashboard(String slug) {
    dashboardReads++;
    return Completer<TeamDashboardDto>().future;
  }

  @override
  Future<PageResult<MemberDto>> fetchMembers({
    required MemberFilters filters,
    int page = 0,
    int size = kDefaultPageSize,
  }) async => const PageResult<MemberDto>(items: <MemberDto>[], total: 0);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Sans réponse : la section montre son erreur, et se tire quand même.
class _NoRoutes implements RouteRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _NoAds implements AdRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _EmptyFeed extends PublicationFeedNotifier {
  _EmptyFeed(PublicationFeedKey key) : super(PublicationsClient(Dio()), key);

  @override
  Future<PageResult<PublicationDto>> fetchPage(int page) async =>
      const PageResult<PublicationDto>(items: <PublicationDto>[], total: 0);
}

DioException _status(int status) => DioException(
  requestOptions: RequestOptions(path: '/api/teams/n-peloton'),
  type: DioExceptionType.badResponse,
  response: Response<Map<String, Object?>>(
    requestOptions: RequestOptions(path: '/api/teams/n-peloton'),
    statusCode: status,
    data: <String, Object?>{'code': 'NOT_FOUND'},
  ),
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
    for (int i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<ProviderContainer> open(
    WidgetTester tester,
    _Teams teams,
    TeamSectionKind section, {
    AgendaView view = AgendaView.cards,
    PublicationType? type,
    Future<CalendarMonth> Function()? month,
  }) async {
    tester.view.physicalSize = const Size(1200, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          unitSystemProvider.overrideWithValue(UnitSystem.metric),
          teamRepositoryProvider.overrideWithValue(teams),
          routeRepositoryProvider.overrideWithValue(_NoRoutes()),
          adRepositoryProvider.overrideWithValue(_NoAds()),
          teamTagsProvider.overrideWith(
            (ref, key) async => const <TagWithUsageDto>[],
          ),
          publicationFeedProvider.overrideWith((ref, key) => _EmptyFeed(key)),
          publicationFeedCountProvider.overrideWith((ref, key) async => 0),
          calendarMonthProvider.overrideWith(
            (ref, key) async =>
                month == null ? CalendarMonth.empty : await month(),
          ),
          calendarNextMonthWithEventsProvider.overrideWith(
            (ref, key) async => null,
          ),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: TeamHomePage(
            teamSlug: 'n-peloton',
            section: section,
            agendaView: view,
            agendaType: type,
          ),
        ),
      ),
    );
    await settle(tester);
    return ProviderScope.containerOf(tester.element(find.byType(TeamHomePage)));
  }

  Future<void> close(WidgetTester tester) async {
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 1));
  }

  /// Les sections offertes, dans la rangée de puces à l'écran.
  List<TeamSectionKind> sections(WidgetTester tester) => <TeamSectionKind>[
    for (final TeamSection s
        in tester
            .widget<TeamSectionChips>(find.byType(TeamSectionChips))
            .sections)
      s.kind,
  ];

  group('tirer pour rafraîchir relit la fiche et « Mes équipes »', () {
    for (final (String name, TeamSectionKind section, AgendaView view)
        in <(String, TeamSectionKind, AgendaView)>[
          ('le tableau de bord', TeamSectionKind.dashboard, AgendaView.cards),
          ('l\'Agenda en liste', TeamSectionKind.agenda, AgendaView.cards),
          (
            'l\'Agenda en calendrier',
            TeamSectionKind.agenda,
            AgendaView.calendar,
          ),
          ('les Publications', TeamSectionKind.posts, AgendaView.cards),
          ('les Parcours', TeamSectionKind.routes, AgendaView.cards),
          ('les Annonces', TeamSectionKind.ads, AgendaView.cards),
          ('les Membres', TeamSectionKind.members, AgendaView.cards),
          ('À propos', TeamSectionKind.about, AgendaView.cards),
        ]) {
      testWidgets(name, (WidgetTester tester) async {
        final _Teams teams = _Teams(fixtureTeam(role: 'ADMIN'));
        await open(tester, teams, section, view: view);
        expect(teams.teamReads, 1);
        expect(teams.myTeamsReads, 1);
        expect(sections(tester), contains(TeamSectionKind.ads));

        // Un module qui n'est pas celui de la section ouverte.
        final TeamSectionKind cut = section == TeamSectionKind.posts
            ? TeamSectionKind.ads
            : TeamSectionKind.posts;
        teams.team = cut == TeamSectionKind.ads
            ? teams.team.copyWith(enableAds: false)
            : teams.team.copyWith(enablePosts: false);
        unawaited(
          tester.widget<PdlRefresh>(find.byType(PdlRefresh)).onRefresh(),
        );
        await settle(tester);

        expect(teams.teamReads, 2);
        expect(teams.myTeamsReads, 2);
        expect(sections(tester), isNot(contains(cut)));
        await close(tester);
      });
    }
  });

  group('une relecture de la fiche en échec', () {
    for (final Object error in <Object>[
      StateError('réseau coupé'),
      _status(500),
    ]) {
      testWidgets('garde la page : ${error.runtimeType}', (
        WidgetTester tester,
      ) async {
        final _Teams teams = _Teams(fixtureTeam(role: 'MEMBER'));
        final ProviderContainer container = await open(
          tester,
          teams,
          TeamSectionKind.about,
        );

        teams.failWith = error;
        container.invalidate(teamDetailProvider('n-peloton'));
        await settle(tester);
        expect(teams.teamReads, 2);
        expect(find.byKey(keys.team.loadError), findsNothing);
        expect(sections(tester), contains(TeamSectionKind.posts));

        // La suivante aboutit : la page suit.
        teams
          ..failWith = null
          ..team = teams.team.copyWith(enablePosts: false);
        container.invalidate(teamDetailProvider('n-peloton'));
        await settle(tester);
        expect(sections(tester), isNot(contains(TeamSectionKind.posts)));
      });
    }

    for (final int status in <int>[403, 404]) {
      testWidgets('un refus ($status) est une réponse : il s\'affiche', (
        WidgetTester tester,
      ) async {
        final _Teams teams = _Teams(fixtureTeam(role: 'MEMBER'));
        final ProviderContainer container = await open(
          tester,
          teams,
          TeamSectionKind.about,
        );

        teams.failWith = _status(status);
        container.invalidate(teamDetailProvider('n-peloton'));
        await settle(tester);
        expect(find.byKey(keys.team.loadError), findsOneWidget);

        teams.failWith = null;
        await tester.tap(find.byKey(keys.team.loadErrorRetryButton));
        await settle(tester);
        expect(find.byKey(keys.team.loadError), findsNothing);
        expect(sections(tester), contains(TeamSectionKind.posts));
      });
    }
  });

  group('rafraîchissement raté (MOB-298)', () {
    void pull(WidgetTester tester) {
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (MethodCall call) async => null,
      );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          null,
        ),
      );
      unawaited(tester.widget<PdlRefresh>(find.byType(PdlRefresh)).onRefresh());
    }

    // Une section par forme d'en-tête : en slivers, et fixe.
    for (final (String name, TeamSectionKind section)
        in <(String, TeamSectionKind)>[
          ('À propos', TeamSectionKind.about),
          ('Membres', TeamSectionKind.members),
        ]) {
      group(name, () {
        testWidgets('geste en échec : la page reste, le bandeau paraît', (
          WidgetTester tester,
        ) async {
          final _Teams teams = _Teams(fixtureTeam(role: 'ADMIN'));
          await open(tester, teams, section);
          teams.failWith = _status(500);

          pull(tester);
          await settle(tester);

          expect(teams.teamReads, 2);
          expect(find.byKey(keys.team.loadError), findsNothing);
          expect(sections(tester), contains(TeamSectionKind.posts));
          expect(find.byKey(keys.refreshFailure.banner), findsOneWidget);
          // Sous l'en-tête, au-dessus des puces de section.
          expect(
            tester.getBottomLeft(find.byKey(keys.refreshFailure.banner)).dy,
            lessThanOrEqualTo(
              tester.getTopLeft(find.byType(TeamSectionChips)).dy,
            ),
          );
          await close(tester);
        });

        for (final int status in <int>[403, 404]) {
          testWidgets('geste refusé ($status) : l\'écran d\'erreur, sans '
              'bandeau', (WidgetTester tester) async {
            final _Teams teams = _Teams(fixtureTeam(role: 'ADMIN'));
            await open(tester, teams, section);
            teams.failWith = _status(status);

            pull(tester);
            await settle(tester);

            expect(find.byKey(keys.team.loadError), findsOneWidget);
            expect(find.byKey(keys.refreshFailure.banner), findsNothing);
            await close(tester);
          });
        }

        testWidgets('relecture de fond en échec : aucun bandeau', (
          WidgetTester tester,
        ) async {
          final _Teams teams = _Teams(fixtureTeam(role: 'ADMIN'));
          final ProviderContainer container = await open(
            tester,
            teams,
            section,
          );
          teams.failWith = _status(500);

          container.invalidate(teamDetailProvider('n-peloton'));
          await settle(tester);

          expect(teams.teamReads, 2);
          expect(sections(tester), contains(TeamSectionKind.posts));
          expect(find.byKey(keys.refreshFailure.banner), findsNothing);
          await close(tester);
        });

        testWidgets('« Réessayer » qui aboutit : le bandeau part', (
          WidgetTester tester,
        ) async {
          final _Teams teams = _Teams(fixtureTeam(role: 'ADMIN'));
          await open(tester, teams, section);
          teams.failWith = _status(500);
          pull(tester);
          await settle(tester);

          teams.failWith = null;
          await tester.tap(find.byKey(keys.refreshFailure.retryButton));
          await settle(tester);

          expect(teams.teamReads, 3);
          expect(teams.myTeamsReads, 3);
          expect(find.byKey(keys.refreshFailure.banner), findsNothing);
          await close(tester);
        });
      });
    }

    // Le mois, sa barre et sa poignée ont des hauteurs fixes : le bandeau ne
    // doit pas les faire déborder.
    testWidgets('Agenda en calendrier, sur un téléphone : rien ne déborde, '
        '« Réessayer » aboutit', (WidgetTester tester) async {
      final _Teams teams = _Teams(fixtureTeam(role: 'ADMIN'));
      final ProviderContainer container = await open(
        tester,
        teams,
        TeamSectionKind.agenda,
        view: AgendaView.calendar,
      );
      tester.view.physicalSize = const Size(390, 700);
      await settle(tester);
      teams.failWith = _status(500);

      unawaited(
        container
            .read(
              refreshFailureProvider(teamDetailProvider('n-peloton')).notifier,
            )
            .reread(),
      );
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.byKey(keys.refreshFailure.banner), findsOneWidget);

      teams.failWith = null;
      await tester.tap(find.byKey(keys.refreshFailure.retryButton));
      await settle(tester);
      expect(find.byKey(keys.refreshFailure.banner), findsNothing);
      await close(tester);
    });

    // Le mois et la fiche échouent ensemble hors ligne : un seul bandeau, le
    // mois reste, et « Réessayer » relit les deux.
    testWidgets('Agenda en calendrier : le mois lu reste, « Réessayer » le '
        'relit', (WidgetTester tester) async {
      final _Teams teams = _Teams(fixtureTeam(role: 'ADMIN'));
      Object? monthError;
      int monthReads = 0;
      await open(
        tester,
        teams,
        TeamSectionKind.agenda,
        view: AgendaView.calendar,
        month: () async {
          monthReads++;
          if (monthError case final Object error) throw error;
          return CalendarMonth.empty;
        },
      );
      teams.failWith = _status(500);
      monthError = _status(500);
      pull(tester);
      await settle(tester);
      expect(monthReads, 2);
      expect(find.byType(PdlMonthGrid), findsOneWidget);
      expect(find.byKey(keys.refreshFailure.banner), findsOneWidget);

      // L'équipe revient seule : l'échec du mois se dit à son tour.
      teams.failWith = null;
      await tester.tap(find.byKey(keys.refreshFailure.retryButton));
      await settle(tester);
      expect(monthReads, 3);
      expect(find.byType(PdlMonthGrid), findsOneWidget);
      expect(find.byKey(keys.refreshFailure.banner), findsOneWidget);

      monthError = null;
      await tester.tap(find.byKey(keys.refreshFailure.retryButton));
      await settle(tester);
      expect(monthReads, 4);
      expect(find.byKey(keys.refreshFailure.banner), findsNothing);
      await close(tester);
    });

    testWidgets('« Réessayer » relit aussi le tableau de bord', (
      WidgetTester tester,
    ) async {
      final _Teams teams = _Teams(fixtureTeam(role: 'ADMIN'));
      await open(tester, teams, TeamSectionKind.dashboard);
      teams.failWith = _status(500);
      pull(tester);
      await settle(tester);
      final int before = teams.dashboardReads;

      teams.failWith = null;
      await tester.tap(find.byKey(keys.refreshFailure.retryButton));
      await settle(tester);

      expect(teams.dashboardReads, before + 1);
      expect(find.byKey(keys.refreshFailure.banner), findsNothing);
      await close(tester);
    });
  });

  testWidgets('Agenda ouvert sur « Voyages », voyages coupés ailleurs : '
      '« Tout », sans puce « Voyages »', (WidgetTester tester) async {
    final _Teams teams = _Teams(fixtureTeam(role: 'MEMBER'));
    final ProviderContainer container = await open(
      tester,
      teams,
      TeamSectionKind.agenda,
      type: PublicationType.trip,
    );
    PdlChip typeChip(PublicationType? type) =>
        tester.widget<PdlChip>(find.byKey(keys.feed.typeChip(type)));
    expect(typeChip(PublicationType.trip).selected, isTrue);

    teams.team = teams.team.copyWith(enableTrips: false);
    container.invalidate(teamDetailProvider('n-peloton'));
    await settle(tester);

    expect(find.byKey(keys.feed.typeChip(PublicationType.trip)), findsNothing);
    expect(typeChip(null).selected, isTrue);
    // Plus aucun filtre : le vide simple, pas le vide filtré.
    expect(find.byKey(keys.feed.emptyState), findsOneWidget);
    await close(tester);
  });
}
