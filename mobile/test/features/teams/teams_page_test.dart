import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/animations/animations.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/teams/presentation/pages/teams_page.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_discovery_card.dart';
import 'package:pedalons/features/teams/providers/my_teams_list_provider.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';
import 'team_fixtures.dart';

/// « Mes équipes » : ses pages, sa recherche, son appel — rendus par le
/// serveur, comme Découvrir.
class _StubTeamRepository implements TeamRepository {
  _StubTeamRepository(this.teams, {this.error});

  final List<TeamDetailDto> teams;
  final Object? error;
  final List<({String? search, int page, int size})> calls =
      <({String? search, int page, int size})>[];

  @override
  Future<PageResult<TeamDetailDto>> fetchMyTeams({
    String? search,
    int page = 0,
    int size = kDefaultPageSize,
  }) async {
    calls.add((search: search, page: page, size: size));
    if (error != null) throw error!;
    final List<TeamDetailDto> matching = search == null
        ? teams
        : teams.where((TeamDetailDto t) => t.name.contains(search)).toList();
    final int offset = page * size;
    return PageResult<TeamDetailDto>(
      items: matching.skip(offset).take(size).toList(),
      total: matching.length,
    );
  }

  @override
  Future<List<TeamDetailDto>> getMyTeams() async => teams.take(20).toList();

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// La première page n'arrive jamais : le squelette reste.
class _PendingTeamRepository extends _StubTeamRepository {
  _PendingTeamRepository() : super(const <TeamDetailDto>[]);

  @override
  Future<PageResult<TeamDetailDto>> fetchMyTeams({
    String? search,
    int page = 0,
    int size = kDefaultPageSize,
  }) => Completer<PageResult<TeamDetailDto>>().future;
}

/// Ledger `MOB-139` — la carte de l'onglet Équipes : D3 (« 1 membre », jamais
/// « 1 membres »), D4 (« Administrateur »), D9 (logo lu dans `team.logoUrl`)
/// et règle R12 (la carte de la découverte, seule carte d'équipe de l'app).
///
/// Audit des listes, DL5 et DL10 : la liste est paginée et cherchée côté
/// serveur, et son erreur porte le titre d'erreur des listes.
void main() {
  setUpAll(loadTestTranslations);

  Future<ProviderContainer> openWith(
    WidgetTester tester,
    _StubTeamRepository repository, {
    bool settle = true,
  }) async {
    final ProviderContainer container = ProviderContainer(
      overrides: [
        teamRepositoryProvider.overrideWithValue(repository),
        myInvitationsProvider.overrideWith(
          (Ref ref) async => const <MyInvitationDto>[],
        ),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const TeamsPage(),
        ),
      ),
    );
    if (settle) {
      await tester.pumpAndSettle();
    } else {
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
    }
    return container;
  }

  Future<void> open(WidgetTester tester, List<TeamDetailDto> teams) =>
      openWith(tester, _StubTeamRepository(teams));

