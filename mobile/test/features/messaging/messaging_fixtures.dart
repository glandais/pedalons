import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/messaging/data/outbox_storage.dart';
import 'package:pedalons/features/messaging/domain/pending_message.dart';

const PublicUserDto lea = PublicUserDto(id: 'u2', displayName: 'Léa');
const PublicUserDto me = PublicUserDto(id: 'u1', displayName: 'Membre 1');

MessageDto message(
  int seq, {
  int? rev,
  String? text,
  PublicUserDto author = lea,
  String? mask,
  int? replyToSeq,
  DateTime? at,
}) => MessageDto(
  id: 'm$seq',
  seq: seq,
  rev: rev ?? seq,
  kind: 'TEXT',
  createdAt: (at ?? DateTime.now().subtract(Duration(minutes: 60 - seq)))
      .toUtc()
      .toIso8601String(),
  author: author,
  text: mask == null ? text ?? 'message $seq' : null,
  mask: mask,
  replyToSeq: replyToSeq,
);

ConversationDto conversation({
  String id = 'c1',
  bool canWrite = true,
  bool canModerate = false,
  String state = 'OPEN',
  int lastSeq = 3,
  int lastReadSeq = 0,
  int unread = 0,
  bool followed = true,
  String? groupId,
  String? groupName,
  int? readerCount = 12,
  MessageDto? lastMessage,
  String rideName = 'Sortie du dimanche',
  String teamName = 'Nantes Vélo',
  String teamSlug = 'nantes',
}) => ConversationDto(
  id: id,
  teamSlug: teamSlug,
  teamName: teamName,
  rideSlug: 'dimanche',
  rideName: rideName,
  rideDateTime: '2026-12-27T08:00:00Z',
  audience: groupId == null ? 'TEAM' : 'REGISTERED',
  state: state,
  canWrite: canWrite,
  canModerate: canModerate,
  lastSeq: lastSeq,
  lastRev: lastSeq,
  lastReadSeq: lastReadSeq,
  unread: unread,
  followed: followed,
  notifyLevel: 'MENTIONS',
  groupId: groupId,
  groupName: groupName,
  readerCount: readerCount,
  lastMessageAt: lastMessage?.createdAt,
  lastMessage: lastMessage,
);

/// Le serveur d'une conversation, en mémoire : il numérote, garde et rend ce
/// qui a changé, comme le vrai.
class FakeMessaging implements MessagingClient {
  FakeMessaging({List<MessageDto>? messages, ConversationDto? conversation})
    : messages = messages ?? <MessageDto>[],
      current = conversation;

  final List<MessageDto> messages;
  ConversationDto? current;
  ConversationListResponse list = const ConversationListResponse(
    available: true,
    unread: 0,
    otherUnread: false,
    items: <ConversationDto>[],
  );
  RideConversationsDto? ride;

  /// Posée, la prochaine lecture des messages la lève.
  Object? readError;

  /// Consultée à chaque envoi ; ce qu'elle rend est levé.
  Object? Function()? sendError;
  int pageSize = 50;

  final List<MessageRequest> sent = <MessageRequest>[];
  final List<int> read = <int>[];
  final List<int?> sinceRevs = <int?>[];
  final List<ConversationNotificationsRequest> levels =
      <ConversationNotificationsRequest>[];
  final List<bool> states = <bool>[];
  final List<String> deleted = <String>[];
  final List<RideConversationRequest> opened = <RideConversationRequest>[];

  int get _rev =>
      messages.fold(0, (int r, MessageDto m) => m.rev > r ? m.rev : r);

  @override
  Future<ConversationDto> getConversation({
    required String conversationId,
  }) async => current ?? conversation();

  @override
  Future<MessagesResponse> listMessages({
    required String conversationId,
    int? beforeSeq,
    int? sinceRev,
  }) async {
    if (readError case final Object error) throw error;
    sinceRevs.add(sinceRev);
    final List<MessageDto> shown = sinceRev != null
        ? <MessageDto>[
            for (final MessageDto m in messages)
              if (m.rev > sinceRev) m,
          ]
        : messages.reversed
              .where((MessageDto m) => beforeSeq == null || m.seq < beforeSeq)
              .take(pageSize)
              .toList();
    return MessagesResponse(
      reset: false,
      rev: _rev,
      firstSeq: 1,
      lastSeq: messages.lastOrNull?.seq ?? 0,
      messages: shown,
    );
  }

  @override
  Future<MessageDto> sendMessage({
    required String conversationId,
    required MessageRequest body,
  }) async {
    sent.add(body);
    if (sendError?.call() case final Object error) throw error;
    final MessageDto kept = message(
      (messages.lastOrNull?.seq ?? 0) + 1,
      rev: _rev + 1,
      text: body.text,
      author: me,
      replyToSeq: body.replyToSeq,
      at: DateTime.now(),
    );
    messages.add(kept);
    return kept;
  }

  @override
  Future<MessageDto> editMessage({
    required String conversationId,
    required String messageId,
    required MessageEditRequest body,
  }) async {
    final int i = messages.indexWhere((MessageDto m) => m.id == messageId);
    return messages[i] = messages[i].copyWith(
      text: body.text,
      rev: _rev + 1,
      editedAt: DateTime.now().toUtc().toIso8601String(),
    );
  }

  @override
  Future<void> deleteMessage({
    required String conversationId,
    required String messageId,
  }) async {
    deleted.add(messageId);
    final int i = messages.indexWhere((MessageDto m) => m.id == messageId);
    messages[i] = messages[i].copyWith(
      text: null,
      mask: 'DELETED',
      rev: _rev + 1,
    );
  }

  @override
  Future<void> markConversationRead({
    required String conversationId,
    required ConversationReadRequest body,
  }) async => read.add(body.seq);

  @override
  Future<ConversationDto> setConversationNotifications({
    required String conversationId,
    required ConversationNotificationsRequest body,
  }) async {
    levels.add(body);
    return current = (current ?? conversation()).copyWith(
      notifyLevel: body.level!,
    );
  }

  @override
  Future<ConversationDto> setConversationState({
    required String conversationId,
    required ConversationStateRequest body,
  }) async {
    states.add(body.open);
    return current = (current ?? conversation()).copyWith(
      state: body.open ? 'OPEN' : 'LOCKED',
      canWrite: body.open,
    );
  }

  @override
  Future<ConversationListResponse> listMyConversations() async => list;

  @override
  Future<RideConversationsDto> getRideConversations({
    required String rideSlug,
    required String teamSlug,
  }) async => ride!;

  @override
  Future<ConversationDto> openRideConversation({
    required String rideSlug,
    required String teamSlug,
    required RideConversationRequest body,
  }) async {
    opened.add(body);
    return conversation(id: 'neuve', lastSeq: 0, groupId: body.groupId);
  }
}

class MemoryOutbox implements OutboxStorage {
  final Map<String, List<PendingMessage>> kept =
      <String, List<PendingMessage>>{};

  @override
  Future<List<PendingMessage>> read(String userId) async => <PendingMessage>[
    // Par le JSON, comme sur l'appareil.
    for (final PendingMessage m in kept[userId] ?? const <PendingMessage>[])
      ?PendingMessage.fromJson(m.toJson()),
  ];

  @override
  Future<void> write(String userId, List<PendingMessage> messages) async =>
      kept[userId] = List<PendingMessage>.of(messages);
}
