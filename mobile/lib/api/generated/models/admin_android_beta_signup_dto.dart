// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';

part 'admin_android_beta_signup_dto.freezed.dart';
part 'admin_android_beta_signup_dto.g.dart';

/// Admin view of an Android beta sign-up, with its member
@Freezed()
abstract class AdminAndroidBetaSignupDto with _$AdminAndroidBetaSignupDto {
  const factory AdminAndroidBetaSignupDto({
    /// Sign-up ID (TSID)
    required String id,

    /// Member ID (TSID)
    required String userId,
    required String displayName,
    required String email,

    /// Domain hostname
    required String domainName,
    required String createdAt,

    /// When an admin ticked the member as added to the testers' Google group
    String? groupAddedAt,

    /// When the store link is to be mailed; absent when none is owed
    String? linkDueAt,

    /// The last time the store link was mailed
    String? linkSentAt,
  }) = _AdminAndroidBetaSignupDto;

  factory AdminAndroidBetaSignupDto.fromJson(Map<String, Object?> json) =>
      _$AdminAndroidBetaSignupDtoFromJson(json);
}
