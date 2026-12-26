import * as zod from 'zod'

/**
 * Get paginated list of ride templates for a team
 * @summary List ride templates
 */
export const ListTemplatesParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const listTemplatesQueryPageDefault = 0
export const listTemplatesQuerySizeDefault = 20

export const ListTemplatesQueryParams = zod.object({
  page: zod.int().default(listTemplatesQueryPageDefault).describe('Page number'),
  search: zod.string().optional().describe('Search by name'),
  size: zod.int().default(listTemplatesQuerySizeDefault).describe('Page size'),
})

export const ListTemplatesResponse = zod
  .object({
    templates: zod
      .array(
        zod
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
            id: zod.string().describe('Template ID (TSID)'),
            slug: zod.string().describe('Template slug'),
            name: zod.string().describe('Template name'),
            markdown: zod.string().describe('Template description (markdown)'),
            visibility: zod
              .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
              .describe('Visibility level'),
            status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Default status'),
            createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
            updatedAt: zod.iso.datetime({ offset: true }).describe('Last update timestamp'),
            groupCount: zod.int().describe('Number of groups'),
            groups: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('Group ID (TSID)'),
                    name: zod.string().describe('Group name'),
                    time: zod.string().optional(),
                    averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                    maxParticipants: zod
                      .int()
                      .optional()
                      .describe(
                        'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                      ),
                    sortOrder: zod.int().describe('Sort order'),
                    practice: zod
                      .enum(['ROAD', 'GRAVEL', 'MTB'])
                      .optional()
                      .describe(
                        'What the group rides, when the organiser said so; absent otherwise.'
                      ),
                    routeSlug: zod
                      .string()
                      .optional()
                      .describe(
                        'Slug of the route the group keeps, copied onto the rides created from the template. Null: none, or it can no longer be used (routeUnavailable).'
                      ),
                    leader: zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .optional()
                      .describe(
                        "The member the group keeps as its leader. Null: none — render nothing, never the template's creator —, or they left the team (leaderUnavailable), or the team has no capitaines (TeamDetailDto.enableGroupLeader)."
                      ),
                    routeUnavailable: zod
                      .boolean()
                      .describe(
                        'A route is stored but cannot be used: deleted, or TEAM while the template is not.'
                      ),
                    leaderUnavailable: zod
                      .boolean()
                      .describe(
                        'A leader is stored but is no longer a member of the team. False when the team has no capitaines.'
                      ),
                  })
                  .describe('Ride template group information')
              )
              .describe('Template groups'),
            tags: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('Tag ID (TSID)'),
                    label: zod.string().describe('Label, at most 32 characters'),
                    color: zod
                      .enum([
                        'INDIGO',
                        'BLUE',
                        'GREEN',
                        'RED',
                        'YELLOW',
                        'ORANGE',
                        'GRAPE',
                        'TEAL',
                        'GRAY',
                      ])
                      .describe('Colour family'),
                  })
                  .describe('A team tag on a content')
              )
              .describe(
                "The team's RIDE tags of the template, sorted by label. Copied onto a ride created from it: a client prefills the ride's tagIds with them, editable before and after."
              ),
            nextNumber: zod
              .int()
              .optional()
              .describe(
                "The number the next ride created from this template takes: a client prefills the ride's name with « name #nextNumber » and sends RideRequest.templateId, which raises it by one. Null: the template numbers nothing."
              ),
            startPlace: zod
              .object({
                id: zod.string().describe('Place ID (TSID)'),
                name: zod.string(),
                address: zod.string().optional(),
                link: zod.string().optional(),
                startPlace: zod.boolean(),
                endPlace: zod.boolean(),
                geometry: zod
                  .object({
                    type: zod.enum(['Point']),
                    coordinates: zod
                      .array(zod.number())
                      .describe('Coordinates [longitude, latitude]'),
                  })
                  .optional()
                  .describe('Location coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('Start place, prefilled on a ride created from this template.'),
            endPlace: zod
              .object({
                id: zod.string().describe('Place ID (TSID)'),
                name: zod.string(),
                address: zod.string().optional(),
                link: zod.string().optional(),
                startPlace: zod.boolean(),
                endPlace: zod.boolean(),
                geometry: zod
                  .object({
                    type: zod.enum(['Point']),
                    coordinates: zod
                      .array(zod.number())
                      .describe('Coordinates [longitude, latitude]'),
                  })
                  .optional()
                  .describe('Location coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('End place, prefilled on a ride created from this template.'),
          })
          .describe('Ride template response')
      )
      .describe('List of templates'),
    total: zod.int().describe('Total number of templates'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
  })
  .describe('Paginated ride template list response')

/**
 * Create a new ride template. Requires organizer permissions.
 * @summary Create ride template
 */
export const CreateTemplateParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createTemplateBodyNameMin = 1
export const createTemplateBodyNameMax = 200

export const createTemplateBodyNameRegExp = new RegExp('\\S')
export const createTemplateBodyMarkdownMax = 100000

export const createTemplateBodyGroupsItemNameMin = 1
export const createTemplateBodyGroupsItemNameMax = 200

export const createTemplateBodyGroupsItemNameRegExp = new RegExp('\\S')
export const createTemplateBodyNextNumberMin = 0

export const CreateTemplateBody = zod
  .object({
    name: zod
      .string()
      .min(createTemplateBodyNameMin)
      .max(createTemplateBodyNameMax)
      .regex(createTemplateBodyNameRegExp)
      .describe('Template name'),
    markdown: zod
      .string()
      .max(createTemplateBodyMarkdownMax)
      .describe('Template description (markdown)'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    status: zod
      .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
      .describe('Default status for rides created from this template'),
    groups: zod
      .array(
        zod
          .object({
            id: zod.string().optional().describe('Group ID (TSID) - only for updates'),
            name: zod
              .string()
              .min(createTemplateBodyGroupsItemNameMin)
              .max(createTemplateBodyGroupsItemNameMax)
              .regex(createTemplateBodyGroupsItemNameRegExp)
              .describe('Group name'),
            time: zod.string().optional(),
            averageSpeed: zod.number().optional().describe('Average speed in km/h'),
            maxParticipants: zod
              .int()
              .optional()
              .describe(
                'Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.'
              ),
            practice: zod
              .enum(['ROAD', 'GRAVEL', 'MTB'])
              .optional()
              .describe(
                'What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it.'
              ),
            routeSlug: zod
              .string()
              .optional()
              .describe(
                'Slug of a route of this team, copied onto this group of the rides created from the template. Omitted or null: unchanged on an update, none for a new group. A deleted or unknown route is a 404; a TEAM route under a template that is not TEAM is refused with INCOMPATIBLE_VISIBILITY (see RideTemplateRequest.alignVisibility).'
              ),
            clearRoute: zod
              .boolean()
              .optional()
              .describe(
                "True: removes the group's route. With routeSlug: 400. Omitted, null or false: nothing is removed."
              ),
            leaderId: zod
              .string()
              .optional()
              .describe(
                'ID (TSID) of the member who leads this group, copied onto the rides created from the template. Must belong to the team, else 400 (RIDE_GROUP_LEADER_NOT_MEMBER). Omitted or null: unchanged on an update, none for a new group. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept.'
              ),
            clearLeader: zod
              .boolean()
              .optional()
              .describe(
                "True: removes the group's leader. With leaderId: 400. Omitted, null or false: nothing is removed. Ignored when the team has no capitaines."
              ),
          })
          .describe('Ride template group request')
      )
      .describe('Template groups'),
    tagIds: zod
      .array(zod.string())
      .optional()
      .describe(
        "IDs (TSID) of the team's RIDE tags the template carries (copied onto the rides created from it), replacing the whole set — at most 10, each a tag of this team and of kind RIDE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
      ),
    nextNumber: zod
      .int()
      .min(createTemplateBodyNextNumberMin)
      .optional()
      .describe(
        'The number the next ride created from this template takes: a client titles it « name #nextNumber » and the creation of that ride (RideRequest.templateId) raises it by one. Null: the template numbers nothing.'
      ),
    startPlaceId: zod
      .string()
      .optional()
      .describe(
        'Start place ID (TSID), a place of this team, else 404. Null: none (on an update, clears it).'
      ),
    endPlaceId: zod
      .string()
      .optional()
      .describe(
        'End place ID (TSID), a place of this team, else 404. Null: none (on an update, clears it).'
      ),
    alignVisibility: zod
      .boolean()
      .optional()
      .describe(
        'When the template is not TEAM and a group names a TEAM route (routeSlug), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused. A route the request does not name is never raised nor refused.'
      ),
  })
  .describe('Ride template request')

export const CreateTemplateResponse = zod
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
    id: zod.string().describe('Template ID (TSID)'),
    slug: zod.string().describe('Template slug'),
    name: zod.string().describe('Template name'),
    markdown: zod.string().describe('Template description (markdown)'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Default status'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso.datetime({ offset: true }).describe('Last update timestamp'),
    groupCount: zod.int().describe('Number of groups'),
    groups: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Group ID (TSID)'),
            name: zod.string().describe('Group name'),
            time: zod.string().optional(),
            averageSpeed: zod.number().optional().describe('Average speed in km/h'),
            maxParticipants: zod
              .int()
              .optional()
              .describe(
                'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
              ),
            sortOrder: zod.int().describe('Sort order'),
            practice: zod
              .enum(['ROAD', 'GRAVEL', 'MTB'])
              .optional()
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            routeSlug: zod
              .string()
              .optional()
              .describe(
                'Slug of the route the group keeps, copied onto the rides created from the template. Null: none, or it can no longer be used (routeUnavailable).'
              ),
            leader: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .optional()
              .describe(
                "The member the group keeps as its leader. Null: none — render nothing, never the template's creator —, or they left the team (leaderUnavailable), or the team has no capitaines (TeamDetailDto.enableGroupLeader)."
              ),
            routeUnavailable: zod
              .boolean()
              .describe(
                'A route is stored but cannot be used: deleted, or TEAM while the template is not.'
              ),
            leaderUnavailable: zod
              .boolean()
              .describe(
                'A leader is stored but is no longer a member of the team. False when the team has no capitaines.'
              ),
          })
          .describe('Ride template group information')
      )
      .describe('Template groups'),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's RIDE tags of the template, sorted by label. Copied onto a ride created from it: a client prefills the ride's tagIds with them, editable before and after."
      ),
    nextNumber: zod
      .int()
      .optional()
      .describe(
        "The number the next ride created from this template takes: a client prefills the ride's name with « name #nextNumber » and sends RideRequest.templateId, which raises it by one. Null: the template numbers nothing."
      ),
    startPlace: zod
      .object({
        id: zod.string().describe('Place ID (TSID)'),
        name: zod.string(),
        address: zod.string().optional(),
        link: zod.string().optional(),
        startPlace: zod.boolean(),
        endPlace: zod.boolean(),
        geometry: zod
          .object({
            type: zod.enum(['Point']),
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
          })
          .optional()
          .describe('Location coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Start place, prefilled on a ride created from this template.'),
    endPlace: zod
      .object({
        id: zod.string().describe('Place ID (TSID)'),
        name: zod.string(),
        address: zod.string().optional(),
        link: zod.string().optional(),
        startPlace: zod.boolean(),
        endPlace: zod.boolean(),
        geometry: zod
          .object({
            type: zod.enum(['Point']),
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
          })
          .optional()
          .describe('Location coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('End place, prefilled on a ride created from this template.'),
  })
  .describe('Ride template response')

/**
 * Update ride template information. Requires organizer permissions.
 * @summary Update ride template
 */
export const UpdateTemplateParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  templateSlug: zod.string().describe('Template URL slug'),
})

export const updateTemplateBodyNameMin = 1
export const updateTemplateBodyNameMax = 200

export const updateTemplateBodyNameRegExp = new RegExp('\\S')
export const updateTemplateBodyMarkdownMax = 100000

export const updateTemplateBodyGroupsItemNameMin = 1
export const updateTemplateBodyGroupsItemNameMax = 200

export const updateTemplateBodyGroupsItemNameRegExp = new RegExp('\\S')
export const updateTemplateBodyNextNumberMin = 0

export const UpdateTemplateBody = zod
  .object({
    name: zod
      .string()
      .min(updateTemplateBodyNameMin)
      .max(updateTemplateBodyNameMax)
      .regex(updateTemplateBodyNameRegExp)
      .describe('Template name'),
    markdown: zod
      .string()
      .max(updateTemplateBodyMarkdownMax)
      .describe('Template description (markdown)'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    status: zod
      .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
      .describe('Default status for rides created from this template'),
    groups: zod
      .array(
        zod
          .object({
            id: zod.string().optional().describe('Group ID (TSID) - only for updates'),
            name: zod
              .string()
              .min(updateTemplateBodyGroupsItemNameMin)
              .max(updateTemplateBodyGroupsItemNameMax)
              .regex(updateTemplateBodyGroupsItemNameRegExp)
              .describe('Group name'),
            time: zod.string().optional(),
            averageSpeed: zod.number().optional().describe('Average speed in km/h'),
            maxParticipants: zod
              .int()
              .optional()
              .describe(
                'Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.'
              ),
            practice: zod
              .enum(['ROAD', 'GRAVEL', 'MTB'])
              .optional()
              .describe(
                'What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it.'
              ),
            routeSlug: zod
              .string()
              .optional()
              .describe(
                'Slug of a route of this team, copied onto this group of the rides created from the template. Omitted or null: unchanged on an update, none for a new group. A deleted or unknown route is a 404; a TEAM route under a template that is not TEAM is refused with INCOMPATIBLE_VISIBILITY (see RideTemplateRequest.alignVisibility).'
              ),
            clearRoute: zod
              .boolean()
              .optional()
              .describe(
                "True: removes the group's route. With routeSlug: 400. Omitted, null or false: nothing is removed."
              ),
            leaderId: zod
              .string()
              .optional()
              .describe(
                'ID (TSID) of the member who leads this group, copied onto the rides created from the template. Must belong to the team, else 400 (RIDE_GROUP_LEADER_NOT_MEMBER). Omitted or null: unchanged on an update, none for a new group. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept.'
              ),
            clearLeader: zod
              .boolean()
              .optional()
              .describe(
                "True: removes the group's leader. With leaderId: 400. Omitted, null or false: nothing is removed. Ignored when the team has no capitaines."
              ),
          })
          .describe('Ride template group request')
      )
      .describe('Template groups'),
    tagIds: zod
      .array(zod.string())
      .optional()
      .describe(
        "IDs (TSID) of the team's RIDE tags the template carries (copied onto the rides created from it), replacing the whole set — at most 10, each a tag of this team and of kind RIDE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update."
      ),
    nextNumber: zod
      .int()
      .min(updateTemplateBodyNextNumberMin)
      .optional()
      .describe(
        'The number the next ride created from this template takes: a client titles it « name #nextNumber » and the creation of that ride (RideRequest.templateId) raises it by one. Null: the template numbers nothing.'
      ),
    startPlaceId: zod
      .string()
      .optional()
      .describe(
        'Start place ID (TSID), a place of this team, else 404. Null: none (on an update, clears it).'
      ),
    endPlaceId: zod
      .string()
      .optional()
      .describe(
        'End place ID (TSID), a place of this team, else 404. Null: none (on an update, clears it).'
      ),
    alignVisibility: zod
      .boolean()
      .optional()
      .describe(
        'When the template is not TEAM and a group names a TEAM route (routeSlug), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused. A route the request does not name is never raised nor refused.'
      ),
  })
  .describe('Ride template request')

export const UpdateTemplateResponse = zod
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
    id: zod.string().describe('Template ID (TSID)'),
    slug: zod.string().describe('Template slug'),
    name: zod.string().describe('Template name'),
    markdown: zod.string().describe('Template description (markdown)'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Default status'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso.datetime({ offset: true }).describe('Last update timestamp'),
    groupCount: zod.int().describe('Number of groups'),
    groups: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Group ID (TSID)'),
            name: zod.string().describe('Group name'),
            time: zod.string().optional(),
            averageSpeed: zod.number().optional().describe('Average speed in km/h'),
            maxParticipants: zod
              .int()
              .optional()
              .describe(
                'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
              ),
            sortOrder: zod.int().describe('Sort order'),
            practice: zod
              .enum(['ROAD', 'GRAVEL', 'MTB'])
              .optional()
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            routeSlug: zod
              .string()
              .optional()
              .describe(
                'Slug of the route the group keeps, copied onto the rides created from the template. Null: none, or it can no longer be used (routeUnavailable).'
              ),
            leader: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .optional()
              .describe(
                "The member the group keeps as its leader. Null: none — render nothing, never the template's creator —, or they left the team (leaderUnavailable), or the team has no capitaines (TeamDetailDto.enableGroupLeader)."
              ),
            routeUnavailable: zod
              .boolean()
              .describe(
                'A route is stored but cannot be used: deleted, or TEAM while the template is not.'
              ),
            leaderUnavailable: zod
              .boolean()
              .describe(
                'A leader is stored but is no longer a member of the team. False when the team has no capitaines.'
              ),
          })
          .describe('Ride template group information')
      )
      .describe('Template groups'),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's RIDE tags of the template, sorted by label. Copied onto a ride created from it: a client prefills the ride's tagIds with them, editable before and after."
      ),
    nextNumber: zod
      .int()
      .optional()
      .describe(
        "The number the next ride created from this template takes: a client prefills the ride's name with « name #nextNumber » and sends RideRequest.templateId, which raises it by one. Null: the template numbers nothing."
      ),
    startPlace: zod
      .object({
        id: zod.string().describe('Place ID (TSID)'),
        name: zod.string(),
        address: zod.string().optional(),
        link: zod.string().optional(),
        startPlace: zod.boolean(),
        endPlace: zod.boolean(),
        geometry: zod
          .object({
            type: zod.enum(['Point']),
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
          })
          .optional()
          .describe('Location coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Start place, prefilled on a ride created from this template.'),
    endPlace: zod
      .object({
        id: zod.string().describe('Place ID (TSID)'),
        name: zod.string(),
        address: zod.string().optional(),
        link: zod.string().optional(),
        startPlace: zod.boolean(),
        endPlace: zod.boolean(),
        geometry: zod
          .object({
            type: zod.enum(['Point']),
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
          })
          .optional()
          .describe('Location coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('End place, prefilled on a ride created from this template.'),
  })
  .describe('Ride template response')

/**
 * Get detailed ride template information
 * @summary Get ride template
 */
export const GetTemplateParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  templateSlug: zod.string().describe('Template URL slug'),
})

export const GetTemplateResponse = zod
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
    id: zod.string().describe('Template ID (TSID)'),
    slug: zod.string().describe('Template slug'),
    name: zod.string().describe('Template name'),
    markdown: zod.string().describe('Template description (markdown)'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Default status'),
    createdAt: zod.iso.datetime({ offset: true }).describe('Creation timestamp'),
    updatedAt: zod.iso.datetime({ offset: true }).describe('Last update timestamp'),
    groupCount: zod.int().describe('Number of groups'),
    groups: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Group ID (TSID)'),
            name: zod.string().describe('Group name'),
            time: zod.string().optional(),
            averageSpeed: zod.number().optional().describe('Average speed in km/h'),
            maxParticipants: zod
              .int()
              .optional()
              .describe(
                'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
              ),
            sortOrder: zod.int().describe('Sort order'),
            practice: zod
              .enum(['ROAD', 'GRAVEL', 'MTB'])
              .optional()
              .describe('What the group rides, when the organiser said so; absent otherwise.'),
            routeSlug: zod
              .string()
              .optional()
              .describe(
                'Slug of the route the group keeps, copied onto the rides created from the template. Null: none, or it can no longer be used (routeUnavailable).'
              ),
            leader: zod
              .object({
                id: zod.string().describe('User ID (TSID)'),
                displayName: zod.string().describe('User display name'),
                avatarUrl: zod.string().optional().describe('User avatar URL'),
              })
              .optional()
              .describe(
                "The member the group keeps as its leader. Null: none — render nothing, never the template's creator —, or they left the team (leaderUnavailable), or the team has no capitaines (TeamDetailDto.enableGroupLeader)."
              ),
            routeUnavailable: zod
              .boolean()
              .describe(
                'A route is stored but cannot be used: deleted, or TEAM while the template is not.'
              ),
            leaderUnavailable: zod
              .boolean()
              .describe(
                'A leader is stored but is no longer a member of the team. False when the team has no capitaines.'
              ),
          })
          .describe('Ride template group information')
      )
      .describe('Template groups'),
    tags: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Tag ID (TSID)'),
            label: zod.string().describe('Label, at most 32 characters'),
            color: zod
              .enum(['INDIGO', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GRAPE', 'TEAL', 'GRAY'])
              .describe('Colour family'),
          })
          .describe('A team tag on a content')
      )
      .describe(
        "The team's RIDE tags of the template, sorted by label. Copied onto a ride created from it: a client prefills the ride's tagIds with them, editable before and after."
      ),
    nextNumber: zod
      .int()
      .optional()
      .describe(
        "The number the next ride created from this template takes: a client prefills the ride's name with « name #nextNumber » and sends RideRequest.templateId, which raises it by one. Null: the template numbers nothing."
      ),
    startPlace: zod
      .object({
        id: zod.string().describe('Place ID (TSID)'),
        name: zod.string(),
        address: zod.string().optional(),
        link: zod.string().optional(),
        startPlace: zod.boolean(),
        endPlace: zod.boolean(),
        geometry: zod
          .object({
            type: zod.enum(['Point']),
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
          })
          .optional()
          .describe('Location coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Start place, prefilled on a ride created from this template.'),
    endPlace: zod
      .object({
        id: zod.string().describe('Place ID (TSID)'),
        name: zod.string(),
        address: zod.string().optional(),
        link: zod.string().optional(),
        startPlace: zod.boolean(),
        endPlace: zod.boolean(),
        geometry: zod
          .object({
            type: zod.enum(['Point']),
            coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
          })
          .optional()
          .describe('Location coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('End place, prefilled on a ride created from this template.'),
  })
  .describe('Ride template response')

/**
 * Soft delete a ride template. Requires organizer permissions.
 * @summary Delete ride template
 */
export const DeleteTemplateParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  templateSlug: zod.string().describe('Template URL slug'),
})

export const DeleteTemplateResponse = zod.void()

/**
 * A programme of rides: one draft ride per date, made from the template (numbered name, text, visibility, places, tags, groups with a copy of the route and leader they keep). Nobody is notified at creation. Without publication no ride is scheduled; with it each ride publishes itself at its own publishAt. A route or a leader that can no longer be used is left out (routeUnavailable, leaderUnavailable on the template's groups) and never refuses the request. Numbered on from the template's nextNumber in chronological order, the counter raised once by the number of rides. All or nothing. Requires organizer permissions.
 * @summary Create rides from a ride template
 */
export const CreateRidesFromTemplateParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
  templateSlug: zod.string().describe('Template URL slug'),
})

