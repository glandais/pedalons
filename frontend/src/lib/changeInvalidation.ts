import { partialMatchKey, type Query, type QueryClient, type QueryKey } from '@tanstack/react-query'
import type { ChangeEventDto } from '@/api/dto'
import { ChangeEventDtoType } from '@/api/dto'
import { getListMyPreviewsQueryKey } from '@/api/endpoints/gpx-previews/gpx-previews'
import {
  getListAllPublicationsQueryKey,
  getListPublicationsQueryKey,
} from '@/api/endpoints/publications/publications'
import { getGetEventsQueryKey, getGetTeamEventsQueryKey } from '@/api/endpoints/calendar/calendar'
import { getGetRideStoriesQueryKey, getGetRideWeatherQueryKey } from '@/api/endpoints/rides/rides'
import { getGetTeamDashboardQueryKey } from '@/api/endpoints/teams/teams'
import { getGetTripWeatherQueryKey } from '@/api/endpoints/trips/trips'
import { getListMyParticipationsQueryKey } from '@/api/endpoints/users/users'
import { routeQueryKeys } from '@/lib/routeCacheInvalidation'
import { teamPublicationQueryKeys } from '@/lib/teamDashboardCache'

/**
 * The natures a `ChangeEventDto` may carry. The contract says to ignore any other: a signal with no
 * nature of this list changes nothing (the backend never sends an empty list, `ContentChange`).
 */
const Nature = {
  CREATED: 'CREATED',
  EDITED: 'EDITED',
  STATUS: 'STATUS',
  TRACK: 'TRACK',
  ELEVATION_HD: 'ELEVATION_HD',
  DELETED: 'DELETED',
  RESTORED: 'RESTORED',
  WEATHER: 'WEATHER',
  THUMBNAIL: 'THUMBNAIL',
  STORY: 'STORY',
} as const
type NatureName = (typeof Nature)[keyof typeof Nature]

const KNOWN_NATURES: ReadonlySet<string> = new Set(Object.values(Nature))

/** One thing to read again: a test on a query of the cache. */
type Target = (query: Query) => boolean

/** The URL of a query: the first element of Orval's keys. */
function urlOf(query: Query): string | null {
  const url = query.queryKey[0]
  return typeof url === 'string' ? url : null
}

/** An Orval key without its params: every params variant of that URL. */
const byKey =
  (key: QueryKey): Target =>
  (query) =>
    partialMatchKey(query.queryKey, key)

/** A URL and everything under it: a detail, its weather, its groups, its comments. */
const under =
  (prefix: string): Target =>
  (query) => {
    const url = urlOf(query)
    return url !== null && (url === prefix || url.startsWith(`${prefix}/`))
  }

/** The direct children of `parent` (`/api/teams/t/rides/{slug}`), not what hangs under them. */
const childrenOf =
  (parent: string, suffix = ''): Target =>
  (query) => {
    const url = urlOf(query)
    if (url === null || !url.startsWith(`${parent}/`) || !url.endsWith(suffix)) return false
    const middle = url.slice(parent.length + 1, url.length - suffix.length)
    return middle.length > 0 && !middle.includes('/')
  }

/**
 * The views that show the thumbnail of a ride or a trip: the publication lists of the team and of
 * the home feed, the calendars, « Ma prochaine sortie » and the dashboard. Not the counts, which a
 * thumbnail does not move.
 */
function thumbnailViews(team: string): Target[] {
  return [
    getListPublicationsQueryKey(team),
    getListAllPublicationsQueryKey(),
    getGetEventsQueryKey(),
    getGetTeamEventsQueryKey(team),
    getListMyParticipationsQueryKey(),
    getGetTeamDashboardQueryKey(team),
  ].map(byKey)
}

/**
 * What the server computes after a write and pushes a signal for, by URL: the rides, trips, routes,
 * publications, calendar and dashboard of a team, the GPX previews, the cross-team routes,
 * publications and calendar, « Ma prochaine sortie ». Not the rest of a team (members, tags, places,
 * pages, ads, invitations, zone, departure weather), nor authentication, nor the notifications.
 */
