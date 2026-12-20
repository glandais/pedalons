import * as zod from 'zod'

/**
 * As revokeMyAuthorizedApplication, for a client_id that does not fit in a path: the URL of an application described by a metadata document.
 * @summary Withdraw an application's access, by client_id in the query
 */
export const revokeMyAuthorizedApplicationByClientIdQueryClientIdMax = 300

export const revokeMyAuthorizedApplicationByClientIdQueryClientIdRegExp = new RegExp('\\S')

export const RevokeMyAuthorizedApplicationByClientIdQueryParams = zod.object({
  clientId: zod
    .string()
    .max(revokeMyAuthorizedApplicationByClientIdQueryClientIdMax)
    .regex(revokeMyAuthorizedApplicationByClientIdQueryClientIdRegExp)
    .describe("The application's public client_id"),
})

export const RevokeMyAuthorizedApplicationByClientIdResponse = zod.void()

/**
 * One line per application the user gave a consent or holds a live access to, most recently used first, with what they accepted. Never who owns the application.
 * @summary List the applications I authorized
 */
export const ListMyAuthorizedApplicationsResponseItem = zod
  .object({
    clientId: zod.string().describe('Public client_id of the application'),
    applicationName: zod
      .string()
      .describe(
        'The name its owner registered, not verified by the platform; the client_id for an application deleted and not swept yet'
      ),
    scopes: zod
      .array(
        zod.enum(['OPENID', 'PROFILE', 'EMAIL', 'READ', 'PARTICIPATE', 'CONTENT', 'TEAM_ADMIN'])
      )
      .describe(
        'What the user accepted, in the canonical order; without a remembered consent, the union of what its live accesses hold'
      ),
    remembered: zod
      .boolean()
      .describe(
        'Whether a consent is remembered: false for an access opened before the scopes existed or by an app 1.0.0 to 1.3.5, which will ask again'
      ),
    authorizedAt: zod.iso
      .datetime({ offset: true })
      .describe('The first consent, else the oldest live access of the application'),
    lastUsedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('The most recent use of the consent or of a live access'),
    activeSessions: zod.int().describe('Live accesses of this application for this user'),
    clientKind: zod
      .enum(['REGISTERED', 'BUILTIN', 'METADATA_DOCUMENT'])
      .describe(
        "REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted"
      ),
    clientHost: zod
      .string()
      .optional()
      .describe('METADATA_DOCUMENT only: the host serving the document describing the application'),
  })
  .describe('An application the current user authorized, and what they gave it')
export const ListMyAuthorizedApplicationsResponse = zod.array(
  ListMyAuthorizedApplicationsResponseItem
)

/**
 * Forgets the user's consent, ends every access of theirs to this application and deletes the codes still pending, at once. The application must ask again.
 * @summary Withdraw an application's access
 */
export const RevokeMyAuthorizedApplicationParams = zod.object({
  clientId: zod.string().describe("The application's public client_id"),
})

export const RevokeMyAuthorizedApplicationResponse = zod.void()

/**
 * Newest first, with the limits that apply and the OpenID Connect discovery address of this site.
 * @summary List the applications I declared
 */
export const ListMyOAuthClientsResponse = zod
  .object({
    items: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Application ID (TSID), for PUT and DELETE'),
            clientId: zod.string().describe('Public client_id, generated'),
            name: zod.string(),
            redirectUris: zod.array(zod.string()).describe('As stored: normalized'),
            createdAt: zod.iso.datetime({ offset: true }),
            updatedAt: zod.iso.datetime({ offset: true }),
            authorizedMembers: zod
              .int()
              .describe('Members holding a live access through it — a count, never who'),
          })
          .describe('An application the current user declared')
      )
      .describe('Newest first'),
    maxClients: zod.int().describe('Applications one account may declare'),
    maxRedirectUris: zod.int().describe('Return addresses one application may declare'),
    discoveryUrl: zod
      .string()
      .describe("The OpenID Connect discovery document of this domain's authorization server"),
  })
  .describe("The current user's applications and the limits that apply")

/**
 * Generates its client_id. Ten applications per account at most, one to five return addresses each (https, http://127.0.0.1 or http://[::1], or a private scheme named after a reversed domain), compared exactly at authorization.
 * @summary Declare an application
 */
export const createMyOAuthClientBodyNameMax = 60

