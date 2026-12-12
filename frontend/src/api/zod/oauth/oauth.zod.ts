import * as zod from 'zod'

/**
 * The same document as the OpenID Connect one, at the path of RFC 8414.
 * @summary OAuth 2.0 authorization server metadata
 */
export const OauthAuthorizationServerMetadataResponse = zod
  .object({
    issuer: zod.string().describe("The issuer: the site's URL, the iss of every token"),
    authorization_endpoint: zod.string().describe("The site's consent page"),
    token_endpoint: zod.string().describe('Token endpoint'),
    userinfo_endpoint: zod.string().describe('UserInfo endpoint'),
    jwks_uri: zod.string().describe('The public signing keys'),
    revocation_endpoint: zod.string().describe('Revocation endpoint (RFC 7009)'),
    scopes_supported: zod.array(zod.string()).describe('Scopes'),
    response_types_supported: zod.array(zod.string()).describe('Response types'),
    response_modes_supported: zod.array(zod.string()).describe('Response modes'),
    grant_types_supported: zod.array(zod.string()).describe('Grant types'),
    code_challenge_methods_supported: zod.array(zod.string()).describe('PKCE methods'),
    token_endpoint_auth_methods_supported: zod
      .array(zod.string())
      .describe('Client authentication at the token endpoint'),
    revocation_endpoint_auth_methods_supported: zod
      .array(zod.string())
      .describe('Client authentication at the revocation endpoint'),
    subject_types_supported: zod.array(zod.string()).describe('Subject types'),
    id_token_signing_alg_values_supported: zod
      .array(zod.string())
      .describe('id_token signing algorithms'),
    claims_supported: zod.array(zod.string()).describe('Claims'),
    request_parameter_supported: zod.boolean().describe('Always false'),
    request_uri_parameter_supported: zod.boolean().describe('Always false'),
    claims_parameter_supported: zod.boolean().describe('Always false'),
  })
  .describe('OpenID Connect discovery / OAuth 2.0 authorization server metadata')

/**
 * The endpoints, the signing keys and the capabilities of the authorization server of the domain the request names (OpenID Connect Discovery 1.0).
 * @summary OpenID Connect discovery document
 */
export const OpenidConfigurationResponse = zod
  .object({
    issuer: zod.string().describe("The issuer: the site's URL, the iss of every token"),
    authorization_endpoint: zod.string().describe("The site's consent page"),
    token_endpoint: zod.string().describe('Token endpoint'),
    userinfo_endpoint: zod.string().describe('UserInfo endpoint'),
    jwks_uri: zod.string().describe('The public signing keys'),
    revocation_endpoint: zod.string().describe('Revocation endpoint (RFC 7009)'),
    scopes_supported: zod.array(zod.string()).describe('Scopes'),
    response_types_supported: zod.array(zod.string()).describe('Response types'),
    response_modes_supported: zod.array(zod.string()).describe('Response modes'),
    grant_types_supported: zod.array(zod.string()).describe('Grant types'),
    code_challenge_methods_supported: zod.array(zod.string()).describe('PKCE methods'),
    token_endpoint_auth_methods_supported: zod
      .array(zod.string())
      .describe('Client authentication at the token endpoint'),
    revocation_endpoint_auth_methods_supported: zod
      .array(zod.string())
      .describe('Client authentication at the revocation endpoint'),
    subject_types_supported: zod.array(zod.string()).describe('Subject types'),
    id_token_signing_alg_values_supported: zod
      .array(zod.string())
      .describe('id_token signing algorithms'),
    claims_supported: zod.array(zod.string()).describe('Claims'),
    request_parameter_supported: zod.boolean().describe('Always false'),
    request_uri_parameter_supported: zod.boolean().describe('Always false'),
    claims_parameter_supported: zod.boolean().describe('Always false'),
  })
  .describe('OpenID Connect discovery / OAuth 2.0 authorization server metadata')

/**
 * Called by the site's consent screen once the signed-in user pressed « Autoriser »: mints a single-use authorization code and returns the redirect_uri to send the browser to. Not for applications — they send the browser to /oauth/authorize.
 * @summary Approve an OAuth authorization request
 */
export const oauthAuthorizeBodyClientIdMax = 40

export const oauthAuthorizeBodyClientIdRegExp = new RegExp('\\S')
export const oauthAuthorizeBodyRedirectUriMax = 2000

export const oauthAuthorizeBodyRedirectUriRegExp = new RegExp('\\S')
export const oauthAuthorizeBodyCodeChallengeRegExp = new RegExp('^[A-Za-z0-9_-]{43}$')
export const oauthAuthorizeBodyCodeChallengeMethodRegExp = new RegExp('^S256$')
export const oauthAuthorizeBodyStateMax = 500

export const oauthAuthorizeBodyScopeMax = 500

export const oauthAuthorizeBodyNonceMax = 500

