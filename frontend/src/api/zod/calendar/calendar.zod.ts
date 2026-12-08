import * as zod from 'zod'

/**
 * Get calendar events for all teams the user belongs to
 * @summary Get calendar events
 */
export const GetEventsQueryParams = zod.object({
  from: zod.string().optional().describe('Start date (ISO 8601)'),
  to: zod.string().optional().describe('End date (ISO 8601)'),
})

export const GetEventsResponse = zod
  .object({
    events: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Event ID (TSID)'),
            title: zod.string().describe('Event title'),
            start: zod.iso
              .datetime({ offset: true })
              .describe(
                "Event start date/time. For a ride the caller is registered to, the start of their group (RideGroupDto.startAt), which may differ from the ride's own when the group leaves at its own time; the ride's start (RideDto.dateTime) otherwise. For a trip, TripDto.dateTime. Same value as DTSTART in the iCalendar feeds."
              ),
            end: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'Event end date/time: the end the server computes for a ride (its latest group at its pace, 3 hours when nothing tells) or for a trip stage (its route at its pace, likewise) — the same as RideDto.endDateTime — and for a trip TripDto.endDateTime, the end of its latest stage. On an all-day trip or stage it is still that instant: it occupies every day up to it. Always after start: 3 hours after it when the computed end is not.'
              ),
            allDay: zod.boolean().describe('Is all-day event'),
            type: zod
              .enum(['RIDE', 'TRIP', 'TRIP_STAGE'])
              .describe(
                'Event type. A trip gives one TRIP event over all its days, with or without stages, plus one TRIP_STAGE event per stage.'
              ),
            teamSlug: zod.string().describe('Team slug'),
            teamName: zod.string().describe('Team name'),
            entitySlug: zod.string().describe('Entity slug (ride, trip or stage)'),
            tripSlug: zod.string().optional().describe('Parent trip slug (for stages only)'),
            startPlaceName: zod
              .string()
              .optional()
              .describe(
                'Name of the meeting place, null when the ride or stage has no start place, and always for a trip, whose stages name theirs. The LOCATION of the iCalendar feeds.'
              ),
            distance: zod
              .number()
              .optional()
              .describe(
                'Distance in meters of the attached route — for a ride, that of its first group (in sort order) that has one; for a stage, its own; for a trip, the sum over its stages (TripDto.totalDistance). Null when there is none'
              ),
            elevationGain: zod
              .number()
              .optional()
              .describe(
                'Total elevation gain in meters of the same route or routes as distance, null when there is none'
              ),
            thumbnailUrl: zod
              .string()
              .optional()
              .describe(
                "Thumbnail image URL template (contains a {size} placeholder), light variant preferred. Falls back to the route's thumbnail when the trip or stage has none of its own; a ride has no such fallback. For a client that renders one picture and does not follow a colour scheme; prefer thumbnailLightUrl/thumbnailDarkUrl otherwise. Opaque URL: may carry a query string; substitute {size} only."
              ),
            thumbnailLightUrl: zod
              .string()
              .optional()
              .describe(
                "Light-scheme thumbnail image URL template (contains a {size} placeholder). Null when the event's picture exists only in a dark variant. Opaque URL: may carry a query string; substitute {size} only."
              ),
            thumbnailDarkUrl: zod
              .string()
              .optional()
              .describe(
                "Dark-scheme thumbnail image URL template (contains a {size} placeholder). Null when the event's picture exists only in a light variant. Opaque URL: may carry a query string; substitute {size} only."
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
            registered: zod
              .boolean()
              .describe(
                'Whether the current user is registered to this ride or trip, or to the trip this stage belongs to. False for an anonymous caller.'
              ),
            groupName: zod
              .string()
              .optional()
              .describe(
                'Name of the ride group the current user joined. Null when not registered, and always null for trips and their stages, which have no groups.'
              ),
            status: zod
              .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
              .describe('Publication status of the ride, trip or stage'),
            timezone: zod
              .string()
              .describe(
                "IANA zone of the ride, trip or stage, as its own DTO's timezone: start and end are rendezvous in it. The calendar grid itself stays in the reader's zone."
              ),
            displayDistance: zod
              .number()
              .optional()
              .describe(
                "The distance in meters an agenda card shows to the caller, as RideDto.displayDistance: for a ride, the route of the group they joined when registered, else the route every group rides, else null (groups on different routes, or no route); for a trip stage, the stage's route; for a trip, the same sum as distance. Unlike distance, which is the first group's route whoever reads."
              ),
            displayElevationGain: zod
              .number()
              .optional()
              .describe(
                'The elevation gain in meters an agenda card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is.'
              ),
            finished: zod
              .boolean()
              .describe(
                'Whether the ride, trip or stage is over, computed by the server when the response is built: its end (or its start, when it has no end) has passed. Independent of status.'
              ),
          })
          .describe('Calendar event data')
      )
      .describe('List of calendar events'),
  })
  .describe('Calendar events response')

/**
 * Get ICS calendar feed for all user's teams (requires token)
 * @summary Get global ICS feed
 */
export const GetGlobalIcsFeedQueryParams = zod.object({
  token: zod.string().optional().describe('Calendar access token'),
})

export const GetGlobalIcsFeedResponse = zod.unknown()

/**
 * Get or create the user's calendar token for ICS feed access
 * @summary Get calendar token
 */
export const GetTokenResponse = zod
  .object({
    token: zod.string().describe('ICS feed token (include in URL)'),
    globalFeedUrl: zod.string().describe('Global ICS feed URL'),
    teamFeedUrlTemplate: zod.string().describe('Team-specific feed URL template'),
  })
  .describe('Calendar token information')

