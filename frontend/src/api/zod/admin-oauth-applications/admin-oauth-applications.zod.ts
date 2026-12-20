import * as zod from 'zod'

/**
 * Every domain or one, newest first, with their owner.
 * @summary List the declared OAuth applications
 */
export const listAdminOAuthClientsQueryPageDefault = 0
export const listAdminOAuthClientsQuerySizeDefault = 20

export const ListAdminOAuthClientsQueryParams = zod.object({
  domainId: zod.string().optional().describe('Filter by domain ID'),
  page: zod
    .int()
    .default(listAdminOAuthClientsQueryPageDefault)
    .describe('Page number (0-indexed)'),
  search: zod.string().optional().describe('Search by name, client_id or owner e-mail'),
  size: zod
    .int()
    .default(listAdminOAuthClientsQuerySizeDefault)
    .describe('Page size (100 at most)'),
})

export const ListAdminOAuthClientsResponse = zod
  .object({
    items: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Application ID (TSID)'),
            clientId: zod.string().describe('Public client_id'),
            name: zod.string(),
            redirectUris: zod.array(zod.string()),
            domainId: zod.string().describe('Domain ID (TSID)'),
            domainName: zod.string().describe('Domain hostname'),
            ownerId: zod.string().describe('Owner ID (TSID)'),
            ownerDisplayName: zod.string(),
            ownerEmail: zod.string(),
            createdAt: zod.iso.datetime({ offset: true }),
            updatedAt: zod.iso.datetime({ offset: true }),
            authorizedMembers: zod.int().describe('Members holding a live access through it'),
          })
          .describe('Admin view of a declared OAuth application, with its owner')
      )
      .describe('Newest first'),
    total: zod.int().describe('Total number of applications'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
  })
  .describe('Paginated admin list of declared OAuth applications')

/**
 * The platform's own clients and those described by a document, with a live access, per domain. They have no owner: their accesses can only be cut.
 * @summary List the OAuth applications in no table
 */
export const listAdminUnregisteredOAuthClientsQueryPageDefault = 0
export const listAdminUnregisteredOAuthClientsQuerySizeDefault = 20

export const ListAdminUnregisteredOAuthClientsQueryParams = zod.object({
  domainId: zod.string().optional().describe('Filter by domain ID'),
  page: zod
    .int()
    .default(listAdminUnregisteredOAuthClientsQueryPageDefault)
    .describe('Page number (0-indexed)'),
  size: zod
    .int()
    .default(listAdminUnregisteredOAuthClientsQuerySizeDefault)
    .describe('Page size (100 at most)'),
})

export const ListAdminUnregisteredOAuthClientsResponse = zod
  .object({
    items: zod
      .array(
        zod
          .object({
            clientId: zod.string().describe('Public client_id'),
            name: zod.string(),
            clientKind: zod
              .enum(['REGISTERED', 'BUILTIN', 'METADATA_DOCUMENT'])
              .describe(
                "REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted"
              ),
            clientHost: zod
              .string()
              .optional()
              .describe('METADATA_DOCUMENT only: the host serving its document'),
            domainId: zod.string().describe('Domain ID (TSID)'),
            domainName: zod.string().describe('Domain hostname'),
            authorizedMembers: zod.int().describe('Members holding a live access through it'),
            lastUsedAt: zod.iso.datetime({ offset: true }),
          })
          .describe('Admin view of an OAuth application in no table, per domain: no owner')
      )
      .describe('Most recently used first'),
    total: zod.int().describe('Total number of applications'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
  })
  .describe('Paginated admin list of the OAuth applications in no table')

/**
 * In one domain: ends every access it opened and deletes its pending codes, at once.
 * @summary Cut every access to an OAuth application in no table
 */
export const revokeAdminUnregisteredOAuthClientBodyDomainIdRegExp = new RegExp('\\S')
export const revokeAdminUnregisteredOAuthClientBodyClientIdMax = 300

export const revokeAdminUnregisteredOAuthClientBodyClientIdRegExp = new RegExp('\\S')

export const RevokeAdminUnregisteredOAuthClientBody = zod
  .object({
    domainId: zod
      .string()
      .regex(revokeAdminUnregisteredOAuthClientBodyDomainIdRegExp)
      .describe('Domain ID (TSID)'),
    clientId: zod
      .string()
      .max(revokeAdminUnregisteredOAuthClientBodyClientIdMax)
      .regex(revokeAdminUnregisteredOAuthClientBodyClientIdRegExp)
      .describe('The client_id, which holds a colon'),
  })
  .describe('The application in no table whose accesses are cut, in one domain')

export const RevokeAdminUnregisteredOAuthClientResponse = zod.void()

/**
 * Ends every access it opened and deletes its codes, at once. The owner is not told.
 * @summary Delete a declared OAuth application
 */
export const DeleteAdminOAuthClientParams = zod.object({
  oauthClientId: zod.string().describe('Application ID (TSID), not its client_id'),
})

export const DeleteAdminOAuthClientResponse = zod.void()
