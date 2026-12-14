// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'central_return_request.dart';

part 'register_request.freezed.dart';
part 'register_request.g.dart';

/// User registration request
@Freezed()
abstract class RegisterRequest with _$RegisterRequest {
  const factory RegisterRequest({
    /// Email address
    required String email,

    /// Display name
    required String displayName,

    /// The member accepted the terms of service. Required, and must be true: the sign-up form asks for it with a checkbox.
    required bool acceptTerms,

    /// Only from the main site's sign-in screen opened by a team site: where to go back once the e-mailed link is followed (docs/LEDGER_*.md API-269). Ignored when it names no usable team site.
    CentralReturnRequest? returnTo,
  }) = _RegisterRequest;

  factory RegisterRequest.fromJson(Map<String, Object?> json) =>
      _$RegisterRequestFromJson(json);
}
