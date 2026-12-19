import type { PublicUserDto, RideDto, RideRequest, TeamDetailDto, Visibility } from '@/api/dto'
import type { SheetPersistence as DraftPersistence } from '@/components/common/draft/sheetPersistence'

/** What the ride sheet needs from its page. */
export interface RideFormProps {
  team: TeamDetailDto
  /**
   * The visibilities this content may take, from the entity being edited
   * (`permissions.allowedVisibilities`); the team's list for its kind when absent (creation).
   */
  allowedVisibilities?: Visibility[]
  teamSlug: string
  initialValues: RideRequest
  onCancel: () => void
  currentSlug?: string
  onSlugChange?: (newSlug: string) => Promise<void>
  canEditSlug?: boolean
  /** Display names of the leaders already designated, keyed by user id, for the edit form. */
  initialLeaders?: Record<string, PublicUserDto>
  /**
   * Riders registered to each existing group, keyed by group id, for the edit form: removing a
   * group removes their registrations with it, which the organiser must know before saving.
   */
  participantCounts?: Record<string, number>
  /**
   * The zone the API gave the ride being edited (`RideDto.timezone`), which its wall times were
   * converted in; absent on creation. Labels the date fields until a place or route changes.
   */
  timezone?: string
  /** How the ride sheet saves (docs/LEDGER_*.md WEB-253): the sheet runs the timing, the page the requests. */
  persistence: SheetPersistence
}

/** What the page tells the ride sheet about its saving. */
export type SheetPersistence = Omit<DraftPersistence<RideRequest, RideDto>, 'entity'> & {
  /** The ride when it exists (its version is read live: another save shows up there). */
  ride?: DraftPersistence<RideRequest, RideDto>['entity']
}

/** The groups whose route is being changed: one, or every group of a block of the sheet. */
export interface RouteTarget {
  indices: readonly number[]
}

/** A group (or the ride) whose route another group can take or derive from: one line of the route menu. */
export interface RouteMenuSource {
  /** 'ride' or the group's index as a string: React key and data-testid suffix. */
  key: string
  /** « La sortie » or the group's name. */
  label: string
  routeSlug: string
  /** Metres, for the item's second line. */
  distanceM?: number
}
