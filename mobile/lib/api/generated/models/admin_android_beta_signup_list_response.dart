// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'admin_android_beta_signup_dto.dart';

part 'admin_android_beta_signup_list_response.freezed.dart';
part 'admin_android_beta_signup_list_response.g.dart';

/// Paginated Android beta sign-up list response
@Freezed()
abstract class AdminAndroidBetaSignupListResponse
    with _$AdminAndroidBetaSignupListResponse {
  const factory AdminAndroidBetaSignupListResponse({
    /// Sign-ups, newest first
    required List<AdminAndroidBetaSignupDto> items,

    /// Total number of sign-ups
    required int total,

    /// Current page number
    required int page,

    /// Page size
    required int size,
  }) = _AdminAndroidBetaSignupListResponse;

  factory AdminAndroidBetaSignupListResponse.fromJson(
    Map<String, Object?> json,
  ) => _$AdminAndroidBetaSignupListResponseFromJson(json);
}
