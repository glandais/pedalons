import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/posts/data/post_repository.dart';
import 'package:pedalons/features/posts/presentation/widgets/post_manage_menu.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'post_fixtures.dart';

/// Le menu « Gérer la publication » (ledger `MOB-164`).
class _StubPosts implements PostRepository {
  final List<String> statuses = <String>[];
  final List<String> deleted = <String>[];
  final List<String> restored = <String>[];
  final List<String> purged = <String>[];

  @override
  Future<PostDto> changeStatus(
    String teamSlug,
    String postSlug,
    Status status,
  ) async {
    statuses.add('$postSlug ${status.json}');
    return fixturePost(slug: postSlug, status: status.json!);
  }

  @override
  Future<void> deletePost(String teamSlug, String postSlug) async =>
      deleted.add('$teamSlug/$postSlug');

  @override
  Future<PostDto> undeletePost(String teamSlug, String postSlug) async {
    restored.add('$teamSlug/$postSlug');
    return fixturePost(slug: postSlug);
  }

  @override
  Future<void> purgePost(String teamSlug, String postSlug) async =>
      purged.add('$teamSlug/$postSlug');

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  group('postManageActions', () {
    test('selon le statut, comme le menu du site', () {
      expect(
        postManageActions(fixturePost(status: 'DRAFT'), canReport: true),
        <PostManageAction>[
          PostManageAction.publish,
          PostManageAction.delete,
          PostManageAction.report,
        ],
      );
      expect(
        postManageActions(fixturePost(), canReport: true),
        <PostManageAction>[
          PostManageAction.unpublish,
          PostManageAction.cancel,
          PostManageAction.delete,
          PostManageAction.report,
        ],
      );
      expect(
        postManageActions(fixturePost(status: 'CANCELLED'), canReport: true),
        <PostManageAction>[
          PostManageAction.reinstate,
          PostManageAction.delete,
          PostManageAction.report,
        ],
      );
    });

    // Ledger `MOB-212` : le serveur refuse de se signaler soi-même.
    test('sa propre publication ne se signale pas', () {
      expect(
        postManageActions(fixturePost(), canReport: false),
        <PostManageAction>[
          PostManageAction.unpublish,
          PostManageAction.cancel,
          PostManageAction.delete,
        ],
      );
      final PostDto mine = fixturePost().copyWith(
        signedAsTeam: true,
        createdBy: const PublicUserDto(id: 'u1', displayName: 'Camille Martin'),
      );
      expect(isOwnPost(mine, 'u1'), isTrue);
      expect(isOwnPost(mine, 'u2'), isFalse);
      expect(isOwnPost(mine, null), isFalse);
      // L'auteur est tu : pas la sienne.
      expect(isOwnPost(fixturePost().copyWith(createdBy: null), 'u1'), isFalse);
    });

    test("une publication supprimée n'offre que sa restauration ou sa suppression définitive", () {
      expect(
        postManageActions(fixturePost(deleted: true), canReport: true),
        <PostManageAction>[PostManageAction.restore, PostManageAction.purge],
      );
      expect(
        postManageActions(
          fixturePost(deleted: true, permissions: kNoPermissions),
          canReport: true,
        ),
        isNot(contains(PostManageAction.purge)),
      );
    });

    // Les droits viennent du bloc `permissions` de la publication, pas du
    // rôle (docs/LEDGER_*.md MOB-137).
    test('sans aucun droit : le signalement seul, et pas de « Gérer »', () {
      final PostDto post = fixturePost(permissions: kNoPermissions);
      expect(postManageActions(post, canReport: true), <PostManageAction>[
        PostManageAction.report,
      ]);
      expect(postHasManageActions(post), isFalse);
    });

    test('canEdit sans canDelete : le statut, pas la suppression', () {
      final PostDto post = fixturePost(
        permissions: kNoPermissions.copyWith(canEdit: true),
      );
      expect(postManageActions(post, canReport: true), <PostManageAction>[
        PostManageAction.unpublish,
        PostManageAction.cancel,
        PostManageAction.report,
      ]);
      expect(postHasManageActions(post), isTrue);
    });
  });

