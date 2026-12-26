// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'message_dto.dart';

part 'messages_response.freezed.dart';
part 'messages_response.g.dart';

/// Messages of a conversation: a page of them, or what changed since a rev
@Freezed()
abstract class MessagesResponse with _$MessagesResponse {
  const factory MessagesResponse({
    /// With sinceRev only: too much changed, or the client is ahead of the server. Drop everything held of this conversation and read its last page again; messages is then empty
    required bool reset,

    /// What to pass as sinceRev next time
    required int rev,

    /// The first message still kept: nothing to ask for before it
    required int firstSeq,

    /// The last message
    required int lastSeq,

    /// A page: most recent first. Changes: in the order they happened, each message once, as it is now
    required List<MessageDto> messages,
  }) = _MessagesResponse;

  factory MessagesResponse.fromJson(Map<String, Object?> json) =>
      _$MessagesResponseFromJson(json);
}
