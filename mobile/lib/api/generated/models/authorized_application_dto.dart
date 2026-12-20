// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'o_auth_client_kind.dart';
import 'o_auth_scope.dart';

part 'authorized_application_dto.freezed.dart';
part 'authorized_application_dto.g.dart';

/// An application the current user authorized, and what they gave it
@Freezed()
abstract class AuthorizedApplicationDto with _$AuthorizedApplicationDto {
  const factory AuthorizedApplicationDto({
    /// Public client_id of the application
    required String clientId,

    /// The name its owner registered, not verified by the platform; the client_id for an application deleted and not swept yet
    required String applicationName,

    /// What the user accepted, in the canonical order; without a remembered consent, the union of what its live accesses hold
    required List<OAuthScope> scopes,

    /// Whether a consent is remembered: false for an access opened before the scopes existed or by an app 1.0.0 to 1.3.5, which will ask again
    required bool remembered,

    /// The first consent, else the oldest live access of the application
    required String authorizedAt,

    /// Live accesses of this application for this user
    required int activeSessions,

    /// REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted
    required String clientKind,

    /// The most recent use of the consent or of a live access
    String? lastUsedAt,

    /// METADATA_DOCUMENT only: the host serving the document describing the application
    String? clientHost,
  }) = _AuthorizedApplicationDto;

  factory AuthorizedApplicationDto.fromJson(Map<String, Object?> json) =>
      _$AuthorizedApplicationDtoFromJson(json);
}
