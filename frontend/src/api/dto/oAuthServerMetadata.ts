/**
 * OpenID Connect discovery / OAuth 2.0 authorization server metadata
 */
export interface OAuthServerMetadata {
  /** The issuer: the site's URL, the iss of every token */
  issuer: string
  /** The site's consent page */
  authorization_endpoint: string
  /** Token endpoint */
  token_endpoint: string
  /** UserInfo endpoint */
  userinfo_endpoint: string
  /** The public signing keys */
  jwks_uri: string
  /** Revocation endpoint (RFC 7009) */
  revocation_endpoint: string
  /** The seven scopes: openid, profile, email, read, participate, content, team_admin */
  scopes_supported: string[]
  /** The prompt values handled: none, login and consent */
  prompt_values_supported: string[]
  /** Response types */
  response_types_supported: string[]
  /** Response modes */
  response_modes_supported: string[]
  /** Grant types */
  grant_types_supported: string[]
  /** PKCE methods */
  code_challenge_methods_supported: string[]
  /** Client authentication at the token endpoint */
  token_endpoint_auth_methods_supported: string[]
  /** Client authentication at the revocation endpoint */
  revocation_endpoint_auth_methods_supported: string[]
  /** Subject types */
  subject_types_supported: string[]
  /** id_token signing algorithms */
  id_token_signing_alg_values_supported: string[]
  /** Claims */
  claims_supported: string[]
  /** Always false */
  request_parameter_supported: boolean
  /** Always false */
  request_uri_parameter_supported: boolean
  /** Always false */
  claims_parameter_supported: boolean
  /** Always true: the response carries iss (RFC 9207) */
  authorization_response_iss_parameter_supported: boolean
  /** Whether a client_id may be the https URL of its metadata document (draft-ietf-oauth-client-id-metadata-document) */
  client_id_metadata_document_supported: boolean
}