/**
 * Regenerate the user's calendar token, invalidating the old one
 * @summary Regenerate calendar token
 */
export const RegenerateTokenResponse = zod
  .object({
    token: zod.string().describe('ICS feed token (include in URL)'),
    globalFeedUrl: zod.string().describe('Global ICS feed URL'),
    teamFeedUrlTemplate: zod.string().describe('Team-specific feed URL template'),
  })
  .describe('Calendar token information')

/**
 * Get calendar events for a specific team
 * @summary Get team calendar events
 */
export const GetTeamEventsParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetTeamEventsQueryParams = zod.object({
  from: zod.string().optional().describe('Start date (ISO 8601)'),
  to: zod.string().optional().describe('End date (ISO 8601)'),
})

export const GetTeamEventsResponse = zod
  .object({
    events: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Event ID (TSID)'),
            title: zod.string().describe('Event title'),
            start: zod.iso
              .datetime({ offset: true })
              .describe(
                "Event start date/time. For a ride the caller is registered to, the start of their group (RideGroupDto.startAt), which may differ from the ride's own when the group leaves at its own time; the ride's start (RideDto.dateTime) otherwise. For a trip, TripDto.dateTime. Same value as DTSTART in the iCalendar feeds."
              ),
            end: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe(
                'Event end date/time: the end the server computes for a ride (its latest group at its pace, 3 hours when nothing tells) or for a trip stage (its route at its pace, likewise) — the same as RideDto.endDateTime — and for a trip TripDto.endDateTime, the end of its latest stage. On an all-day trip or stage it is still that instant: it occupies every day up to it. Always after start: 3 hours after it when the computed end is not.'
              ),
            allDay: zod.boolean().describe('Is all-day event'),
            type: zod
              .enum(['RIDE', 'TRIP', 'TRIP_STAGE'])
              .describe(
                'Event type. A trip gives one TRIP event over all its days, with or without stages, plus one TRIP_STAGE event per stage.'
              ),
            teamSlug: zod.string().describe('Team slug'),
            teamName: zod.string().describe('Team name'),
            entitySlug: zod.string().describe('Entity slug (ride, trip or stage)'),
            tripSlug: zod.string().optional().describe('Parent trip slug (for stages only)'),
            startPlaceName: zod
              .string()
              .optional()
              .describe(
                'Name of the meeting place, null when the ride or stage has no start place, and always for a trip, whose stages name theirs. The LOCATION of the iCalendar feeds.'
              ),
            distance: zod
              .number()
              .optional()
              .describe(
                'Distance in meters of the attached route — for a ride, that of its first group (in sort order) that has one; for a stage, its own; for a trip, the sum over its stages (TripDto.totalDistance). Null when there is none'
              ),
            elevationGain: zod
              .number()
              .optional()
              .describe(
                'Total elevation gain in meters of the same route or routes as distance, null when there is none'
              ),
            thumbnailUrl: zod
              .string()
              .optional()
              .describe(
                "Thumbnail image URL template (contains a {size} placeholder), light variant preferred. Falls back to the route's thumbnail when the trip or stage has none of its own; a ride has no such fallback. For a client that renders one picture and does not follow a colour scheme; prefer thumbnailLightUrl/thumbnailDarkUrl otherwise. Opaque URL: may carry a query string; substitute {size} only."
              ),
            thumbnailLightUrl: zod
              .string()
              .optional()
              .describe(
                "Light-scheme thumbnail image URL template (contains a {size} placeholder). Null when the event's picture exists only in a dark variant. Opaque URL: may carry a query string; substitute {size} only."
              ),
            thumbnailDarkUrl: zod
              .string()
              .optional()
              .describe(
                "Dark-scheme thumbnail image URL template (contains a {size} placeholder). Null when the event's picture exists only in a light variant. Opaque URL: may carry a query string; substitute {size} only."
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
            registered: zod
              .boolean()
              .describe(
                'Whether the current user is registered to this ride or trip, or to the trip this stage belongs to. False for an anonymous caller.'
              ),
            groupName: zod
              .string()
              .optional()
              .describe(
                'Name of the ride group the current user joined. Null when not registered, and always null for trips and their stages, which have no groups.'
              ),
            status: zod
              .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
              .describe('Publication status of the ride, trip or stage'),
            timezone: zod
              .string()
              .describe(
                "IANA zone of the ride, trip or stage, as its own DTO's timezone: start and end are rendezvous in it. The calendar grid itself stays in the reader's zone."
              ),
            displayDistance: zod
              .number()
              .optional()
              .describe(
                "The distance in meters an agenda card shows to the caller, as RideDto.displayDistance: for a ride, the route of the group they joined when registered, else the route every group rides, else null (groups on different routes, or no route); for a trip stage, the stage's route; for a trip, the same sum as distance. Unlike distance, which is the first group's route whoever reads."
              ),
            displayElevationGain: zod
              .number()
              .optional()
              .describe(
                'The elevation gain in meters an agenda card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is.'
              ),
            finished: zod
              .boolean()
              .describe(
                'Whether the ride, trip or stage is over, computed by the server when the response is built: its end (or its start, when it has no end) has passed. Independent of status.'
              ),
          })
          .describe('Calendar event data')
      )
      .describe('List of calendar events'),
  })
  .describe('Calendar events response')

/**
 * Get ICS calendar feed for a specific team (requires token)
 * @summary Get team ICS feed
 */
export const GetTeamIcsFeedParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetTeamIcsFeedQueryParams = zod.object({
  token: zod.string().optional().describe('Calendar access token'),
})

export const GetTeamIcsFeedResponse = zod.unknown()
