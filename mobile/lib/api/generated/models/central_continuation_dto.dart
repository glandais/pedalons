// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'central_continuation_dto.freezed.dart';
part 'central_continuation_dto.g.dart';

/// Where to continue on a team site after an activation or a password reset
@Freezed()
abstract class CentralContinuationDto with _$CentralContinuationDto {
  const factory CentralContinuationDto({
    /// The team site's name
    required String siteName,

    /// Open it to sign the team site in
    required String url,
  }) = _CentralContinuationDto;

  factory CentralContinuationDto.fromJson(Map<String, Object?> json) =>
      _$CentralContinuationDtoFromJson(json);
}
