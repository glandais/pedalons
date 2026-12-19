import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/provider_retry.dart';
import 'package:pedalons/features/home/presentation/widgets/my_teams_section.dart';
import 'package:pedalons/features/home/presentation/widgets/no_team_welcome.dart';
import 'package:pedalons/features/home/presentation/widgets/week_agenda_section.dart';
import 'package:pedalons/features/home/providers/next_ride_provider.dart';
import 'package:pedalons/features/home/providers/week_events_provider.dart';
import 'package:pedalons/features/teams/data/invitations_repository.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import '../teams/team_fixtures.dart';

/// Les blocs membre de l'accueil : « Cette semaine » et « Mes équipes ».
CalendarEventDto _event(
  String slug, {
  String start = '2099-07-29T17:30:00Z',
  String type = 'RIDE',
  String teamSlug = 'vc-craponne',
  String teamName = 'VC Craponne',
  bool registered = false,
  bool finished = false,
  String status = 'PUBLISHED',
  String? tripSlug,
  String? groupName,
}) => CalendarEventDto(
  groupName: groupName,
  timezone: 'Europe/Paris',
  id: 'e-$slug',
  title: 'Titre $slug',
  start: start,
  allDay: false,
  type: type,
  teamSlug: teamSlug,
  teamName: teamName,
  entitySlug: slug,
  registered: registered,
  status: status,
  finished: finished,
  tripSlug: tripSlug,
);

ConfigDto _config({required bool singleTeam}) => ConfigDto(
  webAuthnRpId: 'localhost',
  appName: 'Pédalons',
  singleTeam: singleTeam,
  enableGpxPlanner: false,
  mapStyles: const <MapStyleDto>[],
  tileServerBaseUrl: '',
  defaultCenter: const MapCenterDto(lat: 45.7, lon: 4.8, zoom: 9),
  gpsAutoSyncEnabled: false,
);

Future<void> _pump(
  WidgetTester tester,
  Widget child, {
  List<CalendarEventDto> events = const <CalendarEventDto>[],
  Object? eventsError,
  NextRide? next,
  List<TeamDetailDto> teams = const <TeamDetailDto>[],
  Object? teamsError,
  bool singleTeam = false,
  List<MyInvitationDto> invitations = const <MyInvitationDto>[],
  InvitationsRepository? invitationsRepository,
}) async {
  await tester.pumpWidget(
    ProviderScope(
      // La politique de l'app : une erreur qui n'est pas passagère s'affiche
      // tout de suite, sans squelette de nouvel essai.
      retry: providerRetry,
      overrides: [
        weekEventsProvider.overrideWith((Ref ref) async {
          if (eventsError != null) throw eventsError;
          return events;
        }),
        nextRideProvider.overrideWith((Ref ref) async => next),
        myTeamsProvider.overrideWith((Ref ref) async {
          if (teamsError != null) throw teamsError;
          return teams;
        }),
        appConfigProvider.overrideWith(
          (Ref ref) async => _config(singleTeam: singleTeam),
        ),
        myInvitationsProvider.overrideWith((Ref ref) async => invitations),
        if (invitationsRepository != null)
          invitationsRepositoryProvider.overrideWithValue(
            invitationsRepository,
          ),
      ],
      child: MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: Scaffold(body: SingleChildScrollView(child: child)),
      ),
    ),
  );
  for (int i = 0; i < 4; i++) {
    await tester.pump(const Duration(milliseconds: 10));
  }
}

const MyInvitationDto _invitation = MyInvitationDto(
  id: 'inv-1',
  team: kMemberTeam,
  inviterName: 'Léa',
  role: 'MEMBER',
  expiresAt: '2099-10-01T00:00:00Z',
);

/// An accept that fails with [error]; nothing else is called.
class _FailingInvitations implements InvitationsRepository {
  _FailingInvitations(this.error);

  final Object error;
  final List<String> attempted = <String>[];

