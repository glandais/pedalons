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
                'Whether team admins may change the visibility: true by default, false when a platform admin locked it'
              ),
            joinable: zod.boolean().describe('Whether any domain user can join this team'),
            addMemberAllowed: zod.boolean().describe('Whether team admins can add members'),
            enableRoutePlanner: zod
              .boolean()
              .describe('Whether the interactive route planner is open to this team'),
            publicContentAllowed: zod
              .boolean()
              .describe(
                'Whether a private team may publish content as public or unlisted, readable by link only and kept out of every listing'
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
        'Whether team admins may change the visibility: true by default, false when a platform admin locked it'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team'),
    addMemberAllowed: zod.boolean().describe('Whether team admins can add members'),
    enableRoutePlanner: zod
      .boolean()
      .describe('Whether the interactive route planner is open to this team'),
    publicContentAllowed: zod
      .boolean()
      .describe(
        'Whether a private team may publish content as public or unlisted, readable by link only and kept out of every listing'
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
      .describe('Whether team admins can change visibility; false locks it (moderation)'),
    joinable: zod.boolean().describe('Whether any domain user can join this public team'),
    addMemberAllowed: zod.boolean().describe('Whether team admins can add members'),
    enableRoutePlanner: zod
      .boolean()
      .describe('Whether the interactive route planner is open to this team'),
    publicContentAllowed: zod
      .boolean()
      .optional()
      .describe(
        'Whether a private team may publish content as public or unlisted, readable by link only and kept out of every listing. Omitted: left as it is (off for a new team).'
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
        'Whether team admins may change the visibility: true by default, false when a platform admin locked it'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team'),
    addMemberAllowed: zod.boolean().describe('Whether team admins can add members'),
    enableRoutePlanner: zod
      .boolean()
      .describe('Whether the interactive route planner is open to this team'),
    publicContentAllowed: zod
      .boolean()
      .describe(
        'Whether a private team may publish content as public or unlisted, readable by link only and kept out of every listing'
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
        'Whether team admins may change the visibility: true by default, false when a platform admin locked it'
      ),
    joinable: zod.boolean().describe('Whether any domain user can join this team'),
    addMemberAllowed: zod.boolean().describe('Whether team admins can add members'),
    enableRoutePlanner: zod
      .boolean()
      .describe('Whether the interactive route planner is open to this team'),
    publicContentAllowed: zod
      .boolean()
      .describe(
        'Whether a private team may publish content as public or unlisted, readable by link only and kept out of every listing'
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
