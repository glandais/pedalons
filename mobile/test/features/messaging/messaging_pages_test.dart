import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/messaging/data/outbox_storage.dart';
import 'package:pedalons/features/messaging/presentation/pages/conversation_page.dart';
import 'package:pedalons/features/messaging/presentation/pages/messages_page.dart';
import 'package:pedalons/features/messaging/presentation/widgets/messages_button.dart';
import 'package:pedalons/features/messaging/presentation/widgets/ride_discussion_section.dart';
import 'package:pedalons/features/messaging/providers/messaging_signals.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/keys.dart';

import '../../support/auth_stub.dart';
import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import 'messaging_fixtures.dart';

DioException _status(int status) {
  final RequestOptions request = RequestOptions(path: '/messages');
  return DioException(
    requestOptions: request,
    type: DioExceptionType.badResponse,
    response: Response<Object?>(requestOptions: request, statusCode: status),
  );
}

/// Les écrans de la messagerie (ledger `MSG-2`).
void main() {
  setUpAll(loadTestTranslations);

  late FakeMessaging api;
  late ProviderContainer container;

  Future<void> show(WidgetTester tester, Widget home) async {
    final GoRouter router = GoRouter(
      routes: <RouteBase>[
        GoRoute(path: '/', builder: (_, _) => home),
        GoRoute(
          path: Paths.messages(),
          builder: (_, _) => const Scaffold(body: Text('page Messages')),
        ),
        GoRoute(
          path: Paths.conversation(':id'),
          builder: (_, GoRouterState s) =>
              Scaffold(body: Text('conversation ${s.pathParameters['id']}')),
        ),
      ],
    );
    addTearDown(router.dispose);
    container = ProviderContainer(
      retry: (_, _) => null,
      overrides: [
        messagingClientProvider.overrideWithValue(api),
        outboxStorageProvider.overrideWithValue(MemoryOutbox()),
        changeStreamLiveProvider.overrideWith((Ref ref) => true),
        authProvider.overrideWith(
          (Ref ref) => StubAuthNotifier(ref, memberSignedIn),
        ),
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
    await tester.pumpAndSettle();
  }

  /// Ce que ferait le canal de changements.
  final Provider<void Function(List<MessageEventDto>?)> signal =
      Provider<void Function(List<MessageEventDto>?)>(
        (Ref ref) =>
            (List<MessageEventDto>? e) => signalMessages(ref, e),
      );

  ScrollPosition position(WidgetTester tester) => tester
      .state<ScrollableState>(
        find.descendant(
          of: find.byKey(keys.messages.thread),
          matching: find.byType(Scrollable),
        ),
      )
      .position;

  group('une conversation', () {
    testWidgets('dit qui lira, marque lu, et envoie sous les yeux', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging(
        messages: <MessageDto>[
          message(1),
          message(2, author: me),
          message(3),
        ],
        conversation: conversation(lastReadSeq: 1),
      );
      await show(tester, const ConversationPage(conversationId: 'c1'));

      expect(find.text('message 3'), findsOneWidget);
      expect(
        tester.widget<Text>(find.byKey(keys.messages.readers)).data,
        "Lisible par toute l'équipe (12 personnes)",
      );
      expect(api.read, <int>[3]);

      await tester.enterText(find.byKey(keys.messages.field), '  Présent !  ');
      await tester.pump();
      await tester.tap(find.byKey(keys.messages.sendButton));
      await tester.pumpAndSettle();
      expect(api.sent.single.text, 'Présent !');
      expect(find.text('Présent !'), findsOneWidget);
      expect(find.byKey(keys.messages.pending), findsNothing);
      expect(
        tester
            .widget<TextField>(find.byKey(keys.messages.field))
            .controller!
            .text,
        isEmpty,
      );
    });

    testWidgets('ne demande que ce qui a changé, et rien pour une autre', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging(messages: <MessageDto>[message(1)]);
      await show(tester, const ConversationPage(conversationId: 'c1'));
      expect(api.sinceRevs, <int?>[null]);

      container.read(signal)(const <MessageEventDto>[
        MessageEventDto(conversationId: 'autre', rev: 40),
        MessageEventDto(conversationId: 'c1', rev: 1),
      ]);
      await tester.pumpAndSettle();
      expect(api.sinceRevs, <int?>[null]);

      api.messages.add(message(2));
      container.read(signal)(const <MessageEventDto>[
        MessageEventDto(conversationId: 'c1', rev: 2),
      ]);
      await tester.pumpAndSettle();
      expect(api.sinceRevs, <int?>[null, 1]);
      expect(find.text('message 2'), findsOneWidget);
    });

    testWidgets('qui relit n\'est pas déplacé par un nouveau message', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging(
        messages: <MessageDto>[for (int i = 1; i <= 30; i++) message(i)],
      );
      await show(tester, const ConversationPage(conversationId: 'c1'));
      expect(api.read, <int>[30]);

      await tester.drag(find.byKey(keys.messages.thread), const Offset(0, 600));
      await tester.pumpAndSettle();
      final Finder line = find.text('message 15');
      final double top = tester.getTopLeft(line).dy;

      api.messages.add(message(31, text: 'une ligne\nde plus'));
      container.read(signal)(null);
      await tester.pumpAndSettle();
      expect(tester.getTopLeft(line).dy, moreOrLessEquals(top));
      // Pas encore vu, donc pas lu.
      expect(api.read, <int>[30]);

      await tester.tap(find.byKey(keys.messages.toEndButton));
      await tester.pumpAndSettle();
      expect(position(tester).pixels, 0);
      expect(find.byKey(keys.messages.toEndButton), findsNothing);
      expect(api.read, <int>[30, 31]);
    });

    testWidgets('les messages précédents arrivent au-dessus', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging(
        messages: <MessageDto>[for (int i = 1; i <= 8; i++) message(i)],
      )..pageSize = 5;
      await show(tester, const ConversationPage(conversationId: 'c1'));
      expect(find.text('message 3'), findsNothing);
      final Finder more = find.byKey(keys.messages.loadOlderButton);
      await tester.ensureVisible(more);
      await tester.tap(more);
      await tester.pumpAndSettle();
      expect(find.text('message 3'), findsOneWidget);
      expect(more, findsNothing);
    });

    testWidgets('on répond, puis on corrige sans perdre son brouillon', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging(
        messages: <MessageDto>[
          message(1),
          message(2, author: me, at: DateTime.now()),
        ],
      );
      await show(tester, const ConversationPage(conversationId: 'c1'));

      await tester.tap(find.byKey(keys.messages.moreButton(1)));
      await tester.pumpAndSettle();
      expect(find.byKey(keys.messages.editAction), findsNothing);
      expect(find.byKey(keys.moderation.reportAction), findsOneWidget);
      expect(find.byKey(keys.moderation.deleteAction), findsNothing);
      await tester.tap(find.byKey(keys.messages.replyAction));
      await tester.pumpAndSettle();
      expect(find.text('Réponse à Léa'), findsOneWidget);
      await tester.enterText(find.byKey(keys.messages.field), 'Oui');
      await tester.pump();
      await tester.tap(find.byKey(keys.messages.sendButton));
      await tester.pumpAndSettle();
      expect(api.sent.single.replyToSeq, 1);

      await tester.enterText(find.byKey(keys.messages.field), 'commencé');
      await tester.tap(find.byKey(keys.messages.moreButton(2)));
      await tester.pumpAndSettle();
      expect(find.byKey(keys.moderation.reportAction), findsNothing);
      await tester.tap(find.byKey(keys.messages.editAction));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(keys.messages.field), 'corrigé');
      await tester.pump();
      await tester.tap(find.byKey(keys.messages.sendButton));
      await tester.pumpAndSettle();
      expect(find.text('corrigé'), findsOneWidget);
      expect(find.text('(modifié)'), findsOneWidget);
      expect(find.text('commencé'), findsOneWidget);
      expect(api.sent, hasLength(1));
    });

    testWidgets('supprimer se confirme', (WidgetTester tester) async {
      api = FakeMessaging(messages: <MessageDto>[message(1, author: me)]);
      await show(tester, const ConversationPage(conversationId: 'c1'));
      await tester.tap(find.byKey(keys.messages.moreButton(1)));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(keys.moderation.deleteAction));
      await tester.pumpAndSettle();
      expect(api.deleted, isEmpty);
      await tester.tap(find.text('Supprimer').last);
      await tester.pumpAndSettle();
      expect(api.deleted, <String>['m1']);
      expect(find.text('Message supprimé'), findsOneWidget);
    });

    testWidgets('l\'accès perdu, ce qui était lu disparaît', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging(messages: <MessageDto>[message(1)]);
      await show(tester, const ConversationPage(conversationId: 'c1'));
      expect(find.text('message 1'), findsOneWidget);
      api.readError = _status(404);
      container.read(signal)(null);
      // L'illustration de l'état vide bouge sans fin.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));
      expect(find.text('message 1'), findsNothing);
      expect(find.byKey(keys.messages.noAccess), findsOneWidget);
      expect(find.byKey(keys.messages.field), findsNothing);
    });

    testWidgets('une coupure, elle, laisse lire', (WidgetTester tester) async {
      api = FakeMessaging(messages: <MessageDto>[message(1)]);
      await show(tester, const ConversationPage(conversationId: 'c1'));
      api.readError = _status(503);
      container.read(signal)(null);
      await tester.pumpAndSettle();
      expect(find.text('message 1'), findsOneWidget);
    });

    testWidgets('ses réglages : ce qui prévient, et la fermer quand on '
        'l\'organise', (WidgetTester tester) async {
      api = FakeMessaging(
        messages: <MessageDto>[message(1)],
        conversation: conversation(canModerate: true),
      );
      await show(tester, const ConversationPage(conversationId: 'c1'));
      await tester.tap(find.byKey(keys.messages.settingsButton));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(keys.messages.level('ALL')));
      await tester.pumpAndSettle();
      expect(api.levels.single.level, 'ALL');
      await tester.tap(find.byKey(keys.messages.stateRow));
      await tester.pumpAndSettle();
      expect(api.states, <bool>[false]);
      await tester.tapAt(const Offset(10, 10));
      await tester.pumpAndSettle();
      expect(find.byKey(keys.messages.closed), findsOneWidget);
      expect(find.byKey(keys.messages.field), findsNothing);
    });
  });

  group('la liste', () {
    testWidgets('mes sorties d\'abord, puis les autres par équipe', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging()
        ..list = ConversationListResponse(
          available: true,
          unread: 2,
          otherUnread: true,
          items: <ConversationDto>[
            conversation(
              id: 'b',
              followed: false,
              unread: 5,
              rideName: 'Autre sortie',
            ),
            conversation(
              id: 'a',
              unread: 2,
              groupId: 'g1',
              groupName: 'B',
              lastMessage: message(3, text: 'On part de la gare'),
            ),
          ],
        );
      await show(tester, const MessagesPage());
      expect(find.text('Groupe B · Sortie du dimanche'), findsOneWidget);
      expect(find.text('Léa : On part de la gare'), findsOneWidget);
      expect(
        tester.getTopLeft(find.byKey(keys.messages.row('a'))).dy,
        lessThan(tester.getTopLeft(find.byKey(keys.messages.row('b'))).dy),
      );
      // Un nombre pour ce qui me concerne, un point pour le reste.
      expect(find.text('2'), findsOneWidget);
      expect(find.text('5'), findsNothing);
      await tester.tap(find.byKey(keys.messages.row('b')));
      await tester.pumpAndSettle();
      expect(find.text('conversation b'), findsOneWidget);
    });

    testWidgets('sans messagerie dans aucune équipe, pas d\'icône', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging()
        ..list = const ConversationListResponse(
          available: false,
          unread: 0,
          otherUnread: false,
          items: <ConversationDto>[],
        );
      await show(tester, const Scaffold(body: MessagesButton()));
      expect(find.byKey(keys.messages.headerButton), findsNothing);
    });

    testWidgets('l\'icône porte le nombre et ouvre la page', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging()
        ..list = const ConversationListResponse(
          available: true,
          unread: 120,
          otherUnread: false,
          items: <ConversationDto>[],
        );
      await show(tester, const Scaffold(body: MessagesButton()));
      expect(find.text('99+'), findsOneWidget);
      await tester.tap(find.byKey(keys.messages.headerButton));
      await tester.pumpAndSettle();
      expect(find.text('page Messages'), findsOneWidget);
    });
  });

  group('sur une sortie', () {
    const RideKey key = RideKey(teamSlug: 'nantes', rideSlug: 'dimanche');

    testWidgets('un groupe où l\'on n\'est pas ne dit rien de ce qui s\'y '
        'écrit', (WidgetTester tester) async {
      api = FakeMessaging()
        ..ride = const RideConversationsDto(
          canOpenDiscussion: true,
          readerCount: 12,
          groups: <GroupConversationDto>[
            GroupConversationDto(
              groupId: 'g1',
              readable: false,
              canOpen: false,
            ),
          ],
        );
      await show(
        tester,
        Scaffold(
          body: SingleChildScrollView(
            child: RideDiscussionSection(
              rideKey: key,
              group: fixtureGroup(id: 'g1', name: 'B'),
              joinAction: const Text('Rejoindre'),
            ),
          ),
        ),
      );
      final Finder card = find.byKey(keys.messages.rideGroupDiscussion);
      expect(
        find.descendant(of: card, matching: find.text('Réservé : Groupe B')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: card, matching: find.text('Rejoindre')),
        findsOneWidget,
      );
      expect(find.byKey(keys.messages.openGroupDiscussion), findsNothing);
      expect(
        find.descendant(of: card, matching: find.textContaining('personne')),
        findsNothing,
      );
    });

    testWidgets('écrire le premier message crée la discussion et l\'ouvre', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging()
        ..ride = const RideConversationsDto(
          canOpenDiscussion: true,
          readerCount: 12,
          groups: <GroupConversationDto>[],
        );
      await show(
        tester,
        const Scaffold(
          body: SingleChildScrollView(
            child: RideDiscussionSection(rideKey: key),
          ),
        ),
      );
      expect(find.text('Écrire le premier message'), findsOneWidget);
      await tester.tap(find.byKey(keys.messages.openTeamDiscussion));
      await tester.pumpAndSettle();
      expect(api.opened.single.groupId, isNull);
      expect(find.text('conversation neuve'), findsOneWidget);
    });

    testWidgets('la carte montre le dernier message et les non lus', (
      WidgetTester tester,
    ) async {
      api = FakeMessaging()
        ..ride = RideConversationsDto(
          canOpenDiscussion: true,
          readerCount: 12,
          groups: const <GroupConversationDto>[],
          discussion: conversation(unread: 4),
        )
        ..list = ConversationListResponse(
          available: true,
          unread: 4,
          otherUnread: false,
          items: <ConversationDto>[
            conversation(unread: 4, lastMessage: message(3, text: 'À demain')),
          ],
        );
      await show(
        tester,
        const Scaffold(
          body: SingleChildScrollView(
            child: RideDiscussionSection(rideKey: key),
          ),
        ),
      );
      expect(find.text('Léa : À demain'), findsOneWidget);
      expect(find.text('4'), findsOneWidget);
      await tester.tap(find.byKey(keys.messages.openTeamDiscussion));
      await tester.pumpAndSettle();
      expect(find.text('conversation c1'), findsOneWidget);
      expect(api.opened, isEmpty);
    });
  });
}