export const OauthAuthorizeBody = zod
  .object({
    clientId: zod
      .string()
      .max(oauthAuthorizeBodyClientIdMax)
      .regex(oauthAuthorizeBodyClientIdRegExp)
      .describe(
        'The name the application gave itself (client_id). Free text: applications are not registered.'
      ),
    redirectUri: zod
      .string()
      .max(oauthAuthorizeBodyRedirectUriMax)
      .regex(oauthAuthorizeBodyRedirectUriRegExp)
      .describe(
        'Where the code is sent (redirect_uri): any absolute URL or deep link, without a fragment. Not checked against anything.'
      ),
    codeChallenge: zod
      .string()
      .regex(oauthAuthorizeBodyCodeChallengeRegExp)
      .describe('PKCE challenge (code_challenge): BASE64URL(SHA-256(code_verifier))'),
    codeChallengeMethod: zod
      .string()
      .regex(oauthAuthorizeBodyCodeChallengeMethodRegExp)
      .describe('PKCE method (code_challenge_method): S256 only'),
    state: zod
      .string()
      .max(oauthAuthorizeBodyStateMax)
      .optional()
      .describe('Opaque value given back to the application with the code (state)'),
    confirmed: zod
      .boolean()
      .describe(
        'Must be true: the user explicitly confirmed, on a screen naming the application and where the code goes'
      ),
    scope: zod
      .string()
      .max(oauthAuthorizeBodyScopeMax)
      .optional()
      .describe(
        'Space-separated scopes (scope): openid, profile, email. Others are ignored. With openid, the exchange also returns an id_token.'
      ),
    nonce: zod
      .string()
      .max(oauthAuthorizeBodyNonceMax)
      .optional()
      .describe('Value copied into the id_token (nonce); only with the openid scope'),
  })
  .describe('Approval of an OAuth 2.0 authorization request by the signed-in user')

export const OauthAuthorizeResponse = zod
  .object({
    redirectUri: zod
      .string()
      .describe("The application's redirect_uri, carrying the authorization code and the state"),
  })
  .describe('Where the site sends the browser once an OAuth 2.0 request is approved')

/**
 * JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five minutes: a key is published at least twice that before it signs.
 * @summary The public keys that verify the tokens
 */
export const OauthJwksResponse = zod
  .object({
    keys: zod
      .array(
        zod
          .object({
            kty: zod.string().describe('Key type, always RSA'),
            use: zod.string().describe('Use, always sig'),
            alg: zod.string().describe('Algorithm, always RS256'),
            kid: zod
              .string()
              .describe('Key id: the RFC 7638 thumbprint, the kid of the tokens it signed'),
            n: zod.string().describe('RSA modulus, base64url'),
            e: zod.string().describe('RSA public exponent, base64url'),
          })
          .describe('A public signing key (RFC 7517)')
      )
      .describe('The public keys: the current one, then those still accepted'),
  })
  .describe('JSON Web Key Set: the public keys that verify the tokens')

/**
 * RFC 7009, form-encoded: token is the application's refresh token or access token. Answers 200 with no body whatever the token, so nothing tells whether it was valid. Only the access of an application is ended; a token of the site, the app or a device is left alone. token_type_hint is accepted and ignored. client_id, when sent, must be the application's.
 * @summary Revoke an application's access
 */
export const OauthRevokeBody = zod.object({
  token: zod.string().optional(),
  token_type_hint: zod.string().optional(),
  client_id: zod.string().optional(),
})

export const OauthRevokeResponse = zod.unknown()

/**
 * The OAuth 2.0 token endpoint (RFC 6749 §3.2), form-encoded. grant_type=authorization_code takes code, client_id, redirect_uri (both as sent to /oauth/authorize) and code_verifier (PKCE); a code is good once, for five minutes. grant_type=refresh_token takes refresh_token, which rotates: keep the one of the answer. Access tokens last 15 minutes, the access ends 90 days after the application was authorized, whatever its use (a refresh token does not extend it): the user must then authorize it again. The user can revoke it earlier from their profile.
 * @summary Exchange an authorization code, or refresh an access token
 */
export const OauthTokenBody = zod.object({
  grant_type: zod.string().optional(),
  code: zod.string().optional(),
  client_id: zod.string().optional(),
  redirect_uri: zod.string().optional(),
  code_verifier: zod.string().optional(),
  refresh_token: zod.string().optional(),
})

export const OauthTokenResponse = zod
  .object({
    access_token: zod
      .string()
      .describe('Access token, sent as « Authorization: Bearer … » on every API call'),
    token_type: zod.string().describe("Always 'Bearer'"),
    expires_in: zod.int().describe('Lifetime of the access token, in seconds'),
    refresh_token: zod
      .string()
      .optional()
      .describe(
        'Refresh token, to keep in place of the one presented: it rotates at every refresh. Absent when the refresh came within the grace of a rotation made by another one — keep the token already held.'
      ),
    id_token: zod
      .string()
      .optional()
      .describe(
        'OpenID Connect ID token (JWT signed with a key of the JWKS). Only when the authorization asked for the openid scope, at the code exchange. It proves who signed in; it does not open the API.'
      ),
    scope: zod
      .string()
      .optional()
      .describe('The scopes granted, when the authorization asked for openid'),
  })
  .describe('OAuth 2.0 token response (RFC 6749 §5.1)')

/**
 * Takes the access token as a bearer. Gives sub, name, email, email_verified, picture, locale and zoneinfo, whatever scope was asked; never the platform role or any internal field.
 * @summary Identity of the signed-in user (OpenID Connect UserInfo)
 */
export const OauthUserinfoResponse = zod
  .object({
    sub: zod.string().describe("The person's id: the sub of the id_token"),
    name: zod.string().describe('Display name'),
    email: zod.string().describe('E-mail address'),
    email_verified: zod.boolean().describe('Whether the e-mail address was verified'),
    picture: zod.string().optional().describe('Absolute URL of the avatar; absent without one'),
    locale: zod.string().optional().describe('BCP-47 language tag; absent when not chosen'),
    zoneinfo: zod.string().optional().describe('IANA time zone; absent when not chosen'),
  })
  .describe('OpenID Connect UserInfo claims of the signed-in user')
