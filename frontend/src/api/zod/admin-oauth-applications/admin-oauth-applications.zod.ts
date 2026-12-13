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
 * Ends every access it opened and deletes its codes, at once. The owner is not told.
 * @summary Delete a declared OAuth application
 */
export const DeleteAdminOAuthClientParams = zod.object({
  oauthClientId: zod.string().describe('Application ID (TSID), not its client_id'),
})

export const DeleteAdminOAuthClientResponse = zod.void()
