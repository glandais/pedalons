import type { CalendarEventType } from './calendarEventType.ts'
import type { Instant } from './instant.ts'
import type { Status } from './status.ts'
import type { TrackExtentDto } from './trackExtentDto.ts'

/**
 * Calendar event data
 */
export interface CalendarEventDto {
  /** Event ID (TSID) */
  id: string
  /** Event title */
  title: string
  /** Event start date/time. For a ride the caller is registered to, the start of their group (RideGroupDto.startAt), which may differ from the ride's own when the group leaves at its own time; the ride's start (RideDto.dateTime) otherwise. For a trip, TripDto.dateTime. Same value as DTSTART in the iCalendar feeds. */
  start: Instant
  /** Event end date/time: the end the server computes for a ride (its latest group at its pace, 3 hours when nothing tells) or for a trip stage (its route at its pace, likewise) — the same as RideDto.endDateTime — and for a trip TripDto.endDateTime, the end of its latest stage. On an all-day trip or stage it is still that instant: it occupies every day up to it. Always after start: 3 hours after it when the computed end is not. */
  end?: Instant
  /** Is all-day event */
  allDay: boolean
  /** Event type. A trip gives one TRIP event over all its days, with or without stages, plus one TRIP_STAGE event per stage. */
  type: CalendarEventType
  /** Team slug */
  teamSlug: string
  /** Team name */
  teamName: string
  /** Entity slug (ride, trip or stage) */
  entitySlug: string
  /** Parent trip slug (for stages only) */
  tripSlug?: string
  /** Name of the meeting place, null when the ride or stage has no start place, and always for a trip, whose stages name theirs. The LOCATION of the iCalendar feeds. */
  startPlaceName?: string
  /** Distance in meters of the attached route — for a ride, that of its first group (in sort order) that has one; for a stage, its own; for a trip, the sum over its stages (TripDto.totalDistance). Null when there is none */
  distance?: number
  /** Total elevation gain in meters of the same route or routes as distance, null when there is none */
  elevationGain?: number
  /** Thumbnail image URL template (contains a {size} placeholder), light variant preferred. Falls back to the route's thumbnail when the trip or stage has none of its own; a ride has no such fallback. For a client that renders one picture and does not follow a colour scheme; prefer thumbnailLightUrl/thumbnailDarkUrl otherwise. Opaque URL: may carry a query string; substitute {size} only. */
  thumbnailUrl?: string
  /** Light-scheme thumbnail image URL template (contains a {size} placeholder). Null when the event's picture exists only in a dark variant. Opaque URL: may carry a query string; substitute {size} only. */
  thumbnailLightUrl?: string
  /** Dark-scheme thumbnail image URL template (contains a {size} placeholder). Null when the event's picture exists only in a light variant. Opaque URL: may carry a query string; substitute {size} only. */
  thumbnailDarkUrl?: string
  /** Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture. */
  thumbnailExtent?: TrackExtentDto
  /** Whether the current user is registered to this ride or trip, or to the trip this stage belongs to. False for an anonymous caller. */
  registered: boolean
  /** Name of the ride group the current user joined. Null when not registered, and always null for trips and their stages, which have no groups. */
  groupName?: string
  /** Publication status of the ride, trip or stage */
  status: Status
  /** IANA zone of the ride, trip or stage, as its own DTO's timezone: start and end are rendezvous in it. The calendar grid itself stays in the reader's zone. */
  timezone: string
  /** The distance in meters an agenda card shows to the caller, as RideDto.displayDistance: for a ride, the route of the group they joined when registered, else the route every group rides, else null (groups on different routes, or no route); for a trip stage, the stage's route; for a trip, the same sum as distance. Unlike distance, which is the first group's route whoever reads. */
  displayDistance?: number
  /** The elevation gain in meters an agenda card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is. */
  displayElevationGain?: number
  /** Whether the ride, trip or stage is over, computed by the server when the response is built: its end (or its start, when it has no end) has passed. Independent of status. */
  finished: boolean
}