export const createRidesFromTemplateBodyDateTimesMin = 1
export const createRidesFromTemplateBodyDateTimesMax = 26

export const createRidesFromTemplateBodyPublicationDaysBeforeMin = 0
export const createRidesFromTemplateBodyPublicationDaysBeforeMax = 30

export const CreateRidesFromTemplateBody = zod
  .object({
    dateTimes: zod
      .array(
        zod
          .string()
          .describe(
            'Wall time without offset (2026-10-11T08:00:00), in the zone the backend resolves for the entity. An instant with Z or an offset is refused with a 400.'
          )
      )
      .min(createRidesFromTemplateBodyDateTimesMin)
      .max(createRidesFromTemplateBodyDateTimesMax)
      .describe(
        "The rides' dates, 1 to 26, all distinct, each a wall time without offset read in the ride's zone like RideRequest.dateTime. In any order: the rides are numbered in chronological order."
      ),
    publication: zod
      .object({
        daysBefore: zod
          .int()
          .min(createRidesFromTemplateBodyPublicationDaysBeforeMin)
          .max(createRidesFromTemplateBodyPublicationDaysBeforeMax)
          .describe("Days before the ride's date, 0 to 30"),
        time: zod.string().describe("Wall time of the publication, in the ride's zone"),
      })
      .optional()
      .describe(
        "When each ride publishes itself: daysBefore days before its date, at time, both in the ride's zone. The team is notified ride by ride, at that moment. A ride whose computed time is already past, or not before its first group leaves, stays a draft with no publishAt. Omitted: no ride is scheduled."
      ),
  })
  .describe('Rides to create from a ride template, one per date')

