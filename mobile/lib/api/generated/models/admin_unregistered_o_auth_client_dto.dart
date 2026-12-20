// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'o_auth_client_kind.dart';

part 'admin_unregistered_o_auth_client_dto.freezed.dart';
part 'admin_unregistered_o_auth_client_dto.g.dart';

/// Admin view of an OAuth application in no table, per domain: no owner
@Freezed()
abstract class AdminUnregisteredOAuthClientDto
    with _$AdminUnregisteredOAuthClientDto {
  const factory AdminUnregisteredOAuthClientDto({
    /// Public client_id
    required String clientId,
    required String name,
    required OAuthClientKind clientKind,

    /// Domain ID (TSID)
    required String domainId,

    /// Domain hostname
    required String domainName,

    /// Members holding a live access through it
    required int authorizedMembers,
    required String lastUsedAt,

    /// METADATA_DOCUMENT only: the host serving its document
    String? clientHost,
  }) = _AdminUnregisteredOAuthClientDto;

  factory AdminUnregisteredOAuthClientDto.fromJson(Map<String, Object?> json) =>
      _$AdminUnregisteredOAuthClientDtoFromJson(json);
}
