import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/features/rides/data/ride_template_repository.dart';
import 'package:pedalons/features/rides/presentation/pages/ride_template_list_page.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'ride_template_fixtures.dart';

/// La liste des modèles de sortie (ledger `MOB-78`) : le refus pour qui
/// n'organise pas, les cartes et leur résumé, le menu et la suppression.
class _StubTemplates implements RideTemplateRepository {
  _StubTemplates(this.templates);

  final List<RideTemplateDto> templates;
  final List<String> deleted = <String>[];
  int listCalls = 0;

  @override
  Future<PageResult<RideTemplateDto>> list(
    String teamSlug, {
    String? search,
    required int page,
    required int size,
  }) async {
    listCalls++;
    // Une recherche ne trouve rien : le vide filtré.
    if (search != null) {
      return const PageResult<RideTemplateDto>(
        items: <RideTemplateDto>[],
        total: 0,
      );
    }
    return PageResult<RideTemplateDto>(
      items: List<RideTemplateDto>.of(templates),
      total: templates.length,
    );
  }

  @override
  Future<void> delete(String teamSlug, String templateSlug) async {
    deleted.add(templateSlug);
    templates.removeWhere((RideTemplateDto t) => t.slug == templateSlug);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubTeams implements TeamRepository {
  _StubTeams(this.role);

  final String? role;

  @override
  Future<TeamDetailDto> getTeam(String slug) async =>
      fixtureTemplateTeamDetail(role: role);

  @override
  Future<List<TeamDetailDto>> getMyTeams() async => role == null
      ? <TeamDetailDto>[]
      : <TeamDetailDto>[fixtureTemplateTeamDetail(role: role)];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
  });

  final String editPattern = PathVariants.rideTemplateEdit(
    ':teamSlug',
    ':templateSlug',
  )['fr']!;
  final String newPattern = PathVariants.rideTemplateNew(':teamSlug')['fr']!;

