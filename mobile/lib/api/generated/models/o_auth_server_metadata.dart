// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'o_auth_server_metadata.freezed.dart';
part 'o_auth_server_metadata.g.dart';

/// OpenID Connect discovery / OAuth 2.0 authorization server metadata
@Freezed()
abstract class OAuthServerMetadata with _$OAuthServerMetadata {
  const factory OAuthServerMetadata({
    /// The issuer: the site's URL, the iss of every token
    required String issuer,

    /// The site's consent page
    @JsonKey(name: 'authorization_endpoint')
    required String authorizationEndpoint,

    /// Token endpoint
    @JsonKey(name: 'token_endpoint') required String tokenEndpoint,

    /// UserInfo endpoint
    @JsonKey(name: 'userinfo_endpoint') required String userinfoEndpoint,

    /// The public signing keys
    @JsonKey(name: 'jwks_uri') required String jwksUri,

    /// Revocation endpoint (RFC 7009)
    @JsonKey(name: 'revocation_endpoint') required String revocationEndpoint,

    /// The seven scopes: openid, profile, email, read, participate, content, team_admin
    @JsonKey(name: 'scopes_supported') required List<String> scopesSupported,

    /// The prompt values handled: none, login and consent
    @JsonKey(name: 'prompt_values_supported')
    required List<String> promptValuesSupported,

    /// Response types
    @JsonKey(name: 'response_types_supported')
    required List<String> responseTypesSupported,

    /// Response modes
    @JsonKey(name: 'response_modes_supported')
    required List<String> responseModesSupported,

    /// Grant types
    @JsonKey(name: 'grant_types_supported')
    required List<String> grantTypesSupported,

    /// PKCE methods
    @JsonKey(name: 'code_challenge_methods_supported')
    required List<String> codeChallengeMethodsSupported,

    /// Client authentication at the token endpoint
    @JsonKey(name: 'token_endpoint_auth_methods_supported')
    required List<String> tokenEndpointAuthMethodsSupported,

    /// Client authentication at the revocation endpoint
    @JsonKey(name: 'revocation_endpoint_auth_methods_supported')
    required List<String> revocationEndpointAuthMethodsSupported,

    /// Subject types
    @JsonKey(name: 'subject_types_supported')
    required List<String> subjectTypesSupported,

    /// id_token signing algorithms
    @JsonKey(name: 'id_token_signing_alg_values_supported')
    required List<String> idTokenSigningAlgValuesSupported,

    /// Claims
    @JsonKey(name: 'claims_supported') required List<String> claimsSupported,

    /// Always false
    @JsonKey(name: 'request_parameter_supported')
    required bool requestParameterSupported,

    /// Always false
    @JsonKey(name: 'request_uri_parameter_supported')
    required bool requestUriParameterSupported,

    /// Always false
    @JsonKey(name: 'claims_parameter_supported')
    required bool claimsParameterSupported,

    /// Always true: the response carries iss (RFC 9207)
    @JsonKey(name: 'authorization_response_iss_parameter_supported')
    required bool authorizationResponseIssParameterSupported,

    /// Whether a client_id may be the https URL of its metadata document (draft-ietf-oauth-client-id-metadata-document)
    @JsonKey(name: 'client_id_metadata_document_supported')
    required bool clientIdMetadataDocumentSupported,
  }) = _OAuthServerMetadata;

  factory OAuthServerMetadata.fromJson(Map<String, Object?> json) =>
      _$OAuthServerMetadataFromJson(json);
}
