// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'admin_unregistered_o_auth_client_revoke_request.freezed.dart';
part 'admin_unregistered_o_auth_client_revoke_request.g.dart';

/// The application in no table whose accesses are cut, in one domain
@Freezed()
abstract class AdminUnregisteredOAuthClientRevokeRequest
    with _$AdminUnregisteredOAuthClientRevokeRequest {
  const factory AdminUnregisteredOAuthClientRevokeRequest({
    /// Domain ID (TSID)
    required String domainId,

    /// The client_id, which holds a colon
    required String clientId,
  }) = _AdminUnregisteredOAuthClientRevokeRequest;

  factory AdminUnregisteredOAuthClientRevokeRequest.fromJson(
    Map<String, Object?> json,
  ) => _$AdminUnregisteredOAuthClientRevokeRequestFromJson(json);
}
