// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'android_beta_dto.freezed.dart';
part 'android_beta_dto.g.dart';

/// Where the current user stands with the Android app's closed test
@Freezed()
abstract class AndroidBetaDto with _$AndroidBetaDto {
  const factory AndroidBetaDto({
    /// Whether they asked to join it
    required bool signedUp,

    /// Whether the Play Store link was sent to them by e-mail
    required bool linkSent,
  }) = _AndroidBetaDto;

  factory AndroidBetaDto.fromJson(Map<String, Object?> json) =>
      _$AndroidBetaDtoFromJson(json);
}