  Future<void> open(
    WidgetTester tester, {
    required _StubTemplates templates,
    String? role = 'ORGANIZER',
  }) async {
    tester.view.physicalSize = const Size(1200, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    final GoRouter router = GoRouter(
      initialLocation: '/liste',
      routes: <RouteBase>[
        GoRoute(
          path: '/liste',
          builder: (BuildContext _, GoRouterState _) =>
              const RideTemplateListPage(teamSlug: 'n-peloton'),
        ),
        GoRoute(
          path: editPattern,
          builder: (BuildContext _, GoRouterState state) =>
              Text('édition ${state.pathParameters['templateSlug']}'),
        ),
        GoRoute(
          path: newPattern,
          builder: (BuildContext _, GoRouterState _) => const Text('création'),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          rideTemplateRepositoryProvider.overrideWithValue(templates),
          teamRepositoryProvider.overrideWithValue(_StubTeams(role)),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    for (int i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  List<RideTemplateDto> two() => <RideTemplateDto>[
    fixtureTemplate(),
    fixtureTemplate(
      id: 'tpl-2',
      slug: 'semaine',
      name: 'Sortie de semaine',
      status: 'DRAFT',
      nextNumber: null,
      groups: <RideTemplateGroupDto>[fixtureTemplateGroup()],
    ),
  ];

  testWidgets('un organisateur lit une carte par modèle, avec son résumé', (
    WidgetTester tester,
  ) async {
    await open(tester, templates: _StubTemplates(two()));

    // RL13 : « Créer » dans la barre, à droite de la recherche — plus de
    // « + » dans la barre de titre ; le lecteur d'écran lit le nom complet.
    expect(find.byKey(keys.rideTemplates.newButton), findsOneWidget);
    expect(
      find.descendant(
        of: find.byType(PdlAppBar),
        matching: find.byIcon(PdlIcons.add),
      ),
      findsNothing,
    );
    expect(
      tester.getCenter(find.byKey(keys.rideTemplates.newButton)).dy,
      closeTo(
        tester.getCenter(find.byKey(keys.rideTemplates.searchField)).dy,
        4,
      ),
    );
    expect(find.text('Créer'), findsOneWidget);
    expect(find.bySemanticsLabel('Créer un modèle'), findsOneWidget);
    expect(find.byKey(keys.rideTemplates.card('dimanche')), findsOneWidget);
    expect(find.byKey(keys.rideTemplates.card('semaine')), findsOneWidget);
    expect(find.text('Sortie du dimanche'), findsOneWidget);
    expect(find.text('3\u00a0groupes · prochaine sortie #42'), findsOneWidget);
    expect(find.text('1\u00a0groupe · sans numéro'), findsOneWidget);
    expect(
      tester.widget<Text>(find.byKey(keys.rideTemplates.count)).data,
      '2 modèles',
    );
    // Le statut des sorties créées, seulement par exception (règles R1 et
    // R12) : « Brouillon », jamais « Publié ».
    expect(find.text('PUBLIÉ'), findsNothing);
    expect(find.text('BROUILLON'), findsOneWidget);
    expect(
      find.byKey(keys.rideTemplates.statusBadge('dimanche')),
      findsNothing,
    );
    expect(
      find.byKey(keys.rideTemplates.statusBadge('semaine')),
      findsOneWidget,
    );
  });

  testWidgets('règle R12 : les groupes et leur vitesse, la description en '
      'texte sur deux lignes', (WidgetTester tester) async {
    await open(
      tester,
      templates: _StubTemplates(<RideTemplateDto>[
        fixtureTemplate(
          markdown:
              'Le rendez-vous **du dimanche**, [plan](https://x.invalid).',
          groups: <RideTemplateGroupDto>[
            fixtureTemplateGroup(id: 'a', name: 'A', averageSpeed: 28),
            fixtureTemplateGroup(id: 'c', name: 'C', sortOrder: 2),
            fixtureTemplateGroup(
              id: 'b',
              name: 'B',
              sortOrder: 1,
              averageSpeed: 25,
            ),
          ],
        ),
        fixtureTemplate(id: 'tpl-2', slug: 'nue', name: 'Sans description'),
      ]),
    );

    expect(
      tester
          .widget<Text>(find.byKey(keys.rideTemplates.groupsLine('dimanche')))
          .data,
      'A ${AppFormatters.formatSpeed(28)} · B ${AppFormatters.formatSpeed(25)}'
      ' · C',
    );
    final Text description = tester.widget<Text>(
      find.byKey(keys.rideTemplates.description('dimanche')),
    );
    expect(description.data, 'Le rendez-vous du dimanche, plan.');
    expect(description.maxLines, 2);
    expect(find.byKey(keys.rideTemplates.description('nue')), findsNothing);
  });

  testWidgets('sans modèle, l\'état vide propose d\'en créer un', (
    WidgetTester tester,
  ) async {
    await open(tester, templates: _StubTemplates(<RideTemplateDto>[]));

    expect(find.byKey(keys.rideTemplates.empty), findsOneWidget);
    expect(find.text('Aucun modèle'), findsWidgets);
    expect(find.byKey(keys.rideTemplates.emptyNewButton), findsOneWidget);
    expect(find.text('Créer un modèle'), findsOneWidget);

    await tester.tap(find.byKey(keys.rideTemplates.emptyNewButton));
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
    expect(find.text('création'), findsOneWidget);
  });

  testWidgets('une recherche sans résultat offre d\'effacer la recherche', (
    WidgetTester tester,
  ) async {
    await open(tester, templates: _StubTemplates(two()));

    await tester.enterText(
      find.descendant(
        of: find.byKey(keys.rideTemplates.searchField),
        matching: find.byType(EditableText),
      ),
      'zzz',
    );
    await tester.pump(const Duration(milliseconds: 400));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }

    expect(find.byKey(keys.rideTemplates.noResults), findsOneWidget);
    expect(find.byKey(keys.rideTemplates.clearSearchButton), findsOneWidget);

    await tester.tap(find.byKey(keys.rideTemplates.clearSearchButton));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(find.byKey(keys.rideTemplates.noResults), findsNothing);
    expect(find.byKey(keys.rideTemplates.card('dimanche')), findsOneWidget);
  });

  testWidgets('un simple membre lit un refus, sans rien charger', (
    WidgetTester tester,
  ) async {
    final _StubTemplates templates = _StubTemplates(two());
    await open(tester, templates: templates, role: 'MEMBER');

    expect(find.byKey(keys.rideTemplates.forbidden), findsOneWidget);
    expect(find.byKey(keys.rideTemplates.newButton), findsNothing);
    expect(find.byKey(keys.rideTemplates.card('dimanche')), findsNothing);
    // Le serveur refuserait la lecture : on ne la demande même pas.
    expect(templates.listCalls, 0);
  });

  testWidgets('le ⋯ ouvre un menu à trois gestes', (WidgetTester tester) async {
    await open(tester, templates: _StubTemplates(two()));

    await tester.tap(find.byKey(keys.rideTemplates.moreButton('dimanche')));
    await tester.pumpAndSettle();

    expect(find.byKey(keys.rideTemplates.menuCreateRide), findsOneWidget);
    expect(find.byKey(keys.rideTemplates.menuEdit), findsOneWidget);
    expect(find.byKey(keys.rideTemplates.menuDelete), findsOneWidget);
    expect(find.text('Créer une sortie depuis ce modèle'), findsOneWidget);
    expect(find.text('Modifier le modèle'), findsOneWidget);
    expect(find.text('Supprimer le modèle'), findsOneWidget);
  });

  testWidgets('supprimer demande confirmation, puis recharge la liste', (
    WidgetTester tester,
  ) async {
    final _StubTemplates templates = _StubTemplates(two());
    await open(tester, templates: templates);

    await tester.tap(find.byKey(keys.rideTemplates.moreButton('dimanche')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.rideTemplates.menuDelete));
    await tester.pumpAndSettle();

    // Rien n'est parti avant la confirmation.
    expect(templates.deleted, isEmpty);
    expect(
      find.textContaining(
        'Les sorties déjà créées depuis ce modèle ne changent pas.',
      ),
      findsOneWidget,
    );

    final int before = templates.listCalls;
    await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
    await tester.pumpAndSettle();

    expect(templates.deleted, <String>['dimanche']);
    expect(templates.listCalls, greaterThan(before));
    expect(find.byKey(keys.rideTemplates.card('dimanche')), findsNothing);
    expect(find.byKey(keys.rideTemplates.card('semaine')), findsOneWidget);
  });

  testWidgets('toucher une carte ouvre la modification', (
    WidgetTester tester,
  ) async {
    await open(tester, templates: _StubTemplates(two()));

    await tester.tap(find.byKey(keys.rideTemplates.card('semaine')));
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }

    expect(find.text('édition semaine'), findsOneWidget);
  });
}
