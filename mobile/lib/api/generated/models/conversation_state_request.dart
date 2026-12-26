// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'conversation_state_request.freezed.dart';
part 'conversation_state_request.g.dart';

/// Closes a conversation to new messages, or opens it again
@Freezed()
abstract class ConversationStateRequest with _$ConversationStateRequest {
  const factory ConversationStateRequest({
    /// Whether it takes messages
    required bool open,
  }) = _ConversationStateRequest;

  factory ConversationStateRequest.fromJson(Map<String, Object?> json) =>
      _$ConversationStateRequestFromJson(json);
}
