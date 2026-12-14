// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'central_return_request.dart';

part 'forgot_password_request.freezed.dart';
part 'forgot_password_request.g.dart';

/// Forgot password request
@Freezed()
abstract class ForgotPasswordRequest with _$ForgotPasswordRequest {
  const factory ForgotPasswordRequest({
    /// Email address
    required String email,

    /// Only from the main site's sign-in screen opened by a team site: where to go back once the e-mailed link is followed (docs/LEDGER_*.md API-269). Ignored when it names no usable team site.
    CentralReturnRequest? returnTo,
  }) = _ForgotPasswordRequest;

  factory ForgotPasswordRequest.fromJson(Map<String, Object?> json) =>
      _$ForgotPasswordRequestFromJson(json);
}