export const createMyOAuthClientBodyNameRegExp = new RegExp('\\S')
export const createMyOAuthClientBodyRedirectUrisItemMax = 2000

export const createMyOAuthClientBodyRedirectUrisItemRegExp = new RegExp('\\S')
export const createMyOAuthClientBodyRedirectUrisMin = 1
export const createMyOAuthClientBodyRedirectUrisMax = 5

export const CreateMyOAuthClientBody = zod
  .object({
    name: zod
      .string()
      .max(createMyOAuthClientBodyNameMax)
      .regex(createMyOAuthClientBodyNameRegExp)
      .describe('Shown on the consent screen; 60 characters at most'),
    redirectUris: zod
      .array(
        zod
          .string()
          .max(createMyOAuthClientBodyRedirectUrisItemMax)
          .regex(createMyOAuthClientBodyRedirectUrisItemRegExp)
      )
      .min(createMyOAuthClientBodyRedirectUrisMin)
      .max(createMyOAuthClientBodyRedirectUrisMax)
      .describe(
        'Return addresses (redirect_uri), 1 to 5: https, http://127.0.0.1 or http://[::1] (any port at authorization), or a private scheme named after a reversed domain. Compared exactly at authorization.'
      ),
  })
  .describe('An application to declare, or its new name and return addresses')

export const CreateMyOAuthClientResponse = zod
  .object({
    id: zod.string().describe('Application ID (TSID), for PUT and DELETE'),
    clientId: zod.string().describe('Public client_id, generated'),
    name: zod.string(),
    redirectUris: zod.array(zod.string()).describe('As stored: normalized'),
    createdAt: zod.iso.datetime({ offset: true }),
    updatedAt: zod.iso.datetime({ offset: true }),
    authorizedMembers: zod
      .int()
      .describe('Members holding a live access through it — a count, never who'),
  })
  .describe('An application the current user declared')

/**
 * The client_id never changes. Accesses already given stay; a code waiting for a removed address fails at the exchange.
 * @summary Change an application's name or return addresses
 */
export const UpdateMyOAuthClientParams = zod.object({
  oauthClientId: zod.string().describe('Application ID (TSID), not its client_id'),
})

export const updateMyOAuthClientBodyNameMax = 60

export const updateMyOAuthClientBodyNameRegExp = new RegExp('\\S')
export const updateMyOAuthClientBodyRedirectUrisItemMax = 2000

export const updateMyOAuthClientBodyRedirectUrisItemRegExp = new RegExp('\\S')
export const updateMyOAuthClientBodyRedirectUrisMin = 1
export const updateMyOAuthClientBodyRedirectUrisMax = 5

export const UpdateMyOAuthClientBody = zod
  .object({
    name: zod
      .string()
      .max(updateMyOAuthClientBodyNameMax)
      .regex(updateMyOAuthClientBodyNameRegExp)
      .describe('Shown on the consent screen; 60 characters at most'),
    redirectUris: zod
      .array(
        zod
          .string()
          .max(updateMyOAuthClientBodyRedirectUrisItemMax)
          .regex(updateMyOAuthClientBodyRedirectUrisItemRegExp)
      )
      .min(updateMyOAuthClientBodyRedirectUrisMin)
      .max(updateMyOAuthClientBodyRedirectUrisMax)
      .describe(
        'Return addresses (redirect_uri), 1 to 5: https, http://127.0.0.1 or http://[::1] (any port at authorization), or a private scheme named after a reversed domain. Compared exactly at authorization.'
      ),
  })
  .describe('An application to declare, or its new name and return addresses')

export const UpdateMyOAuthClientResponse = zod
  .object({
    id: zod.string().describe('Application ID (TSID), for PUT and DELETE'),
    clientId: zod.string().describe('Public client_id, generated'),
    name: zod.string(),
    redirectUris: zod.array(zod.string()).describe('As stored: normalized'),
    createdAt: zod.iso.datetime({ offset: true }),
    updatedAt: zod.iso.datetime({ offset: true }),
    authorizedMembers: zod
      .int()
      .describe('Members holding a live access through it — a count, never who'),
  })
  .describe('An application the current user declared')

/**
 * Ends every access it opened and deletes the codes it issued, at once. Its client_id is never reused.
 * @summary Delete an application
 */
export const DeleteMyOAuthClientParams = zod.object({
  oauthClientId: zod.string().describe('Application ID (TSID), not its client_id'),
})

export const DeleteMyOAuthClientResponse = zod.void()
