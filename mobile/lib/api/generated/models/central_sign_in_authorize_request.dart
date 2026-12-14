// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'central_sign_in_authorize_request.freezed.dart';
part 'central_sign_in_authorize_request.g.dart';

/// The member confirms signing a team site in
@Freezed()
abstract class CentralSignInAuthorizeRequest
    with _$CentralSignInAuthorizeRequest {
  const factory CentralSignInAuthorizeRequest({
    /// alias:<id>, from the request
    required String clientId,
    required String state,
    required String codeChallenge,

    /// S256
    required String codeChallengeMethod,
  }) = _CentralSignInAuthorizeRequest;

  factory CentralSignInAuthorizeRequest.fromJson(Map<String, Object?> json) =>
      _$CentralSignInAuthorizeRequestFromJson(json);
}