  testWidgets('le squelette ne déborde pas d\'un petit écran (MOB-289)', (
    WidgetTester tester,
  ) async {
    // Ce qu'il reste de 320 x 640 avec le clavier ouvert, pendant une recherche.
    tester.view.physicalSize = const Size(320, 380);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await openWith(tester, _PendingTeamRepository(), settle: false);

    expect(find.byType(ShimmerTeamCard), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('le compte de membres s\'accorde, le rôle garde son nom', (
    WidgetTester tester,
  ) async {
    await open(tester, <TeamDetailDto>[
      fixtureTeam(slug: 'solo', name: 'Solo', memberCount: 1, role: 'ADMIN'),
      fixtureTeam(slug: 'club', name: 'Club', memberCount: 40),
    ]);

    expect(find.text('1\u00a0membre'), findsOneWidget);
    expect(find.text('40\u00a0membres'), findsOneWidget);
    expect(find.textContaining('1\u00a0membres'), findsNothing);
    final PdlBadge role = tester.widget<PdlBadge>(
      find.byKey(keys.teams.teamCardRole('solo')),
    );
    expect(role.label, 'Administrateur');
  });

  testWidgets('règle R12 : la carte de la découverte, avec le logo de '
      '`team.logoUrl`, l’extrait sur deux lignes et aucun bouton', (
    WidgetTester tester,
  ) async {
    await open(tester, <TeamDetailDto>[
      fixtureTeam(
        slug: 'club',
        name: 'Club',
        logoUrl: 'https://x/logo.png',
        role: 'MEMBER',
      ).copyWith(excerpt: 'Sorties route et gravel au départ de Huelgoat.'),
    ]);

    final Finder card = find.byKey(keys.teams.teamCard('club'));
    expect(tester.widget(card), isA<TeamDiscoveryCard>());
    expect(
      find.descendant(of: card, matching: find.byType(PdlCardMedia)),
      findsOneWidget,
    );
    final Text excerpt = tester.widget<Text>(
      find.text('Sorties route et gravel au départ de Huelgoat.'),
    );
    expect(excerpt.maxLines, 2);
    expect(
      tester
          .widget<PdlBadge>(find.byKey(keys.teams.teamCardRole('club')))
          .label,
      'Membre',
    );
    expect(
      find.descendant(of: card, matching: find.byType(PdlButton)),
      findsNothing,
    );
    final PdlAvatar avatar = tester.widget<PdlAvatar>(
      find.descendant(of: card, matching: find.byType(PdlAvatar)),
    );
    expect(avatar.imageUrl, 'https://x/logo.png');
  });

  testWidgets('DL5 — la liste est paginée : page et size partent, le pied '
      'dit combien il en reste', (WidgetTester tester) async {
    // Assez haut pour que les vingt cartes et le pied soient construits : la
    // dernières cartes appellent la page suivante.
    tester.view.physicalSize = const Size(1200, 12000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final _StubTeamRepository repository = _StubTeamRepository(
      fixtureTeams(25),
    );
    await openWith(tester, repository);

    expect(repository.calls.first, (search: null, page: 0, size: 20));
    expect(repository.calls.map((c) => c.page), <int>[0, 1]);
    expect(find.byKey(keys.teams.teamCard('equipe-24')), findsOneWidget);
    final PdlPagedListFooter footer = tester.widget<PdlPagedListFooter>(
      find.byType(PdlPagedListFooter),
    );
    expect(footer.progressLabel, '25 équipes sur 25');
    // Un seul pied (règle RL12).
    expect(find.text('25 équipes sur 25 · Vous avez tout vu'), findsOneWidget);
    // RL5 et RL8 : le compteur, et l'ordre à côté.
    expect(
      tester.widget<Text>(find.byKey(keys.teams.resultCount)).data,
      '25 équipes · triées par nom',
    );
  });

  // RL6 (KIT §10) : la recherche est toujours visible, épinglée sous la barre
  // de titre ; la loupe qui l'ouvrait disparaît.
  testWidgets('RL6 — la recherche est visible d\'emblée, sans loupe', (
    WidgetTester tester,
  ) async {
    final _StubTeamRepository repository = _StubTeamRepository(fixtureTeams(3));
    await openWith(tester, repository);

    expect(find.byKey(keys.teams.searchField), findsOneWidget);
    expect(find.text('Rechercher une équipe…'), findsOneWidget);
    expect(find.byTooltip('Rechercher une équipe'), findsNothing);
    // Au-dessus de la liste : elle ne défile pas avec les cartes.
    expect(
      tester.getTopLeft(find.byKey(keys.teams.searchField)).dy,
      lessThan(
        tester.getTopLeft(find.byKey(keys.teams.teamCard('equipe-1'))).dy,
      ),
    );
  });

  testWidgets('RL10 — une recherche sans résultat est un vide filtré nommé', (
    WidgetTester tester,
  ) async {
    final _StubTeamRepository repository = _StubTeamRepository(fixtureTeams(3));
    await openWith(tester, repository);
    await tester.enterText(find.byType(EditableText), 'zzz');
    // L'icône de l'état vide flotte sans fin : pas de `pumpAndSettle`.
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }

    expect(find.text('Aucune équipe pour ces filtres'), findsOneWidget);
    expect(find.text('Rien ne correspond à : « zzz ».'), findsOneWidget);
    await tester.tap(find.text('Effacer les filtres'));
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(find.byKey(keys.teams.teamCard('equipe-1')), findsOneWidget);
  });

  testWidgets('DL5 — la recherche part au serveur', (
    WidgetTester tester,
  ) async {
    final _StubTeamRepository repository = _StubTeamRepository(fixtureTeams(3));
    await openWith(tester, repository);

    await tester.enterText(find.byType(EditableText), 'Équipe 2');
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();

    expect(repository.calls.last.search, 'Équipe 2');
    expect(find.byKey(keys.teams.teamCard('equipe-2')), findsOneWidget);
    expect(find.byKey(keys.teams.teamCard('equipe-1')), findsNothing);
  });

  testWidgets('DL5 — rejoindre ou quitter une équipe recharge la liste', (
    WidgetTester tester,
  ) async {
    final _StubTeamRepository repository = _StubTeamRepository(fixtureTeams(2));
    final ProviderContainer container = await openWith(tester, repository);
    final int before = repository.calls.length;

    // Ce que font l'adhésion, le départ et l'acceptation d'une invitation.
    container.invalidate(myTeamsProvider);
    await tester.pumpAndSettle();

    expect(repository.calls.length, before + 1);
  });

  // Ledger `MOB-257` : « Mes équipes » se relit à chaque retour au premier
  // plan ; la personne garde les pages qu'elle a chargées.
  testWidgets('au-delà de vingt équipes, la liste se recharge sur place', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1200, 12000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final _StubTeamRepository repository = _StubTeamRepository(
      fixtureTeams(25),
    );
    final ProviderContainer container = await openWith(tester, repository);
    expect(container.read(myTeamsListProvider(null)).items, hasLength(25));

    final List<int> loaded = <int>[];
    container.listen(
      myTeamsListProvider(null),
      (_, PagedListState<TeamDetailDto> next) => loaded.add(next.items.length),
    );
    container.invalidate(myTeamsProvider);
    await tester.pumpAndSettle();

    expect(loaded, isNotEmpty);
    expect(loaded, everyElement(25));
  });

  testWidgets('DL10 — une panne porte le titre d\'erreur des listes', (
    WidgetTester tester,
  ) async {
    final RequestOptions request = RequestOptions(path: '/api/teams');
    await openWith(
      tester,
      _StubTeamRepository(
        const <TeamDetailDto>[],
        error: DioException(
          requestOptions: request,
          type: DioExceptionType.badResponse,
          response: Response<Object?>(requestOptions: request, statusCode: 500),
        ),
      ),
      settle: false,
    );

    expect(find.byKey(keys.teams.loadError), findsOneWidget);
    // La forme commune des erreurs de liste (règle RL11).
    expect(find.text('Chargement impossible'), findsOneWidget);
    expect(find.text('Équipe indisponible'), findsNothing);
  });

  group('« Créer une équipe » (MOB-165)', () {
    // L'état vide s'anime : des images comptées, pas `pumpAndSettle`.
    Future<void> settle(WidgetTester tester) async {
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    /// La page sous un routeur : le bouton pousse le formulaire de création.
    Future<void> openRouted(
      WidgetTester tester,
      List<TeamDetailDto> teams,
    ) async {
      setCurrentLocale('fr');
      final GoRouter router = GoRouter(
        routes: <RouteBase>[
          GoRoute(
            path: '/',
            builder: (BuildContext _, GoRouterState _) => const TeamsPage(),
          ),
          GoRoute(
            path: '/equipes/nouvelle',
            builder: (BuildContext _, GoRouterState _) =>
                const Text('formulaire de création'),
          ),
        ],
      );
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            teamRepositoryProvider.overrideWithValue(
              _StubTeamRepository(teams),
            ),
            myInvitationsProvider.overrideWith(
              (Ref ref) async => const <MyInvitationDto>[],
            ),
          ],
          child: MaterialApp.router(
            theme: PedalonsTheme.build(Brightness.light),
            routerConfig: router,
          ),
        ),
      );
      await settle(tester);
    }

    testWidgets('dans la barre, à côté de « Découvrir », même avec des '
        'équipes', (WidgetTester tester) async {
      await openRouted(tester, <TeamDetailDto>[
        fixtureTeam(slug: 'club', name: 'Club', role: 'MEMBER'),
      ]);

      expect(find.byKey(keys.teams.createButton), findsOneWidget);
      expect(find.byTooltip('Créer une équipe'), findsOneWidget);
      // L'état vide n'est pas là : son bouton non plus.
      expect(find.byKey(keys.teams.emptyCreateButton), findsNothing);

      await tester.tap(find.byKey(keys.teams.createButton));
      await settle(tester);
      expect(find.text('formulaire de création'), findsOneWidget);
    });

    testWidgets('dans l\'état vide de qui n\'a aucune équipe, avec '
        '« Découvrir »', (WidgetTester tester) async {
      await openRouted(tester, const <TeamDetailDto>[]);

      expect(find.text('Aucune équipe'), findsOneWidget);
      expect(find.byKey(keys.teams.emptyCreateButton), findsOneWidget);
      expect(find.text('Découvrir des équipes'), findsOneWidget);

      await tester.tap(find.byKey(keys.teams.emptyCreateButton));
      await settle(tester);
      expect(find.text('formulaire de création'), findsOneWidget);
    });

    testWidgets('une recherche sans résultat ne propose pas de créer', (
      WidgetTester tester,
    ) async {
      await openRouted(tester, <TeamDetailDto>[
        fixtureTeam(slug: 'club', name: 'Club', role: 'MEMBER'),
      ]);

      await tester.enterText(find.byKey(keys.teams.searchField), 'zzz');
      await settle(tester);

      expect(find.byKey(keys.teams.emptyCreateButton), findsNothing);
    });
  });
}
