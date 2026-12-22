import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;
import 'package:pedalons/core/utils/unsaved_forms.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/rich_markdown_editor_field.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/posts/data/post_repository.dart';
import 'package:pedalons/features/posts/presentation/pages/post_editor_page.dart';
import 'package:pedalons/features/posts/providers/post_providers.dart';
import 'package:pedalons/features/tags/providers/team_tags_provider.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/link_over_form.dart';
import '../../support/localization.dart';
import '../routes/route_fixtures.dart';
import 'post_fixtures.dart';

/// L'éditeur de publication (ledger `MOB-164`) : le refus pour qui n'organise
/// pas, et surtout **ce qui part** — la requête que le serveur recevra.
class _StubPosts implements PostRepository {
  _StubPosts({PostDto? post}) : post = post ?? fixturePost();

  final PostDto post;
  int reads = 0;

  /// Si posé, la prochaine lecture de la publication attend ce completer.
  Completer<PostDto>? nextRead;

  /// Si posé, `createPost` / `updatePost` lèvent cette erreur.
  Object? failWith;

  final List<({String team, PostRequest request})> created = [];
  final List<({String slug, PostRequest request})> updated = [];

  @override
  Future<PostDto> getPost(String teamSlug, String postSlug) async {
    reads++;
    final Completer<PostDto>? pending = nextRead;
    if (pending != null) {
      nextRead = null;
      return pending.future;
    }
    return post;
  }

  @override
  Future<PostDto> createPost(String teamSlug, PostRequest request) async {
    final Object? error = failWith;
    if (error != null) throw error;
    created.add((team: teamSlug, request: request));
    return fixturePost(slug: 'nouvelle-publication', name: request.name);
  }

