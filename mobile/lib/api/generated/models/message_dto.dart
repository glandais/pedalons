// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'message_kind.dart';
import 'message_mask.dart';
import 'public_user_dto.dart';
import 'uuid.dart';

part 'message_dto.freezed.dart';
part 'message_dto.g.dart';

/// A message of a conversation, as this reader gets it
@Freezed()
abstract class MessageDto with _$MessageDto {
  const factory MessageDto({
    /// Message ID (TSID)
    required String id,

    /// Its place in the conversation, without a gap
    required int seq,

    /// Number of its last change
    required int rev,

    /// What it is
    required String kind,

    /// When it was sent
    required String createdAt,

    /// Who wrote it; null for a line of the site itself
    PublicUserDto? author,

    /// The id its author's device drew for it; to its author only
    String? clientId,

    /// Its text, plain; null when mask says why it is not shown
    String? text,

    /// Place of the message it answers
    int? replyToSeq,

    /// When its author last corrected it
    String? editedAt,

    /// Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked
    String? mask,
  }) = _MessageDto;

  factory MessageDto.fromJson(Map<String, Object?> json) =>
      _$MessageDtoFromJson(json);
}
