import 'package:flutter/widgets.dart';

class _MessagesKey extends ValueKey<String> {
  const _MessagesKey(String value) : super('messages_$value');
}

class MessagesKeys {
  /// L'icône de l'accueil, à côté de la cloche.
  final headerButton = const _MessagesKey('headerButton');

  final list = const _MessagesKey('list');
  ValueKey<String> row(String conversationId) =>
      _MessagesKey('row_$conversationId');

  /// L'écran d'une conversation.
  final thread = const _MessagesKey('thread');
  ValueKey<String> message(int seq) => _MessagesKey('message_$seq');
  ValueKey<String> moreButton(int seq) => _MessagesKey('more_$seq');
  final loadOlderButton = const _MessagesKey('loadOlderButton');
  final toEndButton = const _MessagesKey('toEndButton');
  final noAccess = const _MessagesKey('noAccess');
  final closed = const _MessagesKey('closed');

  /// Un message pas encore confirmé, dans l'ordre où il a été écrit.
  final pending = const _MessagesKey('pending');
  final retryButton = const _MessagesKey('retryButton');
  final discardButton = const _MessagesKey('discardButton');

  /// Le champ d'écriture, et qui le lira.
  final field = const _MessagesKey('field');
  final sendButton = const _MessagesKey('sendButton');
  final readers = const _MessagesKey('readers');
  final cancelReplyButton = const _MessagesKey('cancelReplyButton');
  final cancelEditButton = const _MessagesKey('cancelEditButton');

  /// Le menu `⋯` d'un message.
  final replyAction = const _MessagesKey('replyAction');
  final editAction = const _MessagesKey('editAction');

  /// Les réglages de la conversation.
  final settingsButton = const _MessagesKey('settingsButton');
  ValueKey<String> level(String level) => _MessagesKey('level_$level');
  final seeRideRow = const _MessagesKey('seeRideRow');
  final stateRow = const _MessagesKey('stateRow');

  /// Sur la fiche d'une sortie : la carte de toute l'équipe, celle du groupe
  /// montré, et leurs boutons.
  final rideDiscussion = const _MessagesKey('rideDiscussion');
  final rideGroupDiscussion = const _MessagesKey('rideGroupDiscussion');
  final openTeamDiscussion = const _MessagesKey('openTeamDiscussion');
  final openGroupDiscussion = const _MessagesKey('openGroupDiscussion');
}