  @override
  Future<PostDto> updatePost(
    String teamSlug,
    String postSlug,
    PostRequest request,
  ) async {
    final Object? error = failWith;
    if (error != null) throw error;
    updated.add((slug: postSlug, request: request));
    return fixturePost(slug: postSlug, name: request.name);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubTeams implements TeamRepository {
  _StubTeams(this.team);

  final TeamDetailDto team;

  /// Les lectures de la fiche après la première échouent.
  static bool failRereads = false;
  int _reads = 0;

  @override
  Future<TeamDetailDto> getTeam(String slug) async {
    if (failRereads && _reads++ > 0) throw StateError('réseau coupé');
    return team;
  }

  @override
  Future<List<TeamDetailDto>> getMyTeams() async =>
      team.role == null ? <TeamDetailDto>[] : <TeamDetailDto>[team];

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

  late GoRouter router;

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> open(
    WidgetTester tester, {
    required _StubPosts posts,
    String? role = 'ORGANIZER',
    bool enablePosts = true,
    bool postsAsTeamByDefault = true,
    String? postSlug,
  }) async {
    // Un écran haut : le formulaire est long, et seul ce qui est construit
    // se trouve.
    tester.view.physicalSize = const Size(1200, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    router = GoRouter(
      initialLocation: '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (BuildContext _, GoRouterState _) => const Text('accueil'),
        ),
        GoRoute(
          path: '/editor',
          builder: (BuildContext _, GoRouterState _) =>
              PostEditorPage(teamSlug: 'n-peloton', postSlug: postSlug),
        ),
        GoRoute(
          path: '/equipes/:teamSlug/articles/:postSlug',
          builder: (BuildContext _, GoRouterState state) =>
              Text('publication ${state.pathParameters['postSlug']}'),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          postRepositoryProvider.overrideWithValue(posts),
          teamRepositoryProvider.overrideWithValue(
            _StubTeams(
              fixtureRouteTeam(role: role).copyWith(
                enablePosts: enablePosts,
                postsAsTeamByDefault: postsAsTeamByDefault,
              ),
            ),
          ),
          teamTagsProvider.overrideWith(
            (Ref ref, ({String teamSlug, TagTarget type}) key) async =>
                <TagWithUsageDto>[],
          ),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    router.push('/editor');
    await settle(tester);
  }

  // Ledger `MOB-257` : la fiche se relit toute seule au retour au premier plan.
  testWidgets('une relecture de l\'équipe en échec garde la saisie', (
    WidgetTester tester,
  ) async {
    _StubTeams.failRereads = true;
    addTearDown(() => _StubTeams.failRereads = false);
    await open(tester, posts: _StubPosts());
    await tester.enterText(
      find.byKey(keys.postEditor.nameField),
      'Retour du dimanche',
    );

    final ProviderContainer container = ProviderScope.containerOf(
      tester.element(find.byType(PostEditorPage)),
    );
    container.invalidate(teamDetailProvider('n-peloton'));
    await settle(tester);

    expect(container.read(teamDetailProvider('n-peloton')).hasError, isTrue);
    expect(find.byKey(keys.postEditor.loadError), findsNothing);
    expect(find.text('Retour du dimanche'), findsOneWidget);
  });

  testWidgets('un simple membre lit un refus, pas un formulaire', (
    WidgetTester tester,
  ) async {
    await open(tester, posts: _StubPosts(), role: 'MEMBER');

    expect(find.byKey(keys.postEditor.forbidden), findsOneWidget);
    expect(find.text('Réservé au rôle Organisateur'), findsOneWidget);
    expect(find.byKey(keys.postEditor.saveButton), findsNothing);
  });

  testWidgets('le refus précède la lecture de la publication', (
    WidgetTester tester,
  ) async {
    final _StubPosts posts = _StubPosts();
    await open(
      tester,
      posts: posts,
      role: 'MEMBER',
      postSlug: 'retour-de-sortie',
    );

    expect(find.byKey(keys.postEditor.forbidden), findsOneWidget);
    expect(posts.reads, 0);
  });

  testWidgets('module publications coupé : le même écran, un autre message', (
    WidgetTester tester,
  ) async {
    await open(tester, posts: _StubPosts(), enablePosts: false);

    expect(find.byKey(keys.postEditor.forbidden), findsOneWidget);
    expect(
      find.text('Les publications sont désactivées pour cette équipe.'),
      findsOneWidget,
    );
  });

  testWidgets('sans canEdit sur la publication : refus', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      posts: _StubPosts(post: fixturePost(permissions: kNoPermissions)),
      postSlug: 'retour-de-sortie',
    );

    expect(find.byKey(keys.postEditor.forbidden), findsOneWidget);
    expect(find.byKey(keys.postEditor.saveButton), findsNothing);
  });

  group('création', () {
    testWidgets('brouillon par défaut : le titre et le texte partent, signés '
        'comme l\'équipe le veut', (WidgetTester tester) async {
      final _StubPosts posts = _StubPosts();
      await open(tester, posts: posts);

      expect(find.text('Créer une publication'), findsOneWidget);
      expect(find.byKey(keys.postEditor.slugRow), findsNothing);
      // Brouillon : la publication programmée, pas la date.
      expect(find.byKey(keys.postEditor.publishAtRow), findsOneWidget);
      expect(find.byKey(keys.postEditor.dateRow), findsNothing);

      await tester.enterText(
        find.byKey(keys.postEditor.nameField),
        'Retour du dimanche',
      );
      // L'éditeur riche (une WebView, absente des tests de widget) écrit son
      // markdown dans le contrôleur du champ : on y écrit à sa place.
      expect(find.byKey(keys.postEditor.markdownField), findsOneWidget);
      tester
              .widget<RichMarkdownEditorField>(
                find.byType(RichMarkdownEditorField),
              )
              .controller
              .text =
          'Quel vent !';
      await tester.pump();
      // L'aperçu rend le texte.
      expect(find.text('Quel vent !'), findsOneWidget);
      await tester.tap(find.byKey(keys.postEditor.saveButton));
      await settle(tester);

      final ({String team, PostRequest request}) sent = posts.created.single;
      expect(sent.team, 'n-peloton');
      expect(sent.request.name, 'Retour du dimanche');
      expect(sent.request.media.markdown, 'Quel vent !');
      expect(sent.request.status, 'DRAFT');
      expect(sent.request.visibility, 'PUBLIC');
      expect(sent.request.signedAsTeam, isTrue);
      expect(sent.request.publishAt, isNull);
      expect(sent.request.tagIds, isEmpty);
      // La création laisse place à l'écran de la publication.
      expect(find.text('publication nouvelle-publication'), findsOneWidget);
    });

    testWidgets('« Publié » montre la date, et l\'interrupteur change la '
        'signature', (WidgetTester tester) async {
      final _StubPosts posts = _StubPosts();
      await open(tester, posts: posts, postsAsTeamByDefault: false);

      await tester.enterText(find.byKey(keys.postEditor.nameField), 'Titre');
      await tester.tap(find.byKey(keys.postEditor.statusOption('PUBLISHED')));
      await tester.pump();
      expect(find.byKey(keys.postEditor.dateRow), findsOneWidget);
      expect(find.byKey(keys.postEditor.timeRow), findsOneWidget);
      expect(find.byKey(keys.postEditor.publishAtRow), findsNothing);

      expect(
        tester
            .widget<PdlSwitch>(find.byKey(keys.postEditor.signedAsTeam))
            .value,
        isFalse,
      );
      await tester.tap(find.byKey(keys.postEditor.signedAsTeam));
      await tester.pump();

      await tester.tap(find.byKey(keys.postEditor.saveButton));
      await settle(tester);

      final PostRequest request = posts.created.single.request;
      expect(request.status, 'PUBLISHED');
      expect(request.signedAsTeam, isTrue);
    });

    testWidgets('sans titre : rien ne part, le champ le dit', (
      WidgetTester tester,
    ) async {
      final _StubPosts posts = _StubPosts();
      await open(tester, posts: posts);

      await tester.tap(find.byKey(keys.postEditor.saveButton));
      await settle(tester);

      expect(posts.created, isEmpty);
      expect(find.byKey(keys.postEditor.errorBanner), findsOneWidget);
      expect(find.text('Entre 1 et 200 caractères'), findsOneWidget);
    });

    testWidgets('un échec du serveur garde le formulaire', (
      WidgetTester tester,
    ) async {
      final _StubPosts posts = _StubPosts()
        ..failWith = DioException(
          requestOptions: RequestOptions(path: '/x'),
          type: DioExceptionType.badResponse,
          response: Response<Map<String, Object?>>(
            requestOptions: RequestOptions(path: '/x'),
            statusCode: 403,
            data: const <String, Object?>{'code': 'FORBIDDEN'},
          ),
        );
      await open(tester, posts: posts);

      await tester.enterText(find.byKey(keys.postEditor.nameField), 'Titre');
      await tester.tap(find.byKey(keys.postEditor.saveButton));
      await settle(tester);

      expect(find.byKey(keys.postEditor.errorBanner), findsOneWidget);
      expect(
        tester
            .widget<TextField>(find.byKey(keys.postEditor.nameField))
            .controller!
            .text,
        'Titre',
      );
    });
  });

  group('modification', () {
    testWidgets('le formulaire reprend la publication, et la réécrit en '
        'entier', (WidgetTester tester) async {
      final _StubPosts posts = _StubPosts(
        post: fixturePost(
          tags: const <TagDto>[TagDto(id: 'g1', label: 'Récit', color: 'blue')],
        ),
      );
      await open(tester, posts: posts, postSlug: 'retour-de-sortie');

      expect(find.text('Modifier la publication'), findsOneWidget);
      expect(find.byKey(keys.postEditor.slugRow), findsOneWidget);
      expect(find.text('retour-de-sortie'), findsOneWidget);
      expect(find.text('Enregistrer'), findsOneWidget);
      // Publiée : sa date, dans son fuseau (09:00 UTC, 11:00 à Paris).
      expect(find.byKey(keys.postEditor.dateRow), findsOneWidget);
      expect(find.text('11:00'), findsOneWidget);

      await tester.enterText(
        find.byKey(keys.postEditor.nameField),
        'Titre corrigé',
      );
      await tester.tap(find.byKey(keys.postEditor.saveButton));
      await settle(tester);

      final ({String slug, PostRequest request}) sent = posts.updated.single;
      expect(sent.slug, 'retour-de-sortie');
      expect(sent.request.name, 'Titre corrigé');
      expect(sent.request.media.markdown, 'Belle matinée.');
      expect(sent.request.dateTime, '2026-05-03T11:00:00');
      expect(sent.request.status, 'PUBLISHED');
      expect(sent.request.visibility, 'TEAM');
      expect(sent.request.signedAsTeam, isFalse);
      expect(sent.request.tagIds, <String>['g1']);
      // Revenu à ce qui était dessous.
      expect(find.text('accueil'), findsOneWidget);
    });

    testWidgets('une publication annulée garde son statut proposé', (
      WidgetTester tester,
    ) async {
      final _StubPosts posts = _StubPosts(
        post: fixturePost(status: 'CANCELLED'),
      );
      await open(tester, posts: posts, postSlug: 'retour-de-sortie');

      expect(
        find.byKey(keys.postEditor.statusOption('CANCELLED')),
        findsOneWidget,
      );
      await tester.tap(find.byKey(keys.postEditor.saveButton));
      await settle(tester);
      expect(posts.updated.single.request.status, 'CANCELLED');
    });

    testWidgets('quitter un formulaire modifié demande confirmation', (
      WidgetTester tester,
    ) async {
      final _StubPosts posts = _StubPosts();
      await open(tester, posts: posts, postSlug: 'retour-de-sortie');

      await tester.enterText(find.byKey(keys.postEditor.nameField), 'Autre');
      await tester.pump();
      await tester.binding.handlePopRoute();
      await settle(tester);

      expect(find.text('Abandonner les modifications ?'), findsOneWidget);
      expect(posts.updated, isEmpty);
    });
  });

  // Ledger `MOB-279`, `MOB-289` : la publication vient d'être enregistrée, donc
  // invalidée ; le formulaire ne se construit pas sur sa valeur précédente.
  testWidgets('rouvrir pendant la relecture attend la publication à jour', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1200, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    const PostKey key = (teamSlug: 'n-peloton', postSlug: 'retour-de-sortie');
    final _StubPosts posts = _StubPosts(post: fixturePost(name: 'Ancien nom'));
    router = GoRouter(
      initialLocation: '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (BuildContext _, GoRouterState _) => Consumer(
            builder: (BuildContext _, WidgetRef ref, Widget? _) {
              ref.watch(postDetailProvider(key));
              return const Text('fiche');
            },
          ),
        ),
        GoRoute(
          path: '/editor',
          builder: (BuildContext _, GoRouterState _) => const PostEditorPage(
            teamSlug: 'n-peloton',
            postSlug: 'retour-de-sortie',
          ),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          postRepositoryProvider.overrideWithValue(posts),
          teamRepositoryProvider.overrideWithValue(
            _StubTeams(fixtureRouteTeam(role: 'ORGANIZER')),
          ),
          teamTagsProvider.overrideWith(
            (Ref ref, ({String teamSlug, TagTarget type}) key) async =>
                <TagWithUsageDto>[],
          ),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await settle(tester);

    final Completer<PostDto> reread = Completer<PostDto>();
    posts.nextRead = reread;
    ProviderScope.containerOf(tester.element(find.text('fiche')))
        .invalidate(postDetailProvider(key));
    await tester.pump();
    router.go('/editor');
    await settle(tester);
    expect(find.byKey(keys.postEditor.nameField), findsNothing);

    reread.complete(fixturePost(name: 'Nouveau nom'));
    await settle(tester);
    expect(find.byKey(keys.postEditor.nameField), findsOneWidget);
    expect(find.text('Nouveau nom'), findsOneWidget);
    expect(find.text('Ancien nom'), findsNothing);
  });

  testWidgets('un lien reçu pendant la saisie demande avant de la jeter '
      '(MOB-294)', (WidgetTester tester) async {
    await open(tester, posts: _StubPosts(), postSlug: 'retour-de-sortie');
    await tester.enterText(find.byKey(keys.postEditor.nameField), 'Autre nom');
    await tester.pump();

    await expectLinkAsksBeforeDiscarding(
      tester,
      field: find.byKey(keys.postEditor.nameField),
      typed: 'Autre nom',
    );
  });

  testWidgets('un lien reçu après un enregistrement réussi ne demande rien '
      '(MOB-294)', (WidgetTester tester) async {
    final _StubPosts posts = _StubPosts();
    await open(tester, posts: posts, postSlug: 'retour-de-sortie');
    final UnsavedForms forms = ProviderScope.containerOf(
      tester.element(find.byKey(keys.postEditor.nameField)),
      listen: false,
    ).read(unsavedFormsProvider);

    await tester.enterText(find.byKey(keys.postEditor.nameField), 'Autre nom');
    await tester.pump();
    expect(forms.isClear, isFalse);
    await tester.tap(find.byKey(keys.postEditor.saveButton));
    await settle(tester);

    expect(posts.updated, hasLength(1));
    expect(forms.isClear, isTrue);
  });
}
