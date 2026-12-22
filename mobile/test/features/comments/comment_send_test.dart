import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/comments/presentation/widgets/comment_thread.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// MOB-302 — le commentaire envoyé se voit, même quand sa page (la dernière,
/// le fil allant du plus ancien au plus récent) n'est pas chargée.
const CommentTarget _target = CommentTarget(
  entity: CommentEntity.post,
  teamSlug: 'equipe',
  slug: 'article',
);

CommentDto _comment(
  String id, {
  String? parentId,
  String authorId = 'u-autre',
  List<CommentDto> replies = const <CommentDto>[],
}) => CommentDto(
  id: id,
  parentId: parentId,
  content: 'Commentaire $id',
  author: PublicUserDto(id: authorId, displayName: 'Autre'),
  createdAt: '2026-09-01T10:00:00Z',
  replies: replies,
  replyCount: replies.length,
  deleted: false,
);

/// Un fil qui vit : `create` y ajoute, `delete` en retire, et chaque page de
/// racines embarque ses réponses, comme le serveur.
class _LiveComments implements CommentRepository {
  _LiveComments(int count)
    : roots = <CommentDto>[for (int i = 0; i < count; i++) _comment('c$i')];

  final List<CommentDto> roots;
  final List<int> pagesAsked = <int>[];
  bool failReads = false;
  int _created = 0;

  @override
  Future<CommentListResponse> list(
    CommentTarget target, {
    int page = 0,
    int size = 20,
    String? parentId,
    SortDirection? sort,
  }) async {
    pagesAsked.add(page);
    if (failReads) throw StateError('hors ligne');
    return CommentListResponse(
      items: roots.skip(page * size).take(size).toList(),
      total: roots.length,
      itemTotal: roots.length,
      page: page,
      size: size,
    );
  }

  @override
  Future<CommentDto> create(
    CommentTarget target, {
    required String content,
    String? parentId,
  }) async {
    final CommentDto created = _comment(
      'new${++_created}',
      parentId: parentId,
      authorId: 'u-me',
    );
    if (parentId == null) {
      roots.add(created);
    } else {
      final int i = roots.indexWhere((CommentDto c) => c.id == parentId);
      roots[i] = _comment(
        parentId,
        replies: <CommentDto>[...roots[i].replies, created],
      );
    }
    return created;
  }

  @override
  Future<void> delete(CommentTarget target, String commentId) async =>
      roots.removeWhere((CommentDto c) => c.id == commentId);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const AuthState _signedIn = AuthState(
  user: UserDto(
    plannerQuota: PlannerQuotaDto(used: 0, resetsOn: '2026-12-01'),
    id: 'u-me',
    email: 'moi@example.org',
    displayName: 'Moi',
    emailVerified: true,
    contactableByMembers: true,
  ),
  accessToken: 'token',
);

class _FakeAuthRepository implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeSecureStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(Ref ref)
    : super(_FakeAuthRepository(), _FakeSecureStorage(), ref) {
    state = _signedIn;
  }
}

