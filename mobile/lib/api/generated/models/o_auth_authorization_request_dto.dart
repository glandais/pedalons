// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'o_auth_authorize_decision.dart';
import 'o_auth_client_kind.dart';
import 'o_auth_redirect_kind.dart';
import 'o_auth_scope.dart';

part 'o_auth_authorization_request_dto.freezed.dart';
part 'o_auth_authorization_request_dto.g.dart';

/// What the consent screen shows, read from a validated authorization request
@Freezed()
abstract class OAuthAuthorizationRequestDto
    with _$OAuthAuthorizationRequestDto {
  const factory OAuthAuthorizationRequestDto({
    /// The application's public client_id
    required String clientId,

    /// The name its owner registered — not verified by the platform
    required String applicationName,

    /// The redirect_uri as sent, found among the registered ones
    required String redirectUri,

    /// The kind of the registered address it matched
    required String redirectKind,

    /// The scopes the application asks for, closed under the ladder read < participate < content < team_admin (asking for content gives read, participate and content), in the canonical order (docs/LEDGER_*.md API-270)
    required List<OAuthScope> scopes,

    /// Where « Refuser » sends the browser: redirect_uri with error=access_denied, state and iss (RFC 9207)
    required String denyRedirectUri,

    /// The scopes the member never accepted from this application: all of them without a remembered consent, else those the consent lacks. The screen marks them « new » when they are not all of scopes.
    required List<OAuthScope> newScopes,

    /// What to do: ASK shows the consent screen; ISSUE approves without a screen (POST /api/oauth/authorize with remembered=true); RETURN_ERROR sends the browser to errorRedirectUri without a click; OFFER_RETURN offers a card and a click to it, never an automatic redirect.
    required String decision,

    /// REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted
    required String clientKind,

    /// Whether approving remembers the consent, so that the screen does not come back: only a declared application towards a plain https address
    required bool remembersConsent,

    /// redirect_uri with the error of prompt=none (login_required or consent_required), state and iss. Present with RETURN_ERROR and OFFER_RETURN, and as the fallback of ISSUE under prompt=none.
    String? errorRedirectUri,

    /// METADATA_DOCUMENT only: the host serving the document, the only guarantee of the name
    String? clientHost,

    /// The host the code goes to, for an http or https address; null for a private scheme
    String? redirectHost,
  }) = _OAuthAuthorizationRequestDto;

  factory OAuthAuthorizationRequestDto.fromJson(Map<String, Object?> json) =>
      _$OAuthAuthorizationRequestDtoFromJson(json);
}
