import type {
  IncompatibleRouteDto,
  PublicUserDto,
  RideDto,
  RideRequest,
  Status,
  TeamDetailDto,
  Visibility,
} from '@/api/dto'
import type { SaveContext } from '../sheet/useRideAutosave'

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
  /**
   * How the ride sheet saves (docs/LEDGER_*.md WEB-253). Absent, the sheet behaves as the previous form:
   * `onSubmit` at « Enregistrer ». `RideEditor` ignores it.
   */
  persistence?: SheetPersistence
  /**
   * The previous form tells whether its fields differ from what it opened with, so a switch to the
   * sheet can ask first (docs/LEDGER_*.md WEB-266). The sheet ignores it: it has `persistence`.
   */
  reportDirty?: (dirty: boolean) => void
}

/** What the page tells the ride sheet about its saving: the sheet runs the timing, the page the requests. */
export interface SheetPersistence {
  /** `draft`: saved as it goes, published at « Publier ». `edit`: a ride already out, saved once. */
  mode: 'draft' | 'edit'
  /** The ride when it exists (its version is read live: another save shows up there). */
  ride?: { id: string; slug: string; version: number; status: Status }
  /** A POST without `ctx.slug`, a PUT with it, the page's mutation and its invalidations. */
  save: (request: RideRequest, ctx: SaveContext) => Promise<RideDto>
  /** After every save, with the routes a visibility replay raised. */
  onSaved?: (ride: RideDto, sent: RideRequest, aligned?: IncompatibleRouteDto[]) => void
  /** A draft was just created and is up to date: the address becomes its own. */
  onCreated?: (ride: RideDto) => void
  /** « Publier » or « Publier les modifications » went through. */
  onPublished: (ride: RideDto) => void
  /**
   * « Supprimer le brouillon »: deletes the ride, nothing else — rejects when it could not. The
   * routes made for it are asked about after (`onDeleted`), a route deleted before it would leave
   * the ride naming nothing if the deletion failed.
   */
  onDeleteDraft: () => void | Promise<void>
  /** The draft is deleted and the questions about its routes are answered: the page leaves. */
  onDeleted?: () => void
  /** « Recharger » after a save by someone else. */
  onReload: () => void
  /** Leaving would lose something: the page's guard reads it. */
  onDirtyChange?: (dirty: boolean) => void
  /** The refusals a dialog answers (the routes to open to the ride's visibility). */
  onRefused?: (
    error: unknown,
    replay: (routes: IncompatibleRouteDto[]) => void,
    dismiss: () => void
  ) => boolean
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