  @override
  Future<void> accept(String invitationId) async {
    attempted.add(invitationId);
    throw error;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// The 409 of an accept when the team's plan caps its members and the cap was
/// reached since the invitation was sent (BILL-10).
DioException _memberLimitReached() => DioException(
  requestOptions: RequestOptions(path: '/'),
  type: DioExceptionType.badResponse,
  response: Response<Map<String, dynamic>>(
    requestOptions: RequestOptions(path: '/'),
    statusCode: 409,
    data: <String, dynamic>{
      'code': 'TEAM_MEMBER_LIMIT_REACHED',
      'message': 'Team member limit reached',
      'errorDetails': <String, dynamic>{
        'type': 'TEAM_MEMBER_LIMIT_REACHED',
        'limit': 25,
        'current': 25,
      },
    },
  ),
);

/// Le haut de [key] à l'écran : l'ordre des étapes se lit de haut en bas.
double _top(WidgetTester tester, Key key) =>
    tester.getTopLeft(find.byKey(key)).dy;

void main() {
  setUpAll(loadTestTranslations);

  // L'accueil de qui n'a aucune équipe (docs/LEDGER_*.md WEB-194) : un bloc,
  // trois étapes dans l'ordre, et les blocs vides qu'il remplace se taisent.
  group('Sans équipe', () {
    testWidgets('trouver une équipe, puis en créer une', (
      WidgetTester tester,
    ) async {
      await _pump(tester, const NoTeamWelcome());

      expect(find.byKey(keys.home.noTeamWelcome), findsOneWidget);
      expect(find.text('Bienvenue !'), findsOneWidget);
      expect(
        _top(tester, keys.home.noTeamFindButton),
        lessThan(_top(tester, keys.home.noTeamCreateButton)),
      );
    });

    testWidgets('les invitations d\'abord, avec « Rejoindre » sur place', (
      WidgetTester tester,
    ) async {
      await _pump(
        tester,
        const NoTeamWelcome(),
        invitations: const <MyInvitationDto>[_invitation],
      );

      final Key join = keys.home.noTeamJoinButton(kMemberTeam.slug);
      expect(find.byKey(join), findsOneWidget);
      expect(
        find.text('Léa vous invite à rejoindre ${kMemberTeam.name}.'),
        findsOneWidget,
      );
      expect(
        _top(tester, join),
        lessThan(_top(tester, keys.home.noTeamFindButton)),
      );
    });

    // docs/LEDGER_*.md MOB-196: the team filled up since the invitation was
    // sent — the cause with its cap, the invitation and « Rejoindre » kept.
    testWidgets('409 TEAM_MEMBER_LIMIT_REACHED : l\'équipe complète, '
        '« Rejoindre » reste', (WidgetTester tester) async {
      final _FailingInvitations repository = _FailingInvitations(
        _memberLimitReached(),
      );
      await _pump(
        tester,
        const NoTeamWelcome(),
        invitations: const <MyInvitationDto>[_invitation],
        invitationsRepository: repository,
      );

      final Key join = keys.home.noTeamJoinButton(kMemberTeam.slug);
      await tester.tap(find.byKey(join));
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }

      expect(repository.attempted, <String>['inv-1']);
      expect(
        find.text(
          "Équipe complète : 25 membres, la limite de l'offre Essentielle. "
          "Pour aller au-delà, une personne qui administre l'équipe peut "
          'nous contacter.',
        ),
        findsOneWidget,
      );
      expect(find.byKey(join), findsOneWidget);
      expect(find.byKey(keys.home.noTeamWelcome), findsOneWidget);
    });

    testWidgets('un site mono-équipe ne propose que de créer', (
      WidgetTester tester,
    ) async {
      await _pump(tester, const NoTeamWelcome(), singleTeam: true);

      expect(find.byKey(keys.home.noTeamFindButton), findsNothing);
      expect(find.byKey(keys.home.noTeamCreateButton), findsOneWidget);
    });

    testWidgets('une semaine vide ne montre rien', (WidgetTester tester) async {
      await _pump(tester, const WeekAgendaSection(hideWhenEmpty: true));

      expect(find.byType(WeekAgendaRow), findsNothing);
      expect(find.text('Cette semaine'), findsNothing);
    });

    testWidgets('une semaine avec une sortie la montre quand même', (
      WidgetTester tester,
    ) async {
      await _pump(
        tester,
        const WeekAgendaSection(hideWhenEmpty: true),
        events: <CalendarEventDto>[_event('publique', registered: true)],
      );

      expect(find.byKey(keys.home.weekEvent('publique')), findsOneWidget);
    });
  });

  group('weekAgendaEvents', () {
    test('écarte ce qui est terminé et trie par instant', () {
      final List<CalendarEventDto> result = weekAgendaEvents(<CalendarEventDto>[
        _event('tard', start: '2099-07-30T08:00:00Z'),
        _event('fini', start: '2099-07-28T08:00:00Z', finished: true),
        // Même instant que 07:30Z, exprimé dans un autre décalage : il doit
        // se classer en instant, pas en chaîne.
        _event('tot', start: '2099-07-29T09:30:00+02:00'),
      ]);
      expect(result.map((CalendarEventDto e) => e.entitySlug), <String>[
        'tot',
        'tard',
      ]);
    });

    // docs/LEDGER_*.md API-18
    test('un voyage n\'a sa ligne que si aucune de ses étapes n\'y est', () {
      final List<CalendarEventDto> result = weekAgendaEvents(<CalendarEventDto>[
        _event('morvan', type: 'TRIP', start: '2099-07-28T08:00:00Z'),
        _event(
          'etape-1',
          type: 'TRIP_STAGE',
          tripSlug: 'morvan',
          start: '2099-07-28T08:00:00Z',
        ),
        _event('sans-etape', type: 'TRIP', start: '2099-07-29T08:00:00Z'),
      ]);
      expect(result.map((CalendarEventDto e) => e.entitySlug), <String>[
        'etape-1',
        'sans-etape',
      ]);
    });
  });

  group('Cette semaine', () {
    testWidgets(
      'liste les événements, avec l\'équipe et le badge « J\'y vais »',
      (WidgetTester tester) async {
        await _pump(
          tester,
          const WeekAgendaSection(),
          events: <CalendarEventDto>[
            _event('mardi-soir', registered: true),
            _event(
              'etape-1',
              type: 'TRIP_STAGE',
              tripSlug: 'ardeche',
              teamName: 'Rouleurs du Pilat',
            ),
          ],
        );

        expect(find.text('Les 7 prochains jours'), findsOneWidget);
        expect(find.byKey(keys.home.weekEvent('mardi-soir')), findsOneWidget);
        expect(find.byKey(keys.home.weekEvent('etape-1')), findsOneWidget);
        expect(find.textContaining('VC Craponne'), findsOneWidget);
        expect(find.textContaining('Rouleurs du Pilat'), findsOneWidget);
        expect(find.text('J\'Y VAIS'), findsOneWidget);
      },
    );

    // Ledger `MOB-139`, D8 : l'heure est celle du groupe, la ligne le nomme.
    testWidgets('la ligne nomme le groupe rejoint après l\'équipe', (
      WidgetTester tester,
    ) async {
      await _pump(
        tester,
        const WeekAgendaSection(),
        events: <CalendarEventDto>[
          _event('mardi-soir', registered: true, groupName: 'Groupe A'),
          _event('jeudi', start: '2099-07-30T17:30:00Z'),
        ],
      );

      // La ligne est faite de morceaux (l'équipe cède, pas le groupe) :
      // on la relit bout à bout.
      String line(String slug) => tester
          .widgetList<Text>(
            find.descendant(
              of: find.byKey(keys.home.weekMeta(slug)),
              matching: find.byType(Text),
            ),
          )
          .map((Text t) => t.data ?? t.textSpan!.toPlainText())
          .join();
      expect(line('mardi-soir'), '18:30 · VC Craponne · Groupe A');
      expect(line('jeudi'), '18:30 · VC Craponne');
    });

    testWidgets('ne répète pas la sortie que « Ma prochaine sortie » montre', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      await _pump(
        tester,
        const WeekAgendaSection(),
        next: NextRide(ride: ride, group: null),
        events: <CalendarEventDto>[
          _event(ride.slug, teamSlug: ride.team.slug, registered: true),
          _event('autre'),
        ],
      );

      expect(find.byKey(keys.home.weekEvent(ride.slug)), findsNothing);
      expect(find.byKey(keys.home.weekEvent('autre')), findsOneWidget);
    });

    testWidgets('la prochaine sortie seule : « rien d\'autre », pas « rien »', (
      WidgetTester tester,
    ) async {
      final RideDto ride = fixtureRide();
      await _pump(
        tester,
        const WeekAgendaSection(),
        next: NextRide(ride: ride, group: null),
        events: <CalendarEventDto>[
          _event(ride.slug, teamSlug: ride.team.slug, registered: true),
        ],
      );

      expect(find.byKey(keys.home.weekEmpty), findsOneWidget);
      expect(
        find.text(
          "Rien d'autre de prévu dans vos équipes ces sept prochains jours.",
        ),
        findsOneWidget,
      );
    });

    testWidgets('au-delà de la limite, renvoie le reste au calendrier', (
      WidgetTester tester,
    ) async {
      await _pump(
        tester,
        const WeekAgendaSection(),
        events: <CalendarEventDto>[
          for (int i = 0; i < kWeekAgendaLimit + 2; i++) _event('s$i'),
        ],
      );

      expect(find.byKey(keys.home.weekEvent('s0')), findsOneWidget);
      expect(
        find.byKey(keys.home.weekEvent('s$kWeekAgendaLimit')),
        findsNothing,
      );
      expect(find.text('2 autres événements au calendrier'), findsOneWidget);
    });

    testWidgets('une semaine vide se réduit à une carte compacte', (
      WidgetTester tester,
    ) async {
      await _pump(tester, const WeekAgendaSection());

      expect(find.byKey(keys.home.weekEmpty), findsOneWidget);
      expect(
        find.text('Rien de prévu dans vos équipes ces sept prochains jours.'),
        findsOneWidget,
      );
    });

    testWidgets('un échec masque le bloc entier', (WidgetTester tester) async {
      await _pump(
        tester,
        const WeekAgendaSection(),
        eventsError: Exception('boom'),
      );

      expect(find.byKey(keys.home.weekSection), findsNothing);
      expect(find.text('Les 7 prochains jours'), findsNothing);
    });
  });

