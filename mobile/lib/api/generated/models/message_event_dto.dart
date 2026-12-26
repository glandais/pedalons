// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'message_event_dto.freezed.dart';
part 'message_event_dto.g.dart';

/// A conversation changed, or the person read it on another device
@Freezed()
abstract class MessageEventDto with _$MessageEventDto {
  const factory MessageEventDto({
    /// ID (TSID) of the conversation
    required String conversationId,

    /// Number of the change: ask for sinceRev unless you are already there. Absent when only the person's own reading mark moved
    int? rev,
  }) = _MessageEventDto;

  factory MessageEventDto.fromJson(Map<String, Object?> json) =>
      _$MessageEventDtoFromJson(json);
}