const COMPUTED_PREFIXES = [
  '/api/gpx-previews',
  '/api/routes',
  '/api/publications',
  '/api/calendar/events',
  '/api/users/me/participations',
] as const
const COMPUTED_TEAM_PATHS = ['rides', 'trips', 'routes', 'publications', 'calendar', 'dashboard']
/** Under a computed prefix, yet heavy and recomputed by no one but the person: the planner state, the downloads. */
const NOT_COMPUTED_SUFFIXES = ['/planner-state', '/gpx', '/fit', '/ics', '.mvt'] as const

function isComputed(query: Query): boolean {
  const url = urlOf(query)
  if (url === null || NOT_COMPUTED_SUFFIXES.some((s) => url.endsWith(s))) return false
  if (COMPUTED_PREFIXES.some((p) => url === p || url.startsWith(`${p}/`))) return true
  const team = /^\/api\/teams\/[^/]+\/([^/]+)/.exec(url)
  return team !== null && COMPUTED_TEAM_PATHS.includes(team[1])
}

/**
 * Marks as stale every computed query, after a (re)connection or a `resync`: signals may have been
 * lost, so anything computed could have changed. Active queries read again, the others at their
 * next use.
 */
export function invalidateComputedQueries(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ predicate: isComputed })
}

/** What a change of a ride or a trip calls for. */
function publicationTargets(
  team: string,
  slug: string | undefined,
  kind: 'rides' | 'trips',
  natures: ReadonlySet<NatureName>
): Target[] {
  const targets: Target[] = []
  const list = `/api/teams/${team}/${kind}`
  const object = slug ? `${list}/${slug}` : list
  if (natures.has(Nature.WEATHER) && slug) {
    targets.push(
      byKey(
        kind === 'rides'
          ? getGetRideWeatherQueryKey(team, slug)
          : getGetTripWeatherQueryKey(team, slug)
      )
    )
  }
  // A text written after a ride: its own read, nothing else of the ride moved (API-347).
  if (natures.has(Nature.STORY) && kind === 'rides') {
    targets.push(slug ? byKey(getGetRideStoriesQueryKey(team, slug)) : childrenOf(list, '/stories'))
  }
  const content = [...natures].some(
    (n) => n !== Nature.WEATHER && n !== Nature.THUMBNAIL && n !== Nature.STORY
  )
  if (content) {
    // The object with everything under it, every view of the team's publications, and the routes'
    // « Utilisé dans », which names the rides and trips with their date.
    targets.push(under(object))
    targets.push(...teamPublicationQueryKeys(team).map(byKey))
    targets.push(childrenOf(`/api/teams/${team}/routes`, '/usages'))
  } else if (natures.has(Nature.THUMBNAIL)) {
    // The object itself (not its weather, comments or participants) and what shows its thumbnail.
    targets.push(slug ? (query) => urlOf(query) === object : childrenOf(list))
    targets.push(...thumbnailViews(team))
  }
  return targets
}

/** What a change of a route calls for. */
function routeTargets(
  team: string,
  slug: string | undefined,
  natures: ReadonlySet<NatureName>
): Target[] {
  const targets = routeQueryKeys(team, slug).map(byKey)
  if (
    natures.has(Nature.TRACK) ||
    natures.has(Nature.ELEVATION_HD) ||
    natures.has(Nature.DELETED) ||
    natures.has(Nature.RESTORED)
  ) {
    // A new track moves the forecast and the end time of every ride and trip on it, a deletion or a
    // restoration takes it off or puts it back on them: they are read again with everything under
    // them, and the publications (end times).
    targets.push(under(`/api/teams/${team}/rides`), under(`/api/teams/${team}/trips`))
    targets.push(...teamPublicationQueryKeys(team).map(byKey))
  } else if (
    natures.has(Nature.EDITED) ||
    natures.has(Nature.STATUS) ||
    natures.has(Nature.THUMBNAIL)
  ) {
    // A ride's groups and a trip's stages embed the route's name, distance and thumbnail, and so
    // does « Ma prochaine sortie »: their details only, not their weather, comments or participants.
    targets.push(childrenOf(`/api/teams/${team}/rides`), childrenOf(`/api/teams/${team}/trips`))
    targets.push(byKey(getListMyParticipationsQueryKey()))
  }
  return targets
}

