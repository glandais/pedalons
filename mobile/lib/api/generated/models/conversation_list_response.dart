// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'conversation_dto.dart';

part 'conversation_list_response.freezed.dart';
part 'conversation_list_response.g.dart';

/// The conversations of the caller, most recent first
@Freezed()
abstract class ConversationListResponse with _$ConversationListResponse {
  const factory ConversationListResponse({
    /// Whether any team of the caller has messaging: without, show no entry
    required bool available,

    /// Unread messages of the followed conversations
    required int unread,

    /// Whether another conversation has unread messages
    required bool otherUnread,

    /// The conversations
    required List<ConversationDto> items,
  }) = _ConversationListResponse;

  factory ConversationListResponse.fromJson(Map<String, Object?> json) =>
      _$ConversationListResponseFromJson(json);
}
