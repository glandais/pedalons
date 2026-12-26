import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query'
import type { ChangeEventDto } from '@/api/dto'
import { getGetEventsQueryKey, getGetTeamEventsQueryKey } from '@/api/endpoints/calendar/calendar'
import {
  getGetPreviewPlannerStateQueryKey,
  getGetPreviewQueryKey,
  getGetPreviewWeatherQueryKey,
  getListMyPreviewsQueryKey,
} from '@/api/endpoints/gpx-previews/gpx-previews'
import { getListAdsQueryKey } from '@/api/endpoints/ads/ads'
import {
  getCountAllPublicationsQueryKey,
  getCountPublicationsQueryKey,
  getListAllPublicationsQueryKey,
  getListPublicationsQueryKey,
} from '@/api/endpoints/publications/publications'
import { getListRideCommentsQueryKey } from '@/api/endpoints/ride-comments/ride-comments'
import {
  getGetRideParticipantsQueryKey,
  getGetRideQueryKey,
  getGetRideStoriesQueryKey,
  getGetRideWeatherQueryKey,
} from '@/api/endpoints/rides/rides'
import {
  getGetRoutePlannerStateQueryKey,
  getGetRouteQueryKey,
  getGetRoutesBulkQueryKey,
  getGetRouteUsagesQueryKey,
  getListRoutesQueryKey,
} from '@/api/endpoints/routes/routes'
import { getListTeamTagsQueryKey } from '@/api/endpoints/tags/tags'
import { getGetMembersQueryKey } from '@/api/endpoints/team-members/team-members'
import {
  getGetTeamDashboardQueryKey,
  getGetTeamQueryKey,
  getGetTeamTimezoneQueryKey,
} from '@/api/endpoints/teams/teams'
import { getGetTripQueryKey, getGetTripWeatherQueryKey } from '@/api/endpoints/trips/trips'
import { getGetMeQueryKey, getListMyParticipationsQueryKey } from '@/api/endpoints/users/users'
import { getListMyNotificationsQueryKey } from '@/api/endpoints/notifications/notifications'
import {
  invalidateComputedQueries,
  invalidateForChange,
  invalidateForChanges,
} from './changeInvalidation'

/** Every key below, as the generated hooks write them (with their params where they take some). */
const K = {
  ride: getGetRideQueryKey('t', 'r'),
  rideWeather: getGetRideWeatherQueryKey('t', 'r'),
  rideComments: getListRideCommentsQueryKey('t', 'r', { page: 0 }),
  rideParticipants: getGetRideParticipantsQueryKey('t', 'r'),
  rideStories: getGetRideStoriesQueryKey('t', 'r'),
  otherRide: getGetRideQueryKey('t', 'other'),
  trip: getGetTripQueryKey('t', 'tr'),
  tripWeather: getGetTripWeatherQueryKey('t', 'tr'),
  route: getGetRouteQueryKey('t', 'ro'),
  routeList: getListRoutesQueryKey('t', { page: 0 }),
  routeBulk: getGetRoutesBulkQueryKey('t', { slug: ['ro'] }),
  routeUsages: getGetRouteUsagesQueryKey('t', 'ro'),
  otherRouteUsages: getGetRouteUsagesQueryKey('t', 'ro2'),
  routePlannerState: getGetRoutePlannerStateQueryKey('t', 'ro'),
  publications: getListPublicationsQueryKey('t', { page: 0 }),
  publicationsCount: getCountPublicationsQueryKey('t'),
  allPublications: getListAllPublicationsQueryKey({ page: 0 }),
  allPublicationsCount: getCountAllPublicationsQueryKey(),
  events: getGetEventsQueryKey({ from: 'a', to: 'b' }),
  teamEvents: getGetTeamEventsQueryKey('t', { from: 'a', to: 'b' }),
  // CalendarMonthEmpty's look-ahead, on the page's own endpoint
  nextMonthProbe: getGetTeamEventsQueryKey('t', { from: 'b', to: 'c' }),
  dashboard: getGetTeamDashboardQueryKey('t'),
  participations: getListMyParticipationsQueryKey({ from: 'now', size: 1 }),
  preview: getGetPreviewQueryKey('p1'),
  previewWeather: getGetPreviewWeatherQueryKey('p1'),
  previewPlannerState: getGetPreviewPlannerStateQueryKey('p1'),
  otherPreview: getGetPreviewQueryKey('p10'),
  myPreviews: getListMyPreviewsQueryKey({ page: 0 }),
  team: getGetTeamQueryKey('t'),
  members: getGetMembersQueryKey('t'),
  tags: getListTeamTagsQueryKey('t'),
  ads: getListAdsQueryKey('t'),
  timezone: getGetTeamTimezoneQueryKey('t'),
  me: getGetMeQueryKey(),
  notifications: getListMyNotificationsQueryKey(),
} satisfies Record<string, QueryKey>
type Name = keyof typeof K
const NAMES = Object.keys(K) as Name[]

