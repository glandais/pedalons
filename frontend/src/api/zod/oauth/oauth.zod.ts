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
    scopes_supported: zod
      .array(zod.string())
      .describe('The seven scopes: openid, profile, email, read, participate, content, team_admin'),
    prompt_values_supported: zod
      .array(zod.string())
      .describe('The prompt values handled: none, login and consent'),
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
    authorization_response_iss_parameter_supported: zod
      .boolean()
      .describe('Always true: the response carries iss (RFC 9207)'),
    client_id_metadata_document_supported: zod
      .boolean()
      .describe(
        'Whether a client_id may be the https URL of its metadata document (draft-ietf-oauth-client-id-metadata-document)'
      ),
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
    scopes_supported: zod
      .array(zod.string())
      .describe('The seven scopes: openid, profile, email, read, participate, content, team_admin'),
    prompt_values_supported: zod
      .array(zod.string())
      .describe('The prompt values handled: none, login and consent'),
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
    authorization_response_iss_parameter_supported: zod
      .boolean()
      .describe('Always true: the response carries iss (RFC 9207)'),
    client_id_metadata_document_supported: zod
      .boolean()
      .describe(
        'Whether a client_id may be the https URL of its metadata document (draft-ietf-oauth-client-id-metadata-document)'
      ),
  })
  .describe('OpenID Connect discovery / OAuth 2.0 authorization server metadata')

/**
 * Called by the site's consent screen once the signed-in user pressed « Autoriser »: mints a single-use authorization code and returns the redirect_uri to send the browser to. Not for applications — they send the browser to /oauth/authorize. Remembers what the member accepted from the application; with remembered=true, approves from that consent without a screen. A body without scope is refused (OAUTH_SCOPE_INVALID). prompt, maxAge and reauthentication are those of the request: what GET checks about the sign-in is checked again, before anything is written, and fails with OAUTH_REAUTHENTICATION_REQUIRED, with prompt=none too.
 * @summary Approve an OAuth authorization request
 */
export const oauthAuthorizeBodyClientIdMax = 255

export const oauthAuthorizeBodyClientIdRegExp = new RegExp('\\S')
export const oauthAuthorizeBodyRedirectUriMax = 2000

export const oauthAuthorizeBodyRedirectUriRegExp = new RegExp('\\S')
export const oauthAuthorizeBodyCodeChallengeRegExp = new RegExp('^[A-Za-z0-9_-]{43}$')
export const oauthAuthorizeBodyCodeChallengeMethodRegExp = new RegExp('^S256$')
export const oauthAuthorizeBodyStateMax = 500

export const oauthAuthorizeBodyScopeMax = 500

export const oauthAuthorizeBodyNonceMax = 500

export const oauthAuthorizeBodyResourceMax = 300

export const oauthAuthorizeBodyPromptMax = 500

export const oauthAuthorizeBodyMaxAgeMax = 500

export const oauthAuthorizeBodyReauthenticationMax = 2000