/**
 * The targets of one signal, or `'computed'` for a signal that cannot be placed. A signal with a
 * `previousSlug` (the object got a new address) also reads again what hangs under the old one: a
 * page still open there reads it again — the server resolves an old slug — and moves to the new
 * address (`useCanonicalPath`), where the later signals reach it (ledger `API-260`).
 */
function targetsOf(change: ChangeEventDto): Target[] | 'computed' {
  const current = targetsOfSlug(change)
  const previous = change.previousSlug
  if (!previous || current === 'computed') return current
  const old = targetsOfSlug({ ...change, slug: previous, previousSlug: undefined })
  return old === 'computed' ? old : [...current, ...old]
}

function targetsOfSlug(change: ChangeEventDto): Target[] | 'computed' {
  const natures = new Set(change.natures.filter((n): n is NatureName => KNOWN_NATURES.has(n)))
  if (natures.size === 0) return []
  const { team, slug } = change

  switch (change.type) {
    case ChangeEventDtoType.PREVIEW: {
      const preview = `/api/gpx-previews/${change.id}`
      if (natures.size === 1 && natures.has(Nature.WEATHER)) return [under(`${preview}/weather`)]
      // « Mes aperçus » shows its name, its figures and its thumbnail.
      return [under(preview), byKey(getListMyPreviewsQueryKey())]
    }
    case ChangeEventDtoType.ROUTE:
    case ChangeEventDtoType.RIDE:
    case ChangeEventDtoType.TRIP:
      // A signal we cannot place: everything computed may have changed.
      if (!team) return 'computed'
      if (change.type === ChangeEventDtoType.ROUTE) return routeTargets(team, slug, natures)
      return publicationTargets(
        team,
        slug,
        change.type === ChangeEventDtoType.RIDE ? 'rides' : 'trips',
        natures
      )
    default:
      // A type this client does not know of: nothing of it is shown here.
      return []
  }
}

/**
 * The single table from change signals to the React Query invalidations they call for (ledger
 * `WEB-248`, plan `docs/plans/archive/2026-12-01-evenements-de-changement.md` §2.2). A signal carries no
 * content: whatever it names is read again, with the person's own authentication. Orval's keys are
 * arrays whose first element is the URL.
 *
 * The signals of a burst (a catch-up of thumbnails, a weather pass) come in one call and give one
 * invalidation: a query that several of them name is read again once.
 *
 * - Natures outside the contract are ignored; a signal left with none changes nothing, and so does
 *   a type this client does not know.
 * - `PREVIEW`, `WEATHER` alone: its weather. Otherwise everything under `/api/gpx-previews/{id}`
 *   and « Mes aperçus ».
 * - `ROUTE`: {@link routeQueryKeys} (the route, its lists, `/routes/bulk`, the dashboard). For a new
 *   track, a new HD profile, a deletion or a restoration, also the rides and trips of the team with
 *   everything under them and the publications; for `EDITED`, `STATUS` or `THUMBNAIL`, only the
 *   details of the rides and trips and « Ma prochaine sortie », which embed the route.
 * - `RIDE` / `TRIP`, `WEATHER`: only the weather of the object.
 * - `RIDE`, `STORY`: only what was written after the ride (`…/stories`).
 * - `RIDE` / `TRIP`, `THUMBNAIL`: the object's detail and what shows its thumbnail (publication
 *   lists, calendars, « Ma prochaine sortie », dashboard).
 * - `RIDE` / `TRIP`, anything else: the object with everything under it, the publications with
 *   their counts, the calendars, « Ma prochaine sortie », the dashboard and the routes'
 *   « Utilisé dans ».
 * - A ride, trip or route without a team: every computed query.
 */
export function invalidateForChanges(
  queryClient: QueryClient,
  changes: readonly ChangeEventDto[]
): void {
  const targets: Target[] = []
  for (const change of changes) {
    const found = targetsOf(change)
    if (found === 'computed') {
      invalidateComputedQueries(queryClient)
      return
    }
    targets.push(...found)
  }
  if (targets.length === 0) return
  void queryClient.invalidateQueries({ predicate: (query) => targets.some((t) => t(query)) })
}

/** {@link invalidateForChanges} for a single signal. */
export function invalidateForChange(queryClient: QueryClient, change: ChangeEventDto): void {
  invalidateForChanges(queryClient, [change])
}