/** A real client holding one query per key; `stale` names those marked invalid. */
function setup() {
  const client = new QueryClient()
  // Untagged keys: only the invalidation is read here, never the data.
  NAMES.forEach((n) => client.setQueryData(K[n] as QueryKey, { n }))
  const stale = () => NAMES.filter((n) => client.getQueryState(K[n])?.isInvalidated)
  return { client, stale }
}

const change = (c: Partial<ChangeEventDto> & Pick<ChangeEventDto, 'type' | 'natures'>) =>
  ({ id: 'x', ...c }) as ChangeEventDto

const run = (c: ChangeEventDto) => {
  const { client, stale } = setup()
  invalidateForChange(client, c)
  return stale()
}

const PUBLICATION_VIEWS: Name[] = [
  'publications',
  'publicationsCount',
  'allPublications',
  'allPublicationsCount',
  'events',
  'teamEvents',
  'nextMonthProbe',
  'dashboard',
  'participations',
]

describe('invalidateForChange, RIDE and TRIP', () => {
  it('WEATHER on a ride: only its weather', () => {
    expect(run(change({ type: 'RIDE', team: 't', slug: 'r', natures: ['WEATHER'] }))).toEqual([
      'rideWeather',
    ])
  })

  it('WEATHER on a trip: only its weather', () => {
    expect(run(change({ type: 'TRIP', team: 't', slug: 'tr', natures: ['WEATHER'] }))).toEqual([
      'tripWeather',
    ])
  })

  it('THUMBNAIL on a ride: its detail and what shows its thumbnail, not its weather, comments or counts', () => {
    expect(run(change({ type: 'RIDE', team: 't', slug: 'r', natures: ['THUMBNAIL'] }))).toEqual([
      'ride',
      'publications',
      'allPublications',
      'events',
      'teamEvents',
      'nextMonthProbe',
      'dashboard',
      'participations',
    ])
  })

  it('WEATHER and THUMBNAIL together: both, still not the comments', () => {
    const stale = run(
      change({ type: 'RIDE', team: 't', slug: 'r', natures: ['WEATHER', 'THUMBNAIL'] })
    )
    expect(stale).toEqual(expect.arrayContaining(['ride', 'rideWeather', 'publications']))
    expect(stale).not.toContain('rideComments')
  })

  it('STORY on a ride: only what was written after it, never as a change of content', () => {
    expect(run(change({ type: 'RIDE', team: 't', slug: 'r', natures: ['STORY'] }))).toEqual([
      'rideStories',
    ])
  })

  it('STORY and WEATHER together: the texts and the weather, nothing else', () => {
    expect(
      run(change({ type: 'RIDE', team: 't', slug: 'r', natures: ['STORY', 'WEATHER'] })).sort()
    ).toEqual(['rideStories', 'rideWeather'])
  })

  it.each(['EDITED', 'STATUS', 'DELETED', 'CREATED'])(
    '%s on a ride: everything under it, every view of the publications, the routes’ usages',
    (nature) => {
      const stale = run(change({ type: 'RIDE', team: 't', slug: 'r', natures: [nature] }))
      expect(stale).toEqual(
        expect.arrayContaining([
          'ride',
          'rideWeather',
          'rideComments',
          'rideParticipants',
          'rideStories',
          ...PUBLICATION_VIEWS,
          'routeUsages',
          'otherRouteUsages',
        ])
      )
      expect(stale).not.toContain('otherRide')
      expect(stale).not.toContain('trip')
      expect(stale).not.toContain('route')
      expect(stale).not.toContain('routePlannerState')
    }
  )

  it('EDITED on a trip: the trip, not the rides', () => {
    const stale = run(change({ type: 'TRIP', team: 't', slug: 'tr', natures: ['EDITED'] }))
    expect(stale).toEqual(
      expect.arrayContaining(['trip', 'tripWeather', 'routeUsages', 'participations'])
    )
    expect(stale).not.toContain('ride')
  })

  it('a ride without a team: every computed query', () => {
    const stale = run(change({ type: 'RIDE', natures: ['EDITED'] }))
    expect(stale).toContain('ride')
    expect(stale).not.toContain('me')
  })
})

describe('invalidateForChange, ROUTE', () => {
  it.each(['TRACK', 'ELEVATION_HD', 'DELETED', 'RESTORED'])(
    '%s: the route queries, the rides and trips with everything under them, the publications',
    (nature) => {
      const stale = run(change({ type: 'ROUTE', team: 't', slug: 'ro', natures: [nature] }))
      expect(stale).toEqual(
        expect.arrayContaining([
          'route',
          'routeList',
          'routeBulk',
          'ride',
          'rideWeather',
          'tripWeather',
          ...PUBLICATION_VIEWS,
        ])
      )
      expect(stale).not.toContain('preview')
      expect(stale).not.toContain('me')
    }
  )

  it.each(['EDITED', 'THUMBNAIL'])(
    '%s: the route queries and the details embedding the route, not their weather, comments or participants',
    (nature) => {
      const stale = run(change({ type: 'ROUTE', team: 't', slug: 'ro', natures: [nature] }))
      expect(stale).toEqual(
        expect.arrayContaining([
          'route',
          'routeList',
          'routeBulk',
          'ride',
          'otherRide',
          'trip',
          'participations',
        ])
      )
      for (const spared of [
        'rideWeather',
        'tripWeather',
        'rideComments',
        'rideParticipants',
        'publications',
        'routePlannerState',
      ] as Name[]) {
        expect(stale).not.toContain(spared)
      }
    }
  )
})

