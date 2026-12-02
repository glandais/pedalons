import type { PublicUserDto, RideRequest, TeamDetailDto, Visibility } from '@/api/dto'

/** What the ride form needs, whether it is the previous form (`RideEditor`) or the sheet. */
export interface RideFormProps {
  team: TeamDetailDto
  /**
   * The visibilities this content may take, from the entity being edited
   * (`permissions.allowedVisibilities`); the team's list for its kind when absent (creation).
   */
  allowedVisibilities?: Visibility[]
  teamSlug: string
  initialValues: RideRequest
  onSubmit: (data: RideRequest) => void | Promise<void>
  onCancel: () => void
  isPending: boolean
  submitButtonText?: string
  cancelButtonText?: string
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
}

/** The groups whose route is being changed: one, or every group of a block of the sheet. */
export interface RouteTarget {
  indices: readonly number[]
}
