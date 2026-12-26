import * as zod from 'zod'

/**
 * Get a paginated list of all teams, on every site of the platform unless domainId names one: a platform admin runs the whole platform, not the site they signed in on
 * @summary List all teams
 */
export const adminListTeamsQueryPageDefault = 0
export const adminListTeamsQuerySizeDefault = 20

export const AdminListTeamsQueryParams = zod.object({
  domainId: zod.string().optional().describe('Filter by domain ID'),
  page: zod.int().default(adminListTeamsQueryPageDefault).describe('Page number (0-indexed)'),
  size: zod.int().default(adminListTeamsQuerySizeDefault).describe('Page size'),
  tier: zod
    .enum(['FREE', 'UNLOCKED'])
    .optional()
    .describe('Filter by tier: the free teams, to unlock one; the unlocked ones'),
})

export const AdminListTeamsResponse = zod
  .object({
    teams: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Team ID (TSID)'),
            name: zod.string().describe('Team name'),
            slug: zod.string().describe('Team URL slug'),
            domainId: zod.string().describe('Domain ID this team belongs to'),
            domainName: zod.string().describe('Domain hostname'),
            visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Team visibility'),
            visibilityEditable: zod
              .boolean()
              .optional()
              .describe(
                'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
              ),
            joinable: zod.boolean().describe('Whether any domain user can join this team freely'),
            addMemberAllowed: zod
              .boolean()
              .optional()
              .describe(
                'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
              ),
            enableRoutePlanner: zod
              .boolean()
              .optional()
              .describe(
                'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
              ),
            publicContentAllowed: zod
              .boolean()
              .optional()
              .describe(
                'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
              ),
            tier: zod
              .enum(['FREE', 'UNLOCKED'])
              .describe(
                "The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps"
              ),
            tierNote: zod
              .string()
              .optional()
              .describe('Why the team has its plan, for the platform admin only'),
            messagingEnabled: zod
              .boolean()
              .describe('Whether its rides have discussions instead of comments'),
            deleted: zod.boolean().describe('Is team soft-deleted'),
            memberCount: zod.int().describe('Number of members'),
            createdAt: zod.iso.datetime({ offset: true }).describe('Team creation timestamp'),
          })
          .describe('Admin team view with domain info')
      )
      .describe('List of teams'),
    total: zod.int().describe('Total number of teams'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
  })
  .describe('Paginated admin team list response')

/**
 * Get detailed team information
 * @summary Get team details
 */
export const AdminGetTeamParams = zod.object({
  teamId: zod.string().describe('Team ID'),
})

export const AdminGetTeamResponse = zod
  .object({
    id: zod.string().describe('Team ID (TSID)'),
    name: zod.string().describe('Team name'),
    slug: zod.string().describe('Team URL slug'),
    domainId: zod.string().describe('Domain ID this team belongs to'),
    domainName: zod.string().describe('Domain hostname'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Team visibility'),
    visibilityEditable: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team freely'),
    addMemberAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    enableRoutePlanner: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    publicContentAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    tier: zod
      .enum(['FREE', 'UNLOCKED'])
      .describe(
        "The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps"
      ),
    tierNote: zod
      .string()
      .optional()
      .describe('Why the team has its plan, for the platform admin only'),
    messagingEnabled: zod
      .boolean()
      .describe('Whether its rides have discussions instead of comments'),
    deleted: zod.boolean().describe('Is team soft-deleted'),
    memberCount: zod.int().describe('Number of members'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Team creation timestamp'),
  })
  .describe('Admin team view with domain info')

/**
 * Update platform-controlled team governance attributes
 * @summary Update team governance attributes
 */
export const AdminUpdateTeamAttributesParams = zod.object({
  teamId: zod.string().describe('Team ID'),
})

export const adminUpdateTeamAttributesBodyTierNoteMax = 500

export const AdminUpdateTeamAttributesBody = zod
  .object({
    tier: zod
      .enum(['FREE', 'UNLOCKED'])
      .optional()
      .describe(
        "The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team)."
      ),
    tierNote: zod
      .string()
      .max(adminUpdateTeamAttributesBodyTierNoteMax)
      .optional()
      .describe(
        'Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.'
      ),
    messagingEnabled: zod
      .boolean()
      .optional()
      .describe(
        'Turns messaging on or off for the team. On, the comments of its rides become discussions; off, the discussions become comments again and the channels of the groups are closed. Omitted: left as it is. Since 23.8.0'
      ),
  })
  .describe('Platform admin request to update team governance attributes')

export const AdminUpdateTeamAttributesResponse = zod
  .object({
    id: zod.string().describe('Team ID (TSID)'),
    name: zod.string().describe('Team name'),
    slug: zod.string().describe('Team URL slug'),
    domainId: zod.string().describe('Domain ID this team belongs to'),
    domainName: zod.string().describe('Domain hostname'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Team visibility'),
    visibilityEditable: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team freely'),
    addMemberAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    enableRoutePlanner: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    publicContentAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    tier: zod
      .enum(['FREE', 'UNLOCKED'])
      .describe(
        "The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps"
      ),
    tierNote: zod
      .string()
      .optional()
      .describe('Why the team has its plan, for the platform admin only'),
    messagingEnabled: zod
      .boolean()
      .describe('Whether its rides have discussions instead of comments'),
    deleted: zod.boolean().describe('Is team soft-deleted'),
    memberCount: zod.int().describe('Number of members'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Team creation timestamp'),
  })
  .describe('Admin team view with domain info')

/**
 * Toggle team soft-delete status (archive/restore)
 * @summary Toggle team deleted
 */
export const AdminToggleTeamDeletedParams = zod.object({
  teamId: zod.string().describe('Team ID'),
})

export const AdminToggleTeamDeletedResponse = zod
  .object({
    id: zod.string().describe('Team ID (TSID)'),
    name: zod.string().describe('Team name'),
    slug: zod.string().describe('Team URL slug'),
    domainId: zod.string().describe('Domain ID this team belongs to'),
    domainName: zod.string().describe('Domain hostname'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Team visibility'),
    visibilityEditable: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team freely'),
    addMemberAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    enableRoutePlanner: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    publicContentAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.'
      ),
    tier: zod
      .enum(['FREE', 'UNLOCKED'])
      .describe(
        "The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps"
      ),
    tierNote: zod
      .string()
      .optional()
      .describe('Why the team has its plan, for the platform admin only'),
    messagingEnabled: zod
      .boolean()
      .describe('Whether its rides have discussions instead of comments'),
    deleted: zod.boolean().describe('Is team soft-deleted'),
    memberCount: zod.int().describe('Number of members'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Team creation timestamp'),
  })
  .describe('Admin team view with domain info')
