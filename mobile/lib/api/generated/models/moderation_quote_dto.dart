// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';

part 'moderation_quote_dto.freezed.dart';
part 'moderation_quote_dto.g.dart';

/// One message of what a report of a message quotes
@Freezed()
abstract class ModerationQuoteDto with _$ModerationQuoteDto {
  const factory ModerationQuoteDto({
    /// Name of its author when it was reported
    required String authorName,

    /// When it was sent
    required String sentAt,

    /// Whether it is the reported one
    required bool reported,

    /// Its text; null when the reporter did not see it (deleted, hidden)
    String? text,
  }) = _ModerationQuoteDto;

  factory ModerationQuoteDto.fromJson(Map<String, Object?> json) =>
      _$ModerationQuoteDtoFromJson(json);
}
