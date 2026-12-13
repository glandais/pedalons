// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';

part 'o_auth_client_dto.freezed.dart';
part 'o_auth_client_dto.g.dart';

/// An application the current user declared
@Freezed()
abstract class OAuthClientDto with _$OAuthClientDto {
  const factory OAuthClientDto({
    /// Application ID (TSID), for PUT and DELETE
    required String id,

    /// Public client_id, generated
    required String clientId,
    required String name,

    /// As stored: normalized
    required List<String> redirectUris,
    required String createdAt,
    required String updatedAt,

    /// Members holding a live access through it — a count, never who
    required int authorizedMembers,
  }) = _OAuthClientDto;

  factory OAuthClientDto.fromJson(Map<String, Object?> json) =>
      _$OAuthClientDtoFromJson(json);
}