describe('invalidateForChange, PREVIEW', () => {
  it('EDITED: everything under that preview and « Mes aperçus », not another whose id starts alike', () => {
    expect(run(change({ type: 'PREVIEW', id: 'p1', natures: ['EDITED'] }))).toEqual([
      'preview',
      'previewWeather',
      'previewPlannerState',
      'myPreviews',
    ])
  })

  it('WEATHER alone: only its weather', () => {
    expect(run(change({ type: 'PREVIEW', id: 'p1', natures: ['WEATHER'] }))).toEqual([
      'previewWeather',
    ])
  })
})

describe('invalidateForChange, what the contract says to ignore', () => {
  it('a nature it does not know changes nothing, alone or beside a known one', () => {
    expect(run(change({ type: 'RIDE', team: 't', slug: 'r', natures: ['FUTURE'] }))).toEqual([])
    expect(
      run(change({ type: 'RIDE', team: 't', slug: 'r', natures: ['FUTURE', 'WEATHER'] }))
    ).toEqual(['rideWeather'])
  })

  it('no nature at all changes nothing', () => {
    expect(run(change({ type: 'TRIP', team: 't', slug: 'tr', natures: [] }))).toEqual([])
  })

  it('a type it does not know changes nothing, even without a team', () => {
    expect(
      run(
        change({
          type: 'POST' as ChangeEventDto['type'],
          team: 't',
          slug: 'r',
          natures: ['EDITED'],
        })
      )
    ).toEqual([])
    expect(run(change({ type: 'POST' as ChangeEventDto['type'], natures: ['EDITED'] }))).toEqual([])
  })
})

describe('invalidateForChange, a new address (API-260)', () => {
  it('a ride renamed from « r » reads again what hangs under the old slug', () => {
    const stale = run(
      change({ type: 'RIDE', team: 't', slug: 'new', natures: ['EDITED'], previousSlug: 'r' })
    )
    expect(stale).toEqual(expect.arrayContaining(['ride', 'rideWeather', 'rideComments']))
    expect(stale).not.toContain('otherRide')
  })

  it('a route renamed from « ro » reads again its old detail', () => {
    const stale = run(
      change({ type: 'ROUTE', team: 't', slug: 'new', natures: ['EDITED'], previousSlug: 'ro' })
    )
    expect(stale).toContain('route')
  })

  it('without previousSlug, the old address is not touched', () => {
    expect(
      run(change({ type: 'RIDE', team: 't', slug: 'new', natures: ['EDITED'] }))
    ).not.toContain('ride')
  })
})

describe('invalidateForChanges', () => {
  it('reads a query that several signals of a burst name once', async () => {
    const client = new QueryClient()
    const queryFn = vi.fn(async () => 'list')
    // An active query, as a mounted list holds it: the kind an invalidation reads again.
    const observer = new QueryObserver(client, { queryKey: K.publications, queryFn })
    const stop = observer.subscribe(() => {})
    await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(observer.getCurrentResult().isFetching).toBe(false))
    invalidateForChanges(client, [
      change({ type: 'RIDE', team: 't', slug: 'a', id: 'a', natures: ['THUMBNAIL'] }),
      change({ type: 'RIDE', team: 't', slug: 'b', id: 'b', natures: ['THUMBNAIL'] }),
      change({ type: 'TRIP', team: 't', slug: 'c', id: 'c', natures: ['EDITED'] }),
    ])
    await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2))
    // Nothing more comes: one read for the three signals.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(queryFn).toHaveBeenCalledTimes(2)
    stop()
  })
})

describe('invalidateComputedQueries', () => {
  it('marks what the server computes: rides, trips, routes, publications, calendars, dashboard, previews, the next ride', () => {
    const { client, stale } = setup()
    invalidateComputedQueries(client)
    expect(stale()).toEqual(
      expect.arrayContaining([
        'ride',
        'rideWeather',
        'trip',
        'route',
        'routeUsages',
        'routeBulk',
        ...PUBLICATION_VIEWS,
        'preview',
        'previewWeather',
        'myPreviews',
      ])
    )
  })

  it('spares the rest of the team, the planner states, the session and the notifications', () => {
    const { client, stale } = setup()
    invalidateComputedQueries(client)
    for (const spared of [
      'team',
      'members',
      'tags',
      'ads',
      'timezone',
      'routePlannerState',
      'previewPlannerState',
      'me',
      'notifications',
    ] as Name[]) {
      expect(stale()).not.toContain(spared)
    }
  })
})