  group('Mes équipes', () {
    test('la ligne d\'activité omet les zéros', () {
      expect(
        teamActivityLine(
          fixtureTeam(
            upcomingRideCount: 2,
            upcomingTripCount: 0,
            recentPostCount: 1,
          ),
        ),
        '2\u00a0sorties à venir · 1\u00a0nouvelle publication',
      );
      expect(
        teamActivityLine(
          fixtureTeam(upcomingRideCount: 0, upcomingTripCount: 1),
        ),
        '1\u00a0voyage à venir',
      );
    });

    test('sans activité, la ligne retombe sur le nombre de membres', () {
      expect(
        teamActivityLine(fixtureTeam(upcomingRideCount: 0, memberCount: 12)),
        isNot(isEmpty),
      );
      expect(
        teamActivityLine(fixtureTeam(upcomingRideCount: 0, memberCount: 12)),
        contains('12'),
      );
      // Accordé : « 1 membre », jamais « 1 membres » (BRANDING §8.3).
      expect(
        teamActivityLine(fixtureTeam(upcomingRideCount: 0, memberCount: 1)),
        '1\u00a0membre',
      );
    });

    testWidgets('chaque équipe montre son rôle et son activité', (
      WidgetTester tester,
    ) async {
      await _pump(
        tester,
        const MyTeamsSection(),
        teams: <TeamDetailDto>[
          fixtureTeam(
            slug: 'vc-craponne',
            name: 'VC Craponne',
            role: 'ORGANIZER',
            upcomingRideCount: 2,
            recentPostCount: 1,
          ),
          fixtureTeam(
            slug: 'pilat',
            name: 'Rouleurs du Pilat',
            role: 'MEMBER',
            upcomingRideCount: 0,
            upcomingTripCount: 1,
          ),
        ],
      );

      expect(find.text('Mes équipes'), findsOneWidget);
      expect(find.byKey(keys.home.teamRow('vc-craponne')), findsOneWidget);
      expect(find.byKey(keys.home.teamRow('pilat')), findsOneWidget);
      expect(find.text('ORGANISATEUR'), findsOneWidget);
      expect(find.text('MEMBRE'), findsOneWidget);
      expect(
        find.text('2\u00a0sorties à venir · 1\u00a0nouvelle publication'),
        findsOneWidget,
      );
      expect(find.text('1\u00a0voyage à venir'), findsOneWidget);
      // « Trouver une équipe » en tête de section, comme « Calendrier ».
      expect(find.byKey(keys.home.findTeamButton), findsOneWidget);
    });

    testWidgets('sans équipe, propose d\'en trouver une', (
      WidgetTester tester,
    ) async {
      await _pump(tester, const MyTeamsSection());

      expect(
        find.text('Vous n\'êtes membre d\'aucune équipe.'),
        findsOneWidget,
      );
      expect(find.byKey(keys.home.findTeamButton), findsOneWidget);
    });

    testWidgets('un site mono-équipe ne propose pas d\'en parcourir', (
      WidgetTester tester,
    ) async {
      await _pump(tester, const MyTeamsSection(), singleTeam: true);

      expect(
        find.text('Vous n\'êtes membre d\'aucune équipe.'),
        findsOneWidget,
      );
      expect(find.byKey(keys.home.findTeamButton), findsNothing);
    });

    // Ledger `MOB-257`.
    testWidgets('une relecture en échec garde les équipes déjà lues', (
      WidgetTester tester,
    ) async {
      bool fail = false;
      await tester.pumpWidget(
        ProviderScope(
          retry: providerRetry,
          overrides: [
            myTeamsProvider.overrideWith((Ref ref) async {
              if (fail) throw StateError('réseau coupé');
              return <TeamDetailDto>[fixtureTeam(role: 'MEMBER')];
            }),
            appConfigProvider.overrideWith(
              (Ref ref) async => _config(singleTeam: false),
            ),
          ],
          child: MaterialApp(
            theme: PedalonsTheme.build(Brightness.light),
            home: const Scaffold(body: MyTeamsSection()),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 10));
      expect(find.byKey(keys.home.teamRow('n-peloton')), findsOneWidget);

      fail = true;
      final ProviderContainer container = ProviderScope.containerOf(
        tester.element(find.byType(MyTeamsSection)),
      );
      container.invalidate(myTeamsProvider);
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(container.read(myTeamsProvider).hasError, isTrue);
      expect(find.byKey(keys.home.teamRow('n-peloton')), findsOneWidget);
    });

    testWidgets('un échec masque le bloc entier', (WidgetTester tester) async {
      await _pump(
        tester,
        const MyTeamsSection(),
        teamsError: Exception('boom'),
      );

      expect(find.byKey(keys.home.teamsSection), findsNothing);
    });
  });
}
