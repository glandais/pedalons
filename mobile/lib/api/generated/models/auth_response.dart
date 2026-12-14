// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'central_continuation_dto.dart';
import 'user_dto.dart';

part 'auth_response.freezed.dart';
part 'auth_response.g.dart';

/// Authentication response
@Freezed()
abstract class AuthResponse with _$AuthResponse {
  const factory AuthResponse({
    /// JWT access token
    String? accessToken,

    /// Token expiry in seconds
    int? expiresIn,

    /// Authenticated user
    UserDto? user,

    /// Refresh token, for mobile clients; absent when the request comes from a browser (it sent an Origin header), which has the HttpOnly cookie. On a refresh, the rotated token — absent when the refresh came within the grace of a rotation made by another one, whose token stands.
    String? refreshToken,

    /// After an activation or a password reset started on a team site: where to continue. Absent otherwise (docs/LEDGER_*.md API-269).
    CentralContinuationDto? continueTo,
  }) = _AuthResponse;

  factory AuthResponse.fromJson(Map<String, Object?> json) =>
      _$AuthResponseFromJson(json);
}