export const createRidesFromTemplateResponseRidesItemMediaMarkdownMax = 100000

export const CreateRidesFromTemplateResponse = zod
  .object({
    rides: zod
      .array(
        zod
          .object({
            type: zod.enum(['RIDE']),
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
            id: zod.string().describe('Publication ID (TSID)'),
            slug: zod.string().describe('Publication URL slug'),
            name: zod.string().describe('Publication name'),
            media: zod
              .object({
                markdown: zod
                  .string()
                  .max(createRidesFromTemplateResponseRidesItemMediaMarkdownMax)
                  .describe('Markdown'),
                assets: zod
                  .object({
                    logo: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Logo'),
                    images: zod
                      .array(
                        zod.object({
                          id: zod.string().describe('ID (TSID)'),
                          fileName: zod.string().describe('Filename'),
                          contentType: zod.string().describe('Content-Type'),
                          url: zod
                            .string()
                            .describe(
                              'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                            ),
                          imageUrl: zod
                            .string()
                            .optional()
                            .describe(
                              'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                            ),
                          imageDimensions: zod
                            .object({
                              width: zod.int().optional(),
                              height: zod.int().optional(),
                            })
                            .optional()
                            .describe('image dimensions'),
                          size: zod
                            .int()
                            .optional()
                            .describe(
                              'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                            ),
                          trackExtent: zod
                            .object({
                              width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                              height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            })
                            .optional()
                            .describe(
                              'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                            ),
                        })
                      )
                      .describe('Images'),
                    attachments: zod
                      .array(
                        zod.object({
                          id: zod.string().describe('ID (TSID)'),
                          fileName: zod.string().describe('Filename'),
                          contentType: zod.string().describe('Content-Type'),
                          url: zod
                            .string()
                            .describe(
                              'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                            ),
                          imageUrl: zod
                            .string()
                            .optional()
                            .describe(
                              'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                            ),
                          imageDimensions: zod
                            .object({
                              width: zod.int().optional(),
                              height: zod.int().optional(),
                            })
                            .optional()
                            .describe('image dimensions'),
                          size: zod
                            .int()
                            .optional()
                            .describe(
                              'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                            ),
                          trackExtent: zod
                            .object({
                              width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                              height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            })
                            .optional()
                            .describe(
                              'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                            ),
                        })
                      )
                      .describe('Attachments'),
                    originalGpx: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Original GPX'),
                    gpx: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('GPX'),
                    fit: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('FIT'),
                    thumbnailLight: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Light thumbnail'),
                    thumbnailDark: zod
                      .object({
                        id: zod.string().describe('ID (TSID)'),
                        fileName: zod.string().describe('Filename'),
                        contentType: zod.string().describe('Content-Type'),
                        url: zod
                          .string()
                          .describe(
                            'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                          ),
                        imageUrl: zod
                          .string()
                          .optional()
                          .describe(
                            'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                          ),
                        imageDimensions: zod
                          .object({
                            width: zod.int().optional(),
                            height: zod.int().optional(),
                          })
                          .optional()
                          .describe('image dimensions'),
                        size: zod
                          .int()
                          .optional()
                          .describe(
                            'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                          ),
                        trackExtent: zod
                          .object({
                            width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                            height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                          })
                          .optional()
                          .describe(
                            'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                          ),
                      })
                      .optional()
                      .describe('Dark thumbnail'),
                  })
                  .describe('Assets'),
              })
              .describe('Publication media'),
            excerpt: zod
              .string()
              .optional()
              .describe(
                "Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter."
              ),
            dateTime: zod.iso
              .datetime({ offset: true })
              .describe(
                "The ride's own time, which a group without a time of its own leaves at (RideGroupDto.startAt holds each group's). The first departure may be another: a group can leave before or after. Not the publication date — that is publishAt for a scheduled one."
              ),
            timezone: zod
              .string()
              .describe(
                "IANA zone the ride's times were entered in and read in: its start place's, else the start of the route of its first group (in sort order) that has one, else the team's. dateTime, publishAt, endDateTime and the groups' startAt are rendezvous in this zone."
              ),
            endDateTime: zod.iso
              .datetime({ offset: true })
              .describe(
                "When the ride is over, computed by the server: the latest of its groups, each one its departure plus its own route's length at its average speed — or plus 3 hours when the group has no speed or no route, and for a ride with no group. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read."
              ),
            status: zod.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).describe('Publication status'),
            version: zod
              .int()
              .describe(
                'Revision counter of the ride, raised by every save of the ride or of its groups and by a scheduled publication. Sent back as RideRequest.expectedVersion, it makes a stale save fail with 409 RIDE_VERSION_CONFLICT instead of overwriting.'
              ),
            finished: zod
              .boolean()
              .describe(
                "Whether the ride has left, computed by the server when the response is built: the departure that concerns the caller has passed — their group's startAt when they are registered, else the earliest startAt of the groups, else dateTime. Says nothing of the arrival. Independent of status — a past cancelled ride is both CANCELLED and finished."
              ),
            visibility: zod
              .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
              .describe('Visibility level'),
            publishAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe('Publication timestamp'),
            createdAt: zod.iso.datetime({ offset: true }).optional().describe('Creation timestamp'),
            updatedAt: zod.iso
              .datetime({ offset: true })
              .describe(
                "Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it."
              ),
            participantCount: zod.int().describe('Number of participants'),
            groupCount: zod.int().describe('Number of groups'),
            groups: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('Group ID (TSID)'),
                    name: zod.string().describe('Group name'),
                    time: zod
                      .string()
                      .optional()
                      .describe(
                        "Deprecated in favour of startAt, for display: the group's start as a wall time of the ride's zone, null when it leaves with the ride. What an editor sends back as GroupRequest.time."
                      ),
                    startAt: zod.iso
                      .datetime({ offset: true })
                      .describe(
                        "When the group leaves: its time on the ride's local date in the ride's zone — the next day when that time is more than 12 h before the ride's —, the ride's dateTime when it has no time of its own."
                      ),
                    routeSlug: zod.string().optional().describe('Route slug'),
                    averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                    maxParticipants: zod
                      .int()
                      .optional()
                      .describe(
                        'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                      ),
                    countParticipants: zod.int().describe('Current number of participants'),
                    participants: zod
                      .array(
                        zod
                          .object({
                            id: zod.string().describe('User ID (TSID)'),
                            displayName: zod.string().describe('User display name'),
                            avatarUrl: zod.string().optional().describe('User avatar URL'),
                          })
                          .describe('Public user information (limited fields)')
                      )
                      .describe(
                        'The first participants of the group (at most 8), earliest registrations first — enough to draw avatars. countParticipants is the total; the whole list is paginated and searched by GET …/rides/{rideSlug}/participants?groupId=. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                      ),
                    sortOrder: zod.int().describe('Sort order'),
                    registered: zod
                      .boolean()
                      .describe(
                        'Whether the current user is registered in THIS group. False if anonymous.'
                      ),
                    full: zod
                      .boolean()
                      .describe(
                        'Whether the group has reached maxParticipants. False when maxParticipants is not set, or when the team does not manage group sizes.'
                      ),
                    distance: zod
                      .number()
                      .optional()
                      .describe('Distance in meters of the group route, if it has one'),
                    elevationGain: zod
                      .number()
                      .optional()
                      .describe('Total elevation gain in meters of the group route, if it has one'),
                    leader: zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .optional()
                      .describe(
                        "The member who leads this group, when one is designated. Null means no leader was designated — render nothing rather than falling back on the ride's creator, who is the same person on every group of the ride. Also null for a caller who is not a member of the team: member names are never sent to anyone else. Null as well when the team has no capitaines (TeamDetailDto.enableGroupLeader)."
                      ),
                    thumbnailLightUrl: zod
                      .string()
                      .optional()
                      .describe(
                        'Thumbnail URL (light) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                      ),
                    thumbnailDarkUrl: zod
                      .string()
                      .optional()
                      .describe(
                        'Thumbnail URL (dark) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                      ),
                    thumbnailUrl: zod
                      .string()
                      .optional()
                      .describe(
                        "The one thumbnail of the group route to show when the client does not theme its cards: the light variant if there is one, else the dark one. Null when the group has no route or its route has no thumbnail — the ride's own thumbnail is then the one to fall back on. Opaque URL: may carry a query string; substitute {size} only."
                      ),
                    thumbnailExtent: zod
                      .object({
                        width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                        height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      })
                      .optional()
                      .describe(
                        'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                      ),
                    gpsSyncStatuses: zod
                      .array(
                        zod
                          .object({
                            serviceType: zod
                              .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                              .describe('GPS service'),
                            state: zod
                              .enum([
                                'SENT',
                                'OUTDATED',
                                'PENDING',
                                'FAILING',
                                'RECONNECT_REQUIRED',
                              ])
                              .describe(
                                'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
                              ),
                            syncedAt: zod.iso
                              .datetime({ offset: true })
                              .optional()
                              .describe(
                                'When the route was last sent to the service successfully. Absent while it never was.'
                              ),
                          })
                          .describe(
                            "Where the route stands at one of the caller's automatically synced services"
                          )
                      )
                      .optional()
                      .describe(
                        "Where the group's route stands at each of the caller's GPS services whose automatic sync is on and which hold it, sorted by service. Only ever about the caller's own connections. Absent when there is none: anonymous caller, no such service, no route."
                      ),
                    estimatedArrival: zod.iso
                      .datetime({ offset: true })
                      .optional()
                      .describe(
                        'When the group is expected back: startAt plus the length of its route at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime.'
                      ),
                    estimatedDurationMinutes: zod
                      .int()
                      .optional()
                      .describe(
                        'Minutes from startAt to estimatedArrival, rounded. Absent when estimatedArrival is.'
                      ),
                    practice: zod
                      .enum(['ROAD', 'GRAVEL', 'MTB'])
                      .optional()
                      .describe(
                        'What the group rides, when the organiser said so; absent otherwise.'
                      ),
                    rollCall: zod
                      .object({
                        opensAt: zod.iso
                          .datetime({ offset: true })
                          .describe('When the roll call opens'),
                        closesAt: zod.iso
                          .datetime({ offset: true })
                          .describe('When the roll call closes'),
                      })
                      .optional()
                      .describe(
                        "When this group's roll call is open. Only on the ride detail, and only for who may call it (GET …/groups/{groupId}/roll-call): an organizer, a platform administrator or the group's capitaine, the team having it on and the ride published. Null for everyone else, in lists, and for an application or a device. Since 23.6.0"
                      ),
                  })
                  .describe('Ride group information')
              )
              .describe('Ride groups'),
            groupSummaries: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('Group ID (TSID)'),
                    name: zod.string().describe('Group name'),
                    time: zod
                      .string()
                      .optional()
                      .describe("Start time of the group, when it differs from the ride's"),
                    startAt: zod.iso
                      .datetime({ offset: true })
                      .describe(
                        'When the group leaves, as RideGroupDto.startAt. Replaces time, kept for the clients that still read it.'
                      ),
                    averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                    countParticipants: zod.int().describe('Current number of participants'),
                    maxParticipants: zod
                      .int()
                      .optional()
                      .describe(
                        'Maximum participants, null when the group is uncapped or when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity)'
                      ),
                    full: zod
                      .boolean()
                      .describe(
                        'Whether the group has reached maxParticipants. False when maxParticipants is not set or when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                      ),
                    routeSlug: zod
                      .string()
                      .optional()
                      .describe('Slug of the group route, if it has one'),
                    distance: zod
                      .number()
                      .optional()
                      .describe('Distance in meters of the group route, if it has one'),
                    elevationGain: zod
                      .number()
                      .optional()
                      .describe('Total elevation gain in meters of the group route, if it has one'),
                    sortOrder: zod.int().describe('Sort order'),
                  })
                  .describe(
                    "One group of a ride, as a list row shows it: name, pace and fill. Same figures as the matching entry of the detail's groups, without the participants nor the leader."
                  )
              )
              .describe(
                'Every group of the ride in sort order, as a card shows it: name, pace, start time and fill (countParticipants against maxParticipants). Filled on list rows too, where groups is empty — a card draws its per-group fill bars without opening the ride. Carries no leader nor participants: those are on groups, in the detail.'
              ),
            distance: zod
              .number()
              .optional()
              .describe(
                'Distance in meters of the route of the first group of the ride (in sort order) that has one. Null when no group has a route.'
              ),
            elevationGain: zod
              .number()
              .optional()
              .describe(
                'Total elevation gain in meters, from the same route as distance. Null when no group has a route.'
              ),
            surfaceType: zod
              .enum(['ROAD', 'GRAVEL', 'MTB', 'MIXED'])
              .optional()
              .describe(
                'Surface type, from the same route as distance. Null when no group has a route.'
              ),
            displayDistance: zod
              .number()
              .optional()
              .describe(
                "The distance in meters a card shows to the caller, computed by the server: the route of the group they joined when they are registered; otherwise the route every group of the ride rides; otherwise null — groups on different routes and caller not registered, a group without a route, or no group at all. Anonymous and non-member callers get the not-registered answer. Same value on list rows and on the detail; clients show it as is instead of choosing between distance, registeredGroup.distance and the groups'."
              ),
            displayElevationGain: zod
              .number()
              .optional()
              .describe(
                'The elevation gain in meters a card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is.'
              ),
            startPlace: zod
              .object({
                id: zod.string().describe('Place ID (TSID)'),
                name: zod.string(),
                address: zod.string().optional(),
                link: zod.string().optional(),
                startPlace: zod.boolean(),
                endPlace: zod.boolean(),
                geometry: zod
                  .object({
                    type: zod.enum(['Point']),
                    coordinates: zod
                      .array(zod.number())
                      .describe('Coordinates [longitude, latitude]'),
                  })
                  .optional()
                  .describe('Location coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('Start place'),
            endPlace: zod
              .object({
                id: zod.string().describe('Place ID (TSID)'),
                name: zod.string(),
                address: zod.string().optional(),
                link: zod.string().optional(),
                startPlace: zod.boolean(),
                endPlace: zod.boolean(),
                geometry: zod
                  .object({
                    type: zod.enum(['Point']),
                    coordinates: zod
                      .array(zod.number())
                      .describe('Coordinates [longitude, latitude]'),
                  })
                  .optional()
                  .describe('Location coordinates [longitude, latitude]'),
              })
              .optional()
              .describe('End place'),
            topParticipants: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('User ID (TSID)'),
                    displayName: zod.string().describe('User display name'),
                    avatarUrl: zod.string().optional().describe('User avatar URL'),
                  })
                  .describe('Public user information (limited fields)')
              )
              .describe(
                'Preview of first participants (max 5). Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
              ),
            thumbnailLightUrl: zod
              .string()
              .optional()
              .describe(
                'Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.'
              ),
            thumbnailDarkUrl: zod
              .string()
              .optional()
              .describe(
                'Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.'
              ),
            thumbnailUrl: zod
              .string()
              .optional()
              .describe(
                'The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.'
              ),
            thumbnailExtent: zod
              .object({
                width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                height: zod.number().describe('Fraction of the side, in ]0, 1]'),
              })
              .optional()
              .describe(
                'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
              ),
            deleted: zod.boolean().describe('Whether the ride is soft-deleted'),
            registered: zod
              .boolean()
              .describe(
                "Whether the current user is registered in one of this ride's groups. False if anonymous."
              ),
            registeredGroupId: zod
              .string()
              .optional()
              .describe('ID (TSID) of the group the current user joined, null if not registered'),
            registeredGroup: zod
              .object({
                id: zod.string().describe('Group ID (TSID)'),
                name: zod.string().describe('Group name'),
                time: zod
                  .string()
                  .optional()
                  .describe(
                    "Deprecated in favour of startAt, for display: the group's start as a wall time of the ride's zone, null when it leaves with the ride. What an editor sends back as GroupRequest.time."
                  ),
                startAt: zod.iso
                  .datetime({ offset: true })
                  .describe(
                    "When the group leaves: its time on the ride's local date in the ride's zone — the next day when that time is more than 12 h before the ride's —, the ride's dateTime when it has no time of its own."
                  ),
                routeSlug: zod.string().optional().describe('Route slug'),
                averageSpeed: zod.number().optional().describe('Average speed in km/h'),
                maxParticipants: zod
                  .int()
                  .optional()
                  .describe(
                    'Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).'
                  ),
                countParticipants: zod.int().describe('Current number of participants'),
                participants: zod
                  .array(
                    zod
                      .object({
                        id: zod.string().describe('User ID (TSID)'),
                        displayName: zod.string().describe('User display name'),
                        avatarUrl: zod.string().optional().describe('User avatar URL'),
                      })
                      .describe('Public user information (limited fields)')
                  )
                  .describe(
                    'The first participants of the group (at most 8), earliest registrations first — enough to draw avatars. countParticipants is the total; the whole list is paginated and searched by GET …/rides/{rideSlug}/participants?groupId=. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.'
                  ),
                sortOrder: zod.int().describe('Sort order'),
                registered: zod
                  .boolean()
                  .describe(
                    'Whether the current user is registered in THIS group. False if anonymous.'
                  ),
                full: zod
                  .boolean()
                  .describe(
                    'Whether the group has reached maxParticipants. False when maxParticipants is not set, or when the team does not manage group sizes.'
                  ),
                distance: zod
                  .number()
                  .optional()
                  .describe('Distance in meters of the group route, if it has one'),
                elevationGain: zod
                  .number()
                  .optional()
                  .describe('Total elevation gain in meters of the group route, if it has one'),
                leader: zod
                  .object({
                    id: zod.string().describe('User ID (TSID)'),
                    displayName: zod.string().describe('User display name'),
                    avatarUrl: zod.string().optional().describe('User avatar URL'),
                  })
                  .optional()
                  .describe(
                    "The member who leads this group, when one is designated. Null means no leader was designated — render nothing rather than falling back on the ride's creator, who is the same person on every group of the ride. Also null for a caller who is not a member of the team: member names are never sent to anyone else. Null as well when the team has no capitaines (TeamDetailDto.enableGroupLeader)."
                  ),
                thumbnailLightUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (light) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailDarkUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Thumbnail URL (dark) of the group route, if it has one. Opaque URL: may carry a query string; substitute {size} only.'
                  ),
                thumbnailUrl: zod
                  .string()
                  .optional()
                  .describe(
                    "The one thumbnail of the group route to show when the client does not theme its cards: the light variant if there is one, else the dark one. Null when the group has no route or its route has no thumbnail — the ride's own thumbnail is then the one to fall back on. Opaque URL: may carry a query string; substitute {size} only."
                  ),
                thumbnailExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.'
                  ),
                gpsSyncStatuses: zod
                  .array(
                    zod
                      .object({
                        serviceType: zod
                          .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                          .describe('GPS service'),
                        state: zod
                          .enum(['SENT', 'OUTDATED', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
                          .describe(
                            'SENT: at the service, up to date; OUTDATED: at the service in an older version that nothing will update, send it again; PENDING: to be sent or updated shortly; FAILING: the last attempt failed (a few retries, then it waits for the route to change); RECONNECT_REQUIRED: the connection must be renewed'
                          ),
                        syncedAt: zod.iso
                          .datetime({ offset: true })
                          .optional()
                          .describe(
                            'When the route was last sent to the service successfully. Absent while it never was.'
                          ),
                      })
                      .describe(
                        "Where the route stands at one of the caller's automatically synced services"
                      )
                  )
                  .optional()
                  .describe(
                    "Where the group's route stands at each of the caller's GPS services whose automatic sync is on and which hold it, sorted by service. Only ever about the caller's own connections. Absent when there is none: anonymous caller, no such service, no route."
                  ),
                estimatedArrival: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe(
                    'When the group is expected back: startAt plus the length of its route at its averageSpeed. Absent when it has no route or no averageSpeed — no default speed here. Known whatever the forecast window, unlike WeatherLegDto.arrivalTime.'
                  ),
                estimatedDurationMinutes: zod
                  .int()
                  .optional()
                  .describe(
                    'Minutes from startAt to estimatedArrival, rounded. Absent when estimatedArrival is.'
                  ),
                practice: zod
                  .enum(['ROAD', 'GRAVEL', 'MTB'])
                  .optional()
                  .describe('What the group rides, when the organiser said so; absent otherwise.'),
                rollCall: zod
                  .object({
                    opensAt: zod.iso
                      .datetime({ offset: true })
                      .describe('When the roll call opens'),
                    closesAt: zod.iso
                      .datetime({ offset: true })
                      .describe('When the roll call closes'),
                  })
                  .optional()
                  .describe(
                    "When this group's roll call is open. Only on the ride detail, and only for who may call it (GET …/groups/{groupId}/roll-call): an organizer, a platform administrator or the group's capitaine, the team having it on and the ride published. Null for everyone else, in lists, and for an application or a device. Since 23.6.0"
                  ),
              })
              .optional()
              .describe(
                'The group the current user joined, in full — the same object as the matching entry of groups. Null if not registered or anonymous. Set on list rows too, where groups is empty: a client rendering "my next ride" needs no second request for its group. Its leader is the group\'s own, null when none was designated.'
              ),
            full: zod
              .boolean()
              .describe(
                'Whether every group of the ride has reached its capacity. False when the ride has no group, or when at least one group has no maxParticipants.'
              ),
            maxParticipants: zod
              .int()
              .optional()
              .describe(
                'Capacity of the whole ride: the sum of its groups\' maxParticipants, to render participantCount against it ("12/40"). Null when the ride has no group, or when at least one group has no maxParticipants — the ride then has no overall limit, and is never full. Set on list rows too, where groups is empty.'
              ),
            commentCount: zod
              .int()
              .optional()
              .describe(
                'Number of comments, replies included. Absent when the caller may not read the comments of this ride — comments are members-only, so an outsider is told nothing, not even zero.'
              ),
            tags: zod
              .array(
                zod
                  .object({
                    id: zod.string().describe('Tag ID (TSID)'),
                    label: zod.string().describe('Label, at most 32 characters'),
                    color: zod
                      .enum([
                        'INDIGO',
                        'BLUE',
                        'GREEN',
                        'RED',
                        'YELLOW',
                        'ORANGE',
                        'GRAPE',
                        'TEAL',
                        'GRAY',
                      ])
                      .describe('Colour family'),
                  })
                  .describe('A team tag on a content')
              )
              .describe(
                "The team's RIDE tags the ride carries, sorted by label. Empty when it carries none."
              ),
            weather: zod
              .object({
                status: zod
                  .enum([
                    'OK',
                    'STALE',
                    'NOT_YET_AVAILABLE',
                    'UNAVAILABLE',
                    'NO_LOCATION',
                    'OUT_OF_RANGE',
                  ])
                  .describe('OK, STALE or NOT_YET_AVAILABLE'),
                availableFrom: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe(
                    'For NOT_YET_AVAILABLE: when the forecast opens, seven days before the departure'
                  ),
                weatherCode: zod.int().optional().describe('WMO code at the departure hour'),
                condition: zod
                  .enum([
                    'CLEAR',
                    'MOSTLY_CLEAR',
                    'PARTLY_CLOUDY',
                    'OVERCAST',
                    'FOG',
                    'DRIZZLE',
                    'RAIN',
                    'HEAVY_RAIN',
                    'FREEZING_RAIN',
                    'SHOWERS',
                    'SNOW',
                    'THUNDERSTORM',
                  ])
                  .optional()
                  .describe(
                    'weatherCode folded into a condition, same table as WeatherConditionsDto.condition'
                  ),
                daylight: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Whether the departure itself (not the round model hour read for it) is between sunrise and sunset'
                  ),
                temperature: zod
                  .number()
                  .optional()
                  .describe('Air temperature at the departure hour, °C'),
                temperatureMin: zod
                  .number()
                  .optional()
                  .describe('Lowest temperature over the window, °C'),
                temperatureMax: zod
                  .number()
                  .optional()
                  .describe('Highest temperature over the window, °C'),
                maxPrecipitationProbability: zod
                  .int()
                  .optional()
                  .describe(
                    'Highest probability of precipitation over the window, %. Absent when the model gives none.'
                  ),
                wind: zod
                  .object({
                    speed: zod.number().describe('Mean wind speed, km/h'),
                    gusts: zod
                      .number()
                      .optional()
                      .describe('Gusts, km/h. Absent when the model gives none.'),
                    direction: zod
                      .number()
                      .describe(
                        'Direction the wind comes FROM, degrees clockwise from north (0 = from the north, 90 = from the east)'
                      ),
                    compass: zod
                      .enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
                      .describe(
                        'direction on the eight-point rose, still the direction the wind comes FROM'
                      ),
                  })
                  .optional()
                  .describe('Wind at the departure hour'),
                rainAlert: zod
                  .object({
                    probability: zod.int().describe('Probability of precipitation then, % (0–100)'),
                    time: zod.iso
                      .datetime({ offset: true })
                      .describe('When — the passage at the checkpoint, or the hour'),
                    distance: zod
                      .number()
                      .optional()
                      .describe(
                        "Where, metres from the start of the leg. Absent in a ride's summary, which only knows the departure point."
                      ),
                    condition: zod
                      .enum([
                        'CLEAR',
                        'MOSTLY_CLEAR',
                        'PARTLY_CLOUDY',
                        'OVERCAST',
                        'FOG',
                        'DRIZZLE',
                        'RAIN',
                        'HEAVY_RAIN',
                        'FREEZING_RAIN',
                        'SHOWERS',
                        'SNOW',
                        'THUNDERSTORM',
                      ])
                      .describe('The condition forecast then'),
                  })
                  .optional()
                  .describe(
                    "The first hour of the window with rain likely (50 % or more). Its distance is absent on a ride's summary, present on a trip stage's (the checkpoint's)"
                  ),
                timezone: zod
                  .string()
                  .optional()
                  .describe(
                    "IANA zone the times of this summary (rain alert) are read in, as rendezvous with no zone mention. Set on a trip's card, where it is its next stage's zone — not TripDto.timezone, the first stage's. Absent elsewhere: the owner's timezone (RideDto, TripStageDto) applies."
                  ),
              })
              .optional()
              .describe(
                'The weather line of a card: the meeting point, over the window from the departure to the estimated arrival of the last group. Absent when there is nothing to show — finished or cancelled ride, no place, forecast not in cache yet; present only with status OK, STALE or NOT_YET_AVAILABLE. The full forecast is getRideWeather.'
              ),
            templateId: zod
              .string()
              .optional()
              .describe(
                "The ride template this ride was created from (RideRequest.templateId at creation), or was attached to since (RideRequest.templateId on an update), so that a ride made again from it carries on the template's numbering. Null for a ride created without one or before this was kept, and once the template is deleted. An update never detaches it."
              ),
            permissions: zod
              .object({
                canEdit: zod
                  .boolean()
                  .describe(
                    "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
                  ),
                canDelete: zod
                  .boolean()
                  .describe(
                    'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
                  ),
                canRegister: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
                  ),
                canComment: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
                  ),
                canSeeParticipants: zod
                  .boolean()
                  .optional()
                  .describe(
                    'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
                  ),
                canReport: zod
                  .boolean()
                  .optional()
                  .describe(
                    "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
                  ),
                allowedVisibilities: zod
                  .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
                  .optional()
                  .describe(
                    "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
                  ),
                indexable: zod
                  .boolean()
                  .describe(
                    "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
                  ),
              })
              .describe(
                'What the caller may do with the ride: edit, delete, register, comment, see who rides. allowedVisibilities is only on the detail.'
              ),
          })
          .describe('Ride summary data')
      )
      .describe('The rides created, in chronological order'),
  })
  .describe('Rides created from a ride template')
