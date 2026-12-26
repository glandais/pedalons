// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/json_web_key_set_dto.dart';
import '../models/o_auth_authorization_request_dto.dart';
import '../models/o_auth_authorize_request.dart';
import '../models/o_auth_authorize_response.dart';
import '../models/o_auth_reauthentication_request.dart';
import '../models/o_auth_reauthentication_response.dart';
import '../models/o_auth_server_metadata.dart';
import '../models/o_auth_token_response.dart';
import '../models/oauth_revoke_request.dart';
import '../models/oauth_token_request.dart';
import '../models/oidc_user_info_response.dart';

part 'o_auth_client.g.dart';

@RestApi()
abstract class OAuthClient {
  factory OAuthClient(Dio dio, {String? baseUrl}) = _OAuthClient;

  /// OAuth 2.0 authorization server metadata.
  ///
  /// The same document as the OpenID Connect one, at the path of RFC 8414.
  @GET('/.well-known/oauth-authorization-server')
  Future<OAuthServerMetadata> oauthAuthorizationServerMetadata();

  /// OpenID Connect discovery document.
  ///
  /// The endpoints, the signing keys and the capabilities of the authorization server of the domain the request names (OpenID Connect Discovery 1.0).
  @GET('/.well-known/openid-configuration')
  Future<OAuthServerMetadata> openidConfiguration();

  /// Approve an OAuth authorization request.
  ///
  /// Called by the site's consent screen once the signed-in user pressed « Autoriser »: mints a single-use authorization code and returns the redirect_uri to send the browser to. Not for applications — they send the browser to /oauth/authorize. Remembers what the member accepted from the application; with remembered=true, approves from that consent without a screen. A body without scope is refused (OAUTH_SCOPE_INVALID). prompt, maxAge and reauthentication are those of the request: what GET checks about the sign-in is checked again, before anything is written, and fails with OAUTH_REAUTHENTICATION_REQUIRED, with prompt=none too.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/oauth/authorize')
  Future<OAuthAuthorizeResponse> oauthAuthorize({
    @Body() required OAuthAuthorizeRequest body,
  });

  /// Read an OAuth authorization request before showing it.
  ///
  /// Called by the consent screens of the site and the app with the query parameters the application put on /oauth/authorize. Answers what to show — the registered name, the return address found among the registered ones, the scopes — and where a refusal sends the browser. An unknown client or an unregistered redirect_uri is an error shown in place: nothing is ever sent to that address (RFC 6749 §4.1.2.1). A malformed request is shown in place too, never redirected: so is a scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one asked for (prompt=login, or max_age gone by) gets OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket (POST /api/oauth/reauthentication), sign in again, then read the request again with it as reauthentication; with prompt=none, the decision sends login_required back instead. The decision says whether to ask the member (ASK), to approve without a screen because they already agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with an error (RETURN_ERROR when they approved this application before, OFFER_RETURN with a card and a click otherwise). Needs a signed-in member, except with prompt=none, which is answered without one (OFFER_RETURN, login_required).
  @GET('/api/oauth/authorize')
  Future<OAuthAuthorizationRequestDto> oauthAuthorizationRequest({
    @Query('client_id') String? clientId,
    @Query('code_challenge') String? codeChallenge,
    @Query('code_challenge_method') String? codeChallengeMethod,
    @Query('max_age') String? maxAge,
    @Query('nonce') String? nonce,
    @Query('prompt') String? prompt,
    @Query('reauthentication') String? reauthentication,
    @Query('redirect_uri') String? redirectUri,
    @Query('resource') List<String>? resource,
    @Query('response_mode') String? responseMode,
    @Query('response_type') String? responseType,
    @Query('scope') String? scope,
    @Query('state') String? state,
  });

  /// The public keys that verify the tokens.
  ///
  /// JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five minutes: a key is published at least twice that before it signs.
  @GET('/api/oauth/jwks')
  Future<JsonWebKeySetDto> oauthJwks();

  /// Take the ticket of a request that asks for a new sign-in.
  ///
  /// Called by the consent screens of the site and the app for a request with prompt=login or max_age, before the person signs in: it records when the request was seen, so that a sign-in made after can be told from an earlier one. Open without a session, so that a person not signed in signs in once. The ticket is bound to the parameters sent and to the site's domain, names nobody and is good for 15 minutes. Neither the client nor its document is read, and nothing is said of them.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/oauth/reauthentication')
  Future<OAuthReauthenticationResponse> oauthReauthentication({
    @Body() required OAuthReauthenticationRequest body,
  });

  /// Revoke an application's access.
  ///
  /// RFC 7009, form-encoded: token is the application's refresh token or access token. Answers 200 with no body whatever the token, so nothing tells whether it was valid. Only the access of an application is ended; a token of the site, the app or a device is left alone. token_type_hint is accepted and ignored. client_id, when sent, must be the application's.
  @FormUrlEncoded()
  @POST('/api/oauth/revoke')
  Future<void> oauthRevoke({
    @Body() required OauthRevokeRequest body,
  });

  /// Exchange an authorization code, or refresh an access token.
  ///
  /// The OAuth 2.0 token endpoint (RFC 6749 §3.2), form-encoded. grant_type=authorization_code takes code, client_id, redirect_uri (both as sent to /oauth/authorize) and code_verifier (PKCE); a code is good once, for five minutes. grant_type=refresh_token takes refresh_token and client_id; the refresh token rotates: keep the one of the answer. Access tokens last 15 minutes, the access ends 90 days after the application was authorized, whatever its use (a refresh token does not extend it): the user must then authorize it again. The user can revoke it earlier from their profile. The response always carries scope, the scopes the access holds. A refresh may send scope, included in what the access holds: else invalid_scope, with nothing rotated; reducing the scope is not supported, the token keeps the scopes of the access. resource (RFC 8707): optional, one value; the access token's aud is then [API, resource]; at the exchange it must be the one sent to /oauth/authorize, at the refresh the access's own; else invalid_target.
  @FormUrlEncoded()
  @POST('/api/oauth/token')
  Future<OAuthTokenResponse> oauthToken({
    @Body() required OauthTokenRequest body,
  });

  /// Identity of the signed-in user, by POST (OpenID Connect Core §5.3.1).
  ///
  /// Same answer as the GET. The access token comes from the Authorization header only: an access_token form field (RFC 6750 §2.2) is not supported and the body is ignored.
  @POST('/api/oauth/userinfo')
  Future<OidcUserInfoResponse> oauthUserinfoPost();

  /// Identity of the signed-in user (OpenID Connect UserInfo).
  ///
  /// Takes the access token as a bearer, which needs the openid scope. Gives sub; with the profile scope name, picture, locale and zoneinfo; with the email scope email and email_verified. Never the platform role or any internal field.
  @GET('/api/oauth/userinfo')
  Future<OidcUserInfoResponse> oauthUserinfo();
}
