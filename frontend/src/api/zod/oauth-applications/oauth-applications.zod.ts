import * as zod from 'zod'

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