export const OauthAuthorizeBody = zod
  .object({
    clientId: zod
      .string()
      .max(oauthAuthorizeBodyClientIdMax)
      .regex(oauthAuthorizeBodyClientIdRegExp)
      .describe(
        'The client_id of an application declared in Profile > Devices and services > My applications'
      ),
    redirectUri: zod
      .string()
      .max(oauthAuthorizeBodyRedirectUriMax)
      .regex(oauthAuthorizeBodyRedirectUriRegExp)
      .describe(
        "Where the code is sent (redirect_uri): one of the application's registered return addresses, exactly; any port for a loopback one"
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
        'Must be true: the user confirmed, on this screen or, with remembered, on an earlier one that named the application, where the code goes and its scopes'
      ),
    scope: zod
      .string()
      .max(oauthAuthorizeBodyScopeMax)
      .optional()
      .describe(
        'Space-separated scopes (scope): openid, profile, email, read, participate, content, team_admin, case sensitive. Must be sent, as on /oauth/authorize: absent, empty or unknown is refused with OAUTH_SCOPE_INVALID. With openid, the exchange also returns an id_token.'
      ),
    nonce: zod
      .string()
      .max(oauthAuthorizeBodyNonceMax)
      .optional()
      .describe('Value copied into the id_token (nonce); only with the openid scope'),
    remembered: zod
      .boolean()
      .optional()
      .describe(
        "True to approve without the consent screen (the decision ISSUE of GET /api/oauth/authorize): the server checks the member's remembered consent covers the scopes and that the return address is a plain https one, else OAUTH_CONSENT_REQUIRED. Absent or false: the member pressed « Autoriser », and the consent is remembered."
      ),
    resource: zod
      .string()
      .max(oauthAuthorizeBodyResourceMax)
      .optional()
      .describe(
        'The resource (RFC 8707) the access token is for, as sent to /oauth/authorize; one value at most, among the resources the server knows, else OAUTH_TARGET_INVALID'
      ),
    prompt: zod
      .string()
      .max(oauthAuthorizeBodyPromptMax)
      .optional()
      .describe(
        'prompt of the request, as sent to /oauth/authorize: checked again here (login asks for a new sign-in)'
      ),
    maxAge: zod
      .string()
      .max(oauthAuthorizeBodyMaxAgeMax)
      .optional()
      .describe(
        'max_age of the request, as sent to /oauth/authorize, one to ten digits: checked again here'
      ),
    reauthentication: zod
      .string()
      .max(oauthAuthorizeBodyReauthenticationMax)
      .optional()
      .describe(
        'The ticket of POST /api/oauth/reauthentication, taken before the new sign-in; without what the request asks for, OAUTH_REAUTHENTICATION_REQUIRED'
      ),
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
 * Called by the consent screens of the site and the app with the query parameters the application put on /oauth/authorize. Answers what to show — the registered name, the return address found among the registered ones, the scopes — and where a refusal sends the browser. An unknown client or an unregistered redirect_uri is an error shown in place: nothing is ever sent to that address (RFC 6749 §4.1.2.1). A malformed request is shown in place too, never redirected: so is a scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one asked for (prompt=login, or max_age gone by) gets OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket (POST /api/oauth/reauthentication), sign in again, then read the request again with it as reauthentication; with prompt=none, the decision sends login_required back instead. The decision says whether to ask the member (ASK), to approve without a screen because they already agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with an error (RETURN_ERROR when they approved this application before, OFFER_RETURN with a card and a click otherwise). Needs a signed-in member, except with prompt=none, which is answered without one (OFFER_RETURN, login_required).
 * @summary Read an OAuth authorization request before showing it
 */
export const OauthAuthorizationRequestQueryParams = zod.object({
  client_id: zod.string().optional(),
  code_challenge: zod.string().optional(),
  code_challenge_method: zod.string().optional(),
  max_age: zod.string().optional(),
  nonce: zod.string().optional(),
  prompt: zod.string().optional(),
  reauthentication: zod.string().optional(),
  redirect_uri: zod.string().optional(),
  resource: zod.array(zod.string()).optional(),
  response_mode: zod.string().optional(),
  response_type: zod.string().optional(),
  scope: zod.string().optional(),
  state: zod.string().optional(),
})

export const OauthAuthorizationRequestResponse = zod
  .object({
    clientId: zod.string().describe("The application's public client_id"),
    applicationName: zod
      .string()
      .describe('The name its owner registered — not verified by the platform'),
    redirectUri: zod.string().describe('The redirect_uri as sent, found among the registered ones'),
    redirectKind: zod
      .enum(['HTTPS', 'LOOPBACK', 'PRIVATE_SCHEME'])
      .describe('The kind of the registered address it matched'),
    scopes: zod
      .array(
        zod.enum(['OPENID', 'PROFILE', 'EMAIL', 'READ', 'PARTICIPATE', 'CONTENT', 'TEAM_ADMIN'])
      )
      .describe(
        'The scopes the application asks for, closed under the ladder read < participate < content < team_admin (asking for content gives read, participate and content), in the canonical order (docs/LEDGER_*.md API-270)'
      ),
    denyRedirectUri: zod
      .string()
      .describe(
        'Where « Refuser » sends the browser: redirect_uri with error=access_denied, state and iss (RFC 9207)'
      ),
    newScopes: zod
      .array(
        zod.enum(['OPENID', 'PROFILE', 'EMAIL', 'READ', 'PARTICIPATE', 'CONTENT', 'TEAM_ADMIN'])
      )
      .describe(
        'The scopes the member never accepted from this application: all of them without a remembered consent, else those the consent lacks. The screen marks them « new » when they are not all of scopes.'
      ),
    decision: zod
      .enum(['ASK', 'ISSUE', 'RETURN_ERROR', 'OFFER_RETURN'])
      .describe(
        'What to do: ASK shows the consent screen; ISSUE approves without a screen (POST /api/oauth/authorize with remembered=true); RETURN_ERROR sends the browser to errorRedirectUri without a click; OFFER_RETURN offers a card and a click to it, never an automatic redirect.'
      ),
    errorRedirectUri: zod
      .string()
      .optional()
      .describe(
        'redirect_uri with the error of prompt=none (login_required or consent_required), state and iss. Present with RETURN_ERROR and OFFER_RETURN, and as the fallback of ISSUE under prompt=none.'
      ),
    clientKind: zod
      .enum(['REGISTERED', 'BUILTIN', 'METADATA_DOCUMENT'])
      .describe(
        "REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted"
      ),
    remembersConsent: zod
      .boolean()
      .describe(
        'Whether approving remembers the consent, so that the screen does not come back: only a declared application towards a plain https address'
      ),
    clientHost: zod
      .string()
      .optional()
      .describe(
        'METADATA_DOCUMENT only: the host serving the document, the only guarantee of the name'
      ),
    redirectHost: zod
      .string()
      .optional()
      .describe(
        'The host the code goes to, for an http or https address; null for a private scheme'
      ),
  })
  .describe('What the consent screen shows, read from a validated authorization request')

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
 * Called by the consent screens of the site and the app for a request with prompt=login or max_age, before the person signs in: it records when the request was seen, so that a sign-in made after can be told from an earlier one. Open without a session, so that a person not signed in signs in once. The ticket is bound to the parameters sent and to the site's domain, names nobody and is good for 15 minutes. Neither the client nor its document is read, and nothing is said of them.
 * @summary Take the ticket of a request that asks for a new sign-in
 */
export const oauthReauthenticationBodyClientIdMax = 255

export const oauthReauthenticationBodyClientIdRegExp = new RegExp('\\S')
export const oauthReauthenticationBodyRedirectUriMax = 2000

export const oauthReauthenticationBodyRedirectUriRegExp = new RegExp('\\S')
export const oauthReauthenticationBodyCodeChallengeRegExp = new RegExp('^[A-Za-z0-9_-]{43}$')
export const oauthReauthenticationBodyStateMax = 500

export const oauthReauthenticationBodyScopeMax = 500

export const oauthReauthenticationBodyNonceMax = 500

export const oauthReauthenticationBodyResourceMax = 300

export const OauthReauthenticationBody = zod
  .object({
    clientId: zod
      .string()
      .max(oauthReauthenticationBodyClientIdMax)
      .regex(oauthReauthenticationBodyClientIdRegExp)
      .describe('client_id of the request'),
    redirectUri: zod
      .string()
      .max(oauthReauthenticationBodyRedirectUriMax)
      .regex(oauthReauthenticationBodyRedirectUriRegExp)
      .describe('redirect_uri of the request'),
    codeChallenge: zod
      .string()
      .regex(oauthReauthenticationBodyCodeChallengeRegExp)
      .describe('code_challenge of the request'),
    state: zod
      .string()
      .max(oauthReauthenticationBodyStateMax)
      .optional()
      .describe('state of the request, absent when it has none'),
    scope: zod
      .string()
      .max(oauthReauthenticationBodyScopeMax)
      .optional()
      .describe('scope of the request, absent when it has none'),
    nonce: zod
      .string()
      .max(oauthReauthenticationBodyNonceMax)
      .optional()
      .describe('nonce of the request, absent when it has none'),
    resource: zod
      .string()
      .max(oauthReauthenticationBodyResourceMax)
      .optional()
      .describe('resource of the request, absent when it has none'),
  })
  .describe('The authorization request a re-authentication ticket is taken for')

export const OauthReauthenticationResponse = zod
  .object({
    ticket: zod
      .string()
      .describe(
        'Opaque value to send back once signed in again, as reauthentication of GET and POST /api/oauth/authorize'
      ),
    expiresIn: zod.int().describe('Seconds the ticket is good for'),
  })
  .describe('Proof of when an authorization request asking for a new sign-in was seen')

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
 * The OAuth 2.0 token endpoint (RFC 6749 §3.2), form-encoded. grant_type=authorization_code takes code, client_id, redirect_uri (both as sent to /oauth/authorize) and code_verifier (PKCE); a code is good once, for five minutes. grant_type=refresh_token takes refresh_token and client_id; the refresh token rotates: keep the one of the answer. Access tokens last 15 minutes, the access ends 90 days after the application was authorized, whatever its use (a refresh token does not extend it): the user must then authorize it again. The user can revoke it earlier from their profile. The response always carries scope, the scopes the access holds. A refresh may send scope, included in what the access holds: else invalid_scope, with nothing rotated; reducing the scope is not supported, the token keeps the scopes of the access. resource (RFC 8707): optional, one value; the access token's aud is then [API, resource]; at the exchange it must be the one sent to /oauth/authorize, at the refresh the access's own; else invalid_target.
 * @summary Exchange an authorization code, or refresh an access token
 */
export const OauthTokenBody = zod.object({
  grant_type: zod.string().optional(),
  code: zod.string().optional(),
  client_id: zod.string().optional(),
  redirect_uri: zod.string().optional(),
  code_verifier: zod.string().optional(),
  refresh_token: zod.string().optional(),
  scope: zod.string().optional(),
  resource: zod.array(zod.string()).optional(),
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
      .describe(
        "The scopes the access holds, space-separated, in the canonical order; always present. Cross it with the member's role in each team: a scope never grants more than the role allows."
      ),
  })
  .describe('OAuth 2.0 token response (RFC 6749 §5.1)')

/**
 * Same answer as the GET. The access token comes from the Authorization header only: an access_token form field (RFC 6750 §2.2) is not supported and the body is ignored.
 * @summary Identity of the signed-in user, by POST (OpenID Connect Core §5.3.1)
 */
export const OauthUserinfoPostResponse = zod
  .object({
    sub: zod.string().describe("The person's id: the sub of the id_token"),
    name: zod.string().optional().describe('Display name; with the profile scope only'),
    email: zod.string().optional().describe('E-mail address; with the email scope only'),
    email_verified: zod
      .boolean()
      .optional()
      .describe('Whether the e-mail address was verified; with the email scope only'),
    picture: zod
      .string()
      .optional()
      .describe('Absolute URL of the avatar; with the profile scope, absent without an avatar'),
    locale: zod
      .string()
      .optional()
      .describe('BCP-47 language tag; with the profile scope, absent when not chosen'),
    zoneinfo: zod
      .string()
      .optional()
      .describe('IANA time zone; with the profile scope, absent when not chosen'),
  })
  .describe('OpenID Connect UserInfo claims of the signed-in user')

/**
 * Takes the access token as a bearer, which needs the openid scope. Gives sub; with the profile scope name, picture, locale and zoneinfo; with the email scope email and email_verified. Never the platform role or any internal field.
 * @summary Identity of the signed-in user (OpenID Connect UserInfo)
 */
export const OauthUserinfoResponse = zod
  .object({
    sub: zod.string().describe("The person's id: the sub of the id_token"),
    name: zod.string().optional().describe('Display name; with the profile scope only'),
    email: zod.string().optional().describe('E-mail address; with the email scope only'),
    email_verified: zod
      .boolean()
      .optional()
      .describe('Whether the e-mail address was verified; with the email scope only'),
    picture: zod
      .string()
      .optional()
      .describe('Absolute URL of the avatar; with the profile scope, absent without an avatar'),
    locale: zod
      .string()
      .optional()
      .describe('BCP-47 language tag; with the profile scope, absent when not chosen'),
    zoneinfo: zod
      .string()
      .optional()
      .describe('IANA time zone; with the profile scope, absent when not chosen'),
  })
  .describe('OpenID Connect UserInfo claims of the signed-in user')
