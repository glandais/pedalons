// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'conversation_notify_level.dart';
import 'instant.dart';

part 'conversation_notifications_request.freezed.dart';
part 'conversation_notifications_request.g.dart';

/// What the caller wants pushed of a conversation; replaces both fields
@Freezed()
abstract class ConversationNotificationsRequest
    with _$ConversationNotificationsRequest {
  const factory ConversationNotificationsRequest({
    /// ALL, MENTIONS (answers to one's own messages) or NONE; null for the default
    String? level,

    /// Pause every push until then; null for no pause
    String? mutedUntil,
  }) = _ConversationNotificationsRequest;

  factory ConversationNotificationsRequest.fromJson(
    Map<String, Object?> json,
  ) => _$ConversationNotificationsRequestFromJson(json);
}