void main() {
  setUpAll(loadTestTranslations);

  Future<_LiveComments> openThread(WidgetTester tester, int count) async {
    final _LiveComments repository = _LiveComments(count);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          commentRepositoryProvider.overrideWithValue(repository),
          authProvider.overrideWith((ref) => _StubAuthNotifier(ref)),
          myTeamsProvider.overrideWith((ref) async => <TeamDetailDto>[]),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: ListView(
              children: const <Widget>[CommentThread(target: _target)],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    return repository;
  }

  Future<void> tap(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  Future<void> send(WidgetTester tester, {String? replyingTo}) async {
    if (replyingTo != null) {
      await tap(tester, find.byKey(keys.comments.replyButton(replyingTo)));
    }
    await tester.ensureVisible(find.byKey(keys.comments.composerField));
    await tester.enterText(find.byKey(keys.comments.composerField), 'Salut');
    await tap(tester, find.byKey(keys.comments.sendButton));
  }

  Finder comment(String id) =>
      find.byKey(keys.comments.comment(id), skipOffstage: false);

  Finder onScreen(String id) =>
      find.byKey(keys.comments.content(id)).hitTestable();

  Finder count(int n) =>
      find.textContaining('$n\u00a0commentaires', skipOffstage: false);

  final Finder loadMore = find.byKey(
    keys.comments.loadMoreButton,
    skipOffstage: false,
  );

  double top(WidgetTester tester, Finder finder) =>
      tester.getTopLeft(finder).dy;

  testWidgets('au-delà d\'une page, l\'envoyé est montré en fin de fil', (
    WidgetTester tester,
  ) async {
    final _LiveComments repository = await openThread(tester, 25);

    await send(tester);

    // La page suivante n'est pas partie toute seule.
    expect(repository.pagesAsked, <int>[0, 0]);
    expect(comment('new1'), findsOneWidget);
    expect(onScreen('new1'), findsOneWidget);
    expect(top(tester, comment('new1')), greaterThan(top(tester, loadMore)));
    expect(find.byKey(keys.comments.replyButton('new1')), findsNothing);
    expect(count(26), findsOneWidget);
    expect(
      tester
          .widget<TextField>(
            find.byKey(keys.comments.composerField, skipOffstage: false),
          )
          .controller!
          .text,
      isEmpty,
    );

    await tap(tester, find.byKey(keys.comments.loadMoreButton));

    expect(repository.pagesAsked.last, 1);
    expect(comment('new1'), findsOneWidget);
    expect(
      top(tester, comment('new1')),
      greaterThan(top(tester, comment('c24'))),
    );
    expect(find.byKey(keys.comments.replyButton('new1')), findsOneWidget);
    expect(loadMore, findsNothing);
    expect(count(26), findsOneWidget);
  });

  testWidgets('dans un fil court, une seule fois', (WidgetTester tester) async {
    await openThread(tester, 3);

    await send(tester);

    expect(comment('new1'), findsOneWidget);
    expect(onScreen('new1'), findsOneWidget);
    expect(count(4), findsOneWidget);
  });

  testWidgets('une réponse sous un commentaire de la page 2', (
    WidgetTester tester,
  ) async {
    await openThread(tester, 45);
    await tester.scrollUntilVisible(
      find.byKey(keys.comments.comment('c25')),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();

    await send(tester, replyingTo: 'c25');

    expect(
      find.descendant(
        of: find.byKey(keys.comments.thread('c25'), skipOffstage: false),
        matching: comment('new1'),
      ),
      findsOneWidget,
    );
    expect(onScreen('new1'), findsOneWidget);
    expect(count(45), findsOneWidget);
  });

  testWidgets('une relecture ratée ne cache rien', (WidgetTester tester) async {
    final _LiveComments repository = await openThread(tester, 25);
    repository.failReads = true;

    await send(tester);
    await send(tester, replyingTo: 'c0');

    expect(comment('new1'), findsOneWidget);
    expect(
      find.descendant(
        of: find.byKey(keys.comments.thread('c0'), skipOffstage: false),
        matching: comment('new2'),
      ),
      findsOneWidget,
    );
    expect(count(26), findsOneWidget);
  });

  testWidgets('supprimer l\'envoyé qui attend sa page', (
    WidgetTester tester,
  ) async {
    await openThread(tester, 25);
    await send(tester);

    await tap(tester, find.byKey(keys.comments.moreButton('new1')));
    await tap(tester, find.byKey(keys.moderation.deleteAction));
    await tap(tester, find.byKey(keys.profile.confirmDestructiveButton));

    expect(comment('new1'), findsNothing);
    expect(count(25), findsOneWidget);
  });

  testWidgets('supprimé ailleurs, il disparaît une fois le fil au bout', (
    WidgetTester tester,
  ) async {
    final _LiveComments repository = await openThread(tester, 25);
    await send(tester);
    repository.roots.removeLast();

    await tap(tester, find.byKey(keys.comments.loadMoreButton));

    expect(comment('c24'), findsOneWidget);
    expect(comment('new1'), findsNothing);
  });
}
