// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'o_auth_authorize_request.freezed.dart';
part 'o_auth_authorize_request.g.dart';

/// Approval of an OAuth 2.0 authorization request by the signed-in user
@Freezed()
abstract class OAuthAuthorizeRequest with _$OAuthAuthorizeRequest {
  const factory OAuthAuthorizeRequest({
    /// The client_id of an application declared in Profile > Devices and services > My applications
    required String clientId,

    /// Where the code is sent (redirect_uri): one of the application's registered return addresses, exactly; any port for a loopback one
    required String redirectUri,

    /// PKCE challenge (code_challenge): BASE64URL(SHA-256(code_verifier))
    required String codeChallenge,

    /// PKCE method (code_challenge_method): S256 only
    required String codeChallengeMethod,

    /// Must be true: the user confirmed, on this screen or, with remembered, on an earlier one that named the application, where the code goes and its scopes
    required bool confirmed,

    /// Opaque value given back to the application with the code (state)
    String? state,

    /// Space-separated scopes (scope): openid, profile, email, read, participate, content, team_admin, case sensitive. Must be sent, as on /oauth/authorize: absent, empty or unknown is refused with OAUTH_SCOPE_INVALID. With openid, the exchange also returns an id_token.
    String? scope,

    /// Value copied into the id_token (nonce); only with the openid scope
    String? nonce,

    /// True to approve without the consent screen (the decision ISSUE of GET /api/oauth/authorize): the server checks the member's remembered consent covers the scopes and that the return address is a plain https one, else OAUTH_CONSENT_REQUIRED. Absent or false: the member pressed « Autoriser », and the consent is remembered.
    bool? remembered,

    /// The resource (RFC 8707) the access token is for, as sent to /oauth/authorize; one value at most, among the resources the server knows, else OAUTH_TARGET_INVALID
    String? resource,

    /// prompt of the request, as sent to /oauth/authorize: checked again here (login asks for a new sign-in)
    String? prompt,

    /// max_age of the request, as sent to /oauth/authorize, one to ten digits: checked again here
    String? maxAge,

    /// The ticket of POST /api/oauth/reauthentication, taken before the new sign-in; without what the request asks for, OAUTH_REAUTHENTICATION_REQUIRED
    String? reauthentication,
  }) = _OAuthAuthorizeRequest;

  factory OAuthAuthorizeRequest.fromJson(Map<String, Object?> json) =>
      _$OAuthAuthorizeRequestFromJson(json);
}
