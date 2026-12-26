// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'conversation_dto.dart';
import 'group_conversation_dto.dart';

part 'ride_conversations_dto.freezed.dart';
part 'ride_conversations_dto.g.dart';

/// The conversations of a ride, for one of its team's members
@Freezed()
abstract class RideConversationsDto with _$RideConversationsDto {
  const factory RideConversationsDto({
    /// Whether the caller may write the first message of the discussion
    required bool canOpenDiscussion,

    /// How many people read the discussion
    required int readerCount,

    /// One per group of the ride
    required List<GroupConversationDto> groups,

    /// The discussion of the whole ride; null until someone writes
    ConversationDto? discussion,
  }) = _RideConversationsDto;

  factory RideConversationsDto.fromJson(Map<String, Object?> json) =>
      _$RideConversationsDtoFromJson(json);
}
