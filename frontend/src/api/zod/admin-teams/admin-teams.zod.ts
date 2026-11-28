import * as zod from 'zod'

/**
 * Get a paginated list of all teams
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
              .describe(
                'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
              ),
            joinable: zod.boolean().describe('Whether any domain user can join this team freely'),
            addMemberAllowed: zod
              .boolean()
              .describe(
                'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
              ),
            enableRoutePlanner: zod
              .boolean()
              .describe(
                'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
              ),
            publicContentAllowed: zod
              .boolean()
              .describe(
                'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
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
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team freely'),
    addMemberAllowed: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    enableRoutePlanner: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    publicContentAllowed: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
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
    visibilityEditable: zod
      .boolean()
      .optional()
      .describe(
        'Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.'
      ),
    joinable: zod
      .boolean()
      .optional()
      .describe(
        'Deprecated: team admins now set it through TeamRequest.joinable. Still applied when present, so an older client keeps working; omitted: left as it is.'
      ),
    addMemberAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.'
      ),
    enableRoutePlanner: zod
      .boolean()
      .optional()
      .describe(
        'Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.'
      ),
    publicContentAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.'
      ),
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
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team freely'),
    addMemberAllowed: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    enableRoutePlanner: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    publicContentAllowed: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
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
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team freely'),
    addMemberAllowed: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    enableRoutePlanner: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
      ),
    publicContentAllowed: zod
      .boolean()
      .describe(
        'Always true since 16.11.0; kept until the mobile app stops reading it (removed later).'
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
    deleted: zod.boolean().describe('Is team soft-deleted'),
    memberCount: zod.int().describe('Number of members'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Team creation timestamp'),
  })
  .describe('Admin team view with domain info')
