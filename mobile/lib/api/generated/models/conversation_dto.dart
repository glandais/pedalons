// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'conversation_notify_level.dart';
import 'conversation_read_policy.dart';
import 'conversation_state.dart';
import 'instant.dart';
import 'message_dto.dart';

part 'conversation_dto.freezed.dart';
part 'conversation_dto.g.dart';

/// A conversation the caller reads, and where they are in it
@Freezed()
abstract class ConversationDto with _$ConversationDto {
  const factory ConversationDto({
    /// Conversation ID (TSID)
    required String id,

    /// Slug of its team
    required String teamSlug,

    /// Name of its team
    required String teamName,

    /// Slug of the ride it is about
    required String rideSlug,

    /// Name of the ride it is about
    required String rideName,

    /// When that ride leaves
    required String rideDateTime,

    /// Who reads it: TEAM, everybody in it; REGISTERED, the group's people
    required String audience,

    /// OPEN, or closed by an organizer
    required String state,

    /// Whether the caller writes in it: false once closed, or 30 days after the ride
    required bool canWrite,

    /// Whether the caller closes it and deletes anyone's message
    required bool canModerate,

    /// Place of the last message
    required int lastSeq,

    /// Number of the last change, for sinceRev
    required int lastRev,

    /// Place of the last message the caller read
    required int lastReadSeq,

    /// How many messages they have not read
    required int unread,

    /// Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot
    required bool followed,

    /// What is pushed to them, their choice or the default
    required String notifyLevel,

    /// ID (TSID) of the ride's group; null for the whole ride
    String? groupId,

    /// Name of that group; null for the whole ride, or a deleted group
    String? groupName,

    /// How many people read it, the caller included; absent from a list
    int? readerCount,

    /// Until when they paused the pushes of this conversation
    String? mutedUntil,

    /// When the last message was sent
    String? lastMessageAt,

    /// The last message; absent outside a list
    MessageDto? lastMessage,
  }) = _ConversationDto;

  factory ConversationDto.fromJson(Map<String, Object?> json) =>
      _$ConversationDtoFromJson(json);
}
