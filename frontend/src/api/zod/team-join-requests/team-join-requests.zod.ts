import * as zod from 'zod'

/**
 * For a visible team that is not open to free joining. The team's administrators are notified. Asking again while a request is pending returns it. A private team answers a non-member as an unknown one. Since 23.3.0.
 * @summary Ask to join a team
 */
export const RequestToJoinParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const requestToJoinBodyMessageMax = 280

export const RequestToJoinBody = zod
  .object({
    message: zod
      .string()
      .max(requestToJoinBodyMessageMax)
      .optional()
      .describe(
        "Optional free text for the team's administrators, up to 280 characters. Erased when the request is answered or withdrawn; a report of the request keeps its own copy"
      ),
  })
  .describe('Ask to join a team')

export const RequestToJoinResponse = zod
  .object({
    status: zod.enum(['PENDING', 'DECLINED', 'WITHDRAWN']).describe('PENDING or DECLINED'),
    createdAt: zod.iso.datetime({ offset: true }).describe('When the request was sent'),
    retryAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When the person may ask again, for DECLINED only'),
  })
  .describe("Where the caller's request to join a team stands")

/**
 * Administrators only, oldest first. Since 23.3.0.
 * @summary List the pending requests to join
 */
export const ListJoinRequestsParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const listJoinRequestsQueryPageDefault = 0
export const listJoinRequestsQuerySizeDefault = 50

export const ListJoinRequestsQueryParams = zod.object({
  page: zod.int().default(listJoinRequestsQueryPageDefault).describe('Page number'),
  size: zod.int().default(listJoinRequestsQuerySizeDefault).describe('Page size, at most 100'),
})

export const ListJoinRequestsResponse = zod
  .object({
    requests: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Request ID (TSID)'),
            user: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .describe('Who is asking'),
            message: zod.string().optional().describe('What they wrote, as plain text'),
            createdAt: zod.iso.datetime({ offset: true }).describe('When the request was sent'),
          })
          .describe('A pending request to join a team')
      )
      .describe('Pending requests'),
    total: zod.int().describe('Total number of pending requests'),
    page: zod.int().describe('Current page (0-indexed)'),
    size: zod.int().describe('Page size'),
  })
  .describe("Paginated list of a team's pending join requests, oldest first")

/**
 * Nothing pending is fine. Since 23.3.0.
 * @summary Withdraw my request to join
 */
export const WithdrawJoinRequestParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const WithdrawJoinRequestResponse = zod.void()

/**
 * Administrators only. The person becomes a member and is notified. A full team leaves the request pending. Since 23.3.0.
 * @summary Accept a request to join
 */
export const AcceptJoinRequestParams = zod.object({
  requestId: zod.string().describe('Request ID'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const AcceptJoinRequestResponse = zod
  .object({
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    id: zod.string().describe('Membership ID (TSID)'),
    user: zod
      .object({
        id: zod.string().describe('User ID (TSID)'),
        displayName: zod.string().describe('User display name'),
        avatarUrl: zod.string().optional().describe('User avatar URL'),
      })
      .describe('User'),
    role: zod
      .enum(['MEMBER', 'ORGANIZER', 'ADMIN'])
      .optional()
      .describe(
        'Member role. Null when the caller is not entitled to it: an organiser reading the roster of a team that has not opened its member directory gets the names and nothing else.'
      ),
    joinedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When the user joined the team'),
  })
  .describe('Team member information')

/**
 * Administrators only. The person is told, without the name of who decided. Since 23.3.0.
 * @summary Decline a request to join
 */
export const DeclineJoinRequestParams = zod.object({
  requestId: zod.string().describe('Request ID'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const DeclineJoinRequestResponse = zod.void()
