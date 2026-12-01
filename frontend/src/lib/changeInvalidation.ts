import type { Query, QueryClient } from '@tanstack/react-query'
import type { ChangeEventDto } from '@/api/dto'
import { ChangeEventDtoType } from '@/api/dto'
import { getGetRideWeatherQueryKey } from '@/api/endpoints/rides/rides'
import { getGetTripWeatherQueryKey } from '@/api/endpoints/trips/trips'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'

/** What a `ChangeEventDto` says happened (`natures` is a list of strings: unknown ones are ignored). */
const Nature = {
  WEATHER: 'WEATHER',
  THUMBNAIL: 'THUMBNAIL',
  TRACK: 'TRACK',
  ELEVATION_HD: 'ELEVATION_HD',
  DELETED: 'DELETED',
  RESTORED: 'RESTORED',
} as const

/** Whether the first element of a key (the URL, for Orval's keys) is `prefix` or lies under it. */
function underUrl(query: Query, prefix: string): boolean {
  const url = query.queryKey[0]
  return typeof url === 'string' && (url === prefix || url.startsWith(`${prefix}/`))
}

/** Every query whose URL is `prefix` or lies under it: a detail, its weather, its groups, its stages. */
function invalidateUnder(queryClient: QueryClient, prefix: string): void {
  void queryClient.invalidateQueries({ predicate: (query) => underUrl(query, prefix) })
}

/**
 * The URL prefixes of what the server computes after a write and pushes a signal for: the weather,
 * the elevation and the thumbnails of rides, trips, routes and GPX previews, and the lists that
 * show them. Authentication (`/api/auth`, `/api/users/me`) and the notifications are not among them.
 * Read from `src/api/endpoints`: every other prefix there is configuration, account, admin or a
 * download.
 */
const COMPUTED_PREFIXES = [
  '/api/teams/',
  '/api/gpx-previews',
  '/api/routes',
  '/api/publications',
  '/api/calendar',
] as const

/**
 * Marks as stale every computed query, after a (re)connection or a `resync`: signals may have been
 * lost, so anything could have changed. Active queries read again, the others at their next use.
 */
export function invalidateComputedQueries(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    predicate: (query) => {
      const url = query.queryKey[0]
      if (typeof url !== 'string') return false
      if (!COMPUTED_PREFIXES.some((p) => url === p.replace(/\/$/, '') || url.startsWith(p))) {
        return false
      }
      return true
    },
  })
}

/**
 * The single table from a change signal to the React Query invalidations it calls for (ledger
 * `WEB-248`, plan `docs/plans/2026-12-01-evenements-de-changement.md` §2.2). The signal carries no
 * content: whatever it names is read again, with the person's own authentication. Orval's keys are
 * arrays whose first element is the URL, so a predicate on that URL covers a detail and everything
 * hanging under it (weather, groups, stages, comments).
 *
 * - `PREVIEW`: everything under `/api/gpx-previews/{id}`.
 * - `ROUTE`: {@link invalidateRouteQueries} (the route, its lists, `/routes/bulk` — which refreshes
 *   the route cards of a ride), the rides and trips of the team (their groups and stages embed the
 *   route's name, distance and thumbnails, and their forecast follows its track), then, for a new
 *   track, a new HD profile, a deletion or a restoration, the team's publications (the end times).
 * - `RIDE` / `TRIP`, `WEATHER` alone: only the weather of the object.
 * - `RIDE` / `TRIP`, `THUMBNAIL` alone: the object and the lists of the team.
 * - `RIDE` / `TRIP`, anything else: the object, its weather, the team's publications and dashboard.
 */
export function invalidateForChange(queryClient: QueryClient, change: ChangeEventDto): void {
  const natures = new Set(change.natures)
  const { team, slug } = change

  if (change.type === ChangeEventDtoType.PREVIEW) {
    invalidateUnder(queryClient, `/api/gpx-previews/${change.id}`)
    return
  }
  if (!team) {
    // A signal we cannot place: everything computed may have changed.
    invalidateComputedQueries(queryClient)
    return
  }

  if (change.type === ChangeEventDtoType.ROUTE) {
    invalidateRouteQueries(queryClient, team, slug)
    // A ride's groups and a trip's stages embed the route (name, distance, thumbnails): any change
    // of the route shows there. Only the active queries read again, so this is cheap.
    invalidateUnder(queryClient, `/api/teams/${team}/rides`)
    invalidateUnder(queryClient, `/api/teams/${team}/trips`)
    if (
      natures.has(Nature.TRACK) ||
      natures.has(Nature.ELEVATION_HD) ||
      natures.has(Nature.DELETED) ||
      natures.has(Nature.RESTORED)
    ) {
      invalidateTeamPublications(queryClient, team)
    }
    return
  }

  const isRide = change.type === ChangeEventDtoType.RIDE
  const kind = isRide ? 'rides' : 'trips'
  const others = [...natures].filter((n) => n !== Nature.WEATHER && n !== Nature.THUMBNAIL)

  if (others.length === 0 && !natures.has(Nature.THUMBNAIL)) {
    // WEATHER alone: nothing but the forecast moved.
    if (slug) {
      void queryClient.invalidateQueries({
        queryKey: isRide
          ? getGetRideWeatherQueryKey(team, slug)
          : getGetTripWeatherQueryKey(team, slug),
      })
    }
    return
  }
  // The object, with its weather, groups and stages under its URL; its own slug unknown, the team's.
  invalidateUnder(queryClient, `/api/teams/${team}/${kind}${slug ? `/${slug}` : ''}`)
  // The lists, the calendars and the dashboard show its thumbnail, its state and its end time.
  void queryClient.invalidateQueries({
    predicate: (query) => query.queryKey[0] === `/api/teams/${team}/${kind}`,
  })
  invalidateTeamPublications(queryClient, team)
}