  group('la feuille', () {
    late SharedPreferences prefs;
    late _StubPosts posts;

    setUp(() async {
      setCurrentLocale('fr');
      SharedPreferences.setMockInitialValues(<String, Object>{});
      prefs = await SharedPreferences.getInstance();
      posts = _StubPosts();
    });

    Future<void> settle(WidgetTester tester) async {
      for (int i = 0; i < 8; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    Future<void> pump(WidgetTester tester, {required PostDto post}) async {
      tester.view.physicalSize = const Size(1200, 2400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      final GoRouter router = GoRouter(
        initialLocation: '/',
        routes: <RouteBase>[
          GoRoute(
            path: '/',
            builder: (BuildContext _, GoRouterState _) => Consumer(
              builder: (BuildContext context, WidgetRef ref, Widget? _) =>
                  Scaffold(
                    body: TextButton(
                      onPressed: () => showPostManageMenu(
                        context,
                        ref,
                        post,
                        canReport: true,
                      ),
                      child: const Text('ouvrir'),
                    ),
                  ),
            ),
          ),
          GoRoute(
            path: PathVariants.teamPosts(':teamSlug')['fr']!,
            builder: (BuildContext _, GoRouterState _) =>
                const Text('publications de l\'équipe'),
          ),
        ],
      );
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            sharedPreferencesProvider.overrideWithValue(prefs),
            postRepositoryProvider.overrideWithValue(posts),
          ],
          child: MaterialApp.router(
            theme: PedalonsTheme.build(Brightness.light),
            routerConfig: router,
          ),
        ),
      );
      await tester.tap(find.text('ouvrir'));
      await settle(tester);
    }

    testWidgets('un brouillon se publie sans confirmation', (
      WidgetTester tester,
    ) async {
      await pump(tester, post: fixturePost(status: 'DRAFT'));

      expect(find.text('Gérer la publication'), findsOneWidget);
      expect(find.byKey(keys.postManage.unpublish), findsNothing);
      await tester.tap(find.byKey(keys.postManage.publish));
      await settle(tester);

      expect(posts.statuses, <String>['retour-de-sortie PUBLISHED']);
      expect(find.text('Publication mise en ligne'), findsOneWidget);
    });

    testWidgets('dépublier demande confirmation', (WidgetTester tester) async {
      await pump(tester, post: fixturePost());

      await tester.tap(find.byKey(keys.postManage.unpublish));
      await settle(tester);
      expect(find.text('Dépublier la publication ?'), findsOneWidget);
      expect(posts.statuses, isEmpty);

      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);
      expect(posts.statuses, <String>['retour-de-sortie DRAFT']);
    });

    // Sans republier aussitôt : on relit d'abord (docs/LEDGER_*.md MOB-278).
    testWidgets('« Rétablir » rend un brouillon', (WidgetTester tester) async {
      await pump(tester, post: fixturePost(status: 'CANCELLED'));

      await tester.tap(find.byKey(keys.postManage.reinstate));
      await settle(tester);

      expect(posts.statuses, <String>['retour-de-sortie DRAFT']);
      expect(find.text('Publication rétablie, en brouillon'), findsOneWidget);
    });

    testWidgets('une publication supprimée : « Restaurer » seulement', (
      WidgetTester tester,
    ) async {
      await pump(tester, post: fixturePost(deleted: true));

      expect(find.byKey(keys.postManage.delete), findsNothing);
      await tester.tap(find.byKey(keys.postManage.restore));
      await settle(tester);

      expect(posts.restored, <String>['n-peloton/retour-de-sortie']);
      expect(find.text('Publication restaurée'), findsOneWidget);
    });

    testWidgets('« Supprimer définitivement » demande confirmation', (
      WidgetTester tester,
    ) async {
      await pump(tester, post: fixturePost(deleted: true));

      await tester.tap(find.byKey(keys.postManage.purge));
      await settle(tester);
      expect(posts.purged, isEmpty);
      await tester.tap(find.text('Annuler'));
      await settle(tester);
      expect(posts.purged, isEmpty);

      await pump(tester, post: fixturePost(deleted: true));
      await tester.tap(find.byKey(keys.postManage.purge));
      await settle(tester);
      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);
      expect(posts.purged, <String>['n-peloton/retour-de-sortie']);
    });

    testWidgets('la suppression demande confirmation, puis supprime', (
      WidgetTester tester,
    ) async {
      await pump(tester, post: fixturePost());

      await tester.tap(find.byKey(keys.postManage.delete));
      await settle(tester);
      expect(find.text('Supprimer la publication ?'), findsOneWidget);
      expect(posts.deleted, isEmpty);

      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);

      expect(posts.deleted, <String>['n-peloton/retour-de-sortie']);
      // Rien dessous : retour aux publications de l'équipe.
      expect(find.text('publications de l\'équipe'), findsOneWidget);
    });

    testWidgets('annuler la confirmation ne supprime rien', (
      WidgetTester tester,
    ) async {
      await pump(tester, post: fixturePost());

      await tester.tap(find.byKey(keys.postManage.delete));
      await settle(tester);
      await tester.tap(find.text('Annuler'));
      await settle(tester);

      expect(posts.deleted, isEmpty);
    });

    testWidgets('l\'annulation propose « Garder la publication », jamais '
        '« Annuler » seul (MOB-206)', (WidgetTester tester) async {
      await pump(tester, post: fixturePost());

      await tester.tap(find.byKey(keys.postManage.cancel));
      await settle(tester);
      expect(find.text('Annuler la publication ?'), findsOneWidget);
      expect(find.text('Garder la publication'), findsOneWidget);
      expect(find.text('Annuler'), findsNothing);

      await tester.tap(find.text('Garder la publication'));
      await settle(tester);
      expect(find.text('Annuler la publication ?'), findsNothing);
      expect(posts.statuses, isEmpty);

      await tester.tap(find.text('ouvrir'));
      await settle(tester);
      await tester.tap(find.byKey(keys.postManage.cancel));
      await settle(tester);
      await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
      await settle(tester);
      expect(posts.statuses, <String>['retour-de-sortie CANCELLED']);
    });
  });
}
