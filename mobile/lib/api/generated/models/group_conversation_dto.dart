// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'conversation_dto.dart';

part 'group_conversation_dto.freezed.dart';
part 'group_conversation_dto.g.dart';

/// The channel of a group of a ride
@Freezed()
abstract class GroupConversationDto with _$GroupConversationDto {
  const factory GroupConversationDto({
    /// ID (TSID) of the group
    required String groupId,

    /// Whether the caller reads the group's channel. False says nothing of whether there is one: registering to the group is what opens it
    required bool readable,

    /// Whether the caller may open the channel: the captain, an organizer
    required bool canOpen,

    /// The channel; null when not opened, or not readable
    ConversationDto? conversation,

    /// How many people read or would read it; null if not readable
    int? readerCount,
  }) = _GroupConversationDto;

  factory GroupConversationDto.fromJson(Map<String, Object?> json) =>
      _$GroupConversationDtoFromJson(json);
}
