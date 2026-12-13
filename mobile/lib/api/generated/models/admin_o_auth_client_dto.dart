// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';

part 'admin_o_auth_client_dto.freezed.dart';
part 'admin_o_auth_client_dto.g.dart';

/// Admin view of a declared OAuth application, with its owner
@Freezed()
abstract class AdminOAuthClientDto with _$AdminOAuthClientDto {
  const factory AdminOAuthClientDto({
    /// Application ID (TSID)
    required String id,

    /// Public client_id
    required String clientId,
    required String name,
    required List<String> redirectUris,

    /// Domain ID (TSID)
    required String domainId,

    /// Domain hostname
    required String domainName,

    /// Owner ID (TSID)
    required String ownerId,
    required String ownerDisplayName,
    required String ownerEmail,
    required String createdAt,
    required String updatedAt,

    /// Members holding a live access through it
    required int authorizedMembers,
  }) = _AdminOAuthClientDto;

  factory AdminOAuthClientDto.fromJson(Map<String, Object?> json) =>
      _$AdminOAuthClientDtoFromJson(json);
}
