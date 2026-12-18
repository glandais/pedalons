import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ListRoutesParams } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@mantine/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mantine/hooks')>()),
  useDebouncedValue: (value: unknown) => [value],
}))
const state = vi.hoisted(() => ({
  ride: undefined as unknown,
  rideFetching: false,
  refetch: vi.fn(),
  save: vi.fn(),
  params: [] as unknown[],
  routes: [] as unknown[],
  list: {} as Record<string, unknown>,
  catalog: null as unknown,
  catalogCalls: [] as Array<{ type: string; distanceKm: number; enabled: boolean }>,
  create: vi.fn(),
}))
const invalidate = vi.hoisted(() => ({ publications: vi.fn(), routes: vi.fn() }))
const notify = vi.hoisted(() => vi.fn())

vi.mock('@mantine/notifications', () => ({ notifications: { show: notify } }))
vi.mock('@/lib/teamDashboardCache', () => ({ invalidateTeamPublications: invalidate.publications }))
vi.mock('@/lib/routeCacheInvalidation', () => ({ invalidateRouteQueries: invalidate.routes }))
vi.mock('@/pages/ride/rideDetailData', () => ({ invalidateRideWeather: vi.fn() }))
vi.mock('@/api/endpoints/rides/rides', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useGetRide: () => ({
    data: state.ride,
    isLoading: !state.ride,
    isFetching: state.rideFetching,
    isError: false,
    refetch: state.refetch,
  }),
  useUpdateRide: () => ({ mutateAsync: state.save, isPending: false }),
}))
vi.mock('@/api/endpoints/routes/routes', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useCreateRoute: () => ({ mutateAsync: state.create, isPending: false }),
  useListRoutes: (_team: string, params: unknown) => {
    state.params.push(params)
    return {
      data: { routes: state.routes, total: state.routes.length },
      isLoading: false,
      isError: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
      ...state.list,
    }
  },
}))
vi.mock('@/components/routeGenerator/useRouteGeneratorCatalog', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRouteGeneratorCatalog: (
    _team: unknown,
    options: { type: string; distanceKm: number; enabled: boolean }
  ) => {
    state.catalogCalls.push(options)
    return options.enabled ? state.catalog : null
  },
}))
// The map is MapLibre's: out of jsdom
vi.mock('@/components/map/DeferredMap', () => ({ DeferredMap: () => null }))
vi.mock('@/components/common/PrefetchLink', async () => {
  const { Link } = await import('react-router-dom')
  return { PrefetchLink: Link }
})

import { ProgrammeRoutePanel } from './ProgrammeRoutePanel'

const RIDE = {
  slug: 'dimanche-12',
  name: 'Sortie du dimanche #12',
  media: { markdown: '', assets: { images: [], attachments: [] } },
  dateTime: '2027-01-10T08:00:00Z',
  timezone: 'Europe/Paris',
  status: 'DRAFT',
  visibility: 'PUBLIC',
  version: 7,
  startPlace: { id: 'p1', geometry: { type: 'Point', coordinates: [4.8, 45.7] } },
  permissions: { canEdit: true },
  groups: [
    { id: 'g1', name: 'A', routeSlug: 'monts' },
    { id: 'g2', name: 'B', practice: 'GRAVEL' },
  ],
  tags: [],
}
const route = (slug: string, over: object = {}) => ({
  slug,
  name: `Route ${slug}`,
  distance: 61_000,
  elevationGain: 800,
  ...over,
})

const TEAM = {
  slug: 'velo',
  name: 'Vélo',
  role: 'ORGANIZER',
  plannerQuota: { limit: 20, used: 5, resetsOn: '2027-01-01' },
  allowedContentVisibilities: { route: ['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'] },
  defaultContentVisibility: 'TEAM',
}

// Two points, encoded at precision 6 (lat, lng): (45.7, 4.8) then (45.71, 4.81)
const LOOP = {
  polyline: '_yhdvA__~cH_pR_pR',
  distanceM: 61_200,
  ascentM: 700,
  teamShare: 0.4,
  unpavedShare: 0.2,
  sharedM: 0,
  crossings: 0,
  bounds: { minLat: 45.7, minLon: 4.8, maxLat: 45.71, maxLon: 4.81 },
}
const CATALOG = {
  routes: [
    { bearing: 'N', route: LOOP },
    { bearing: 'E', route: { ...LOOP, distanceM: 58_000 } },
  ],
  band: 60,
  preparedAt: '2026-12-17T03:00:00Z',
}

function open() {
  const onClose = vi.fn()
  const onChosen = vi.fn()
  const client = new QueryClient()
  const ui = () => (
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ProgrammeRoutePanel
            team={TEAM as never}
            target={{ ride: RIDE, group: { id: 'g2', name: 'B' } }}
            onClose={onClose}
            onChosen={onChosen}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
  const view = render(ui())
  return { onClose, onChosen, rerender: () => view.rerender(ui()) }
}

const lastParams = () => state.params.at(-1) as ListRoutesParams
const use = (slug: string) => screen.getByTestId(`sheet-panel-use-${slug}`)
const choose = (slug: string) =>
  act(async () => {
    fireEvent.click(use(slug))
  })

describe('ProgrammeRoutePanel (WEB-254)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T12:00:00Z'))
    state.ride = RIDE
    state.rideFetching = false
    state.refetch = vi.fn()
    state.save = vi.fn().mockResolvedValue({})
    state.params = []
    state.routes = [route('lac', { lastUsedAt: '2026-10-10T08:00:00Z' }), route('neuf')]
    state.list = {}
    state.catalog = null
    state.catalogCalls = []
    state.create = vi
      .fn()
      .mockResolvedValue({ slug: 'boucle-n', name: 'Sortie du dimanche #12 – B' })
    for (const fn of [invalidate.publications, invalidate.routes, notify]) fn.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
    cleanup()
  })

  it('lists the routes ridden the longest ago first, near the start, for the group’s practice, this ride left out', () => {
    open()
    expect(screen.getByText('Parcours de B, dim. 10 janv. 2027')).toBeInTheDocument()
    expect(lastParams()).toMatchObject({
      sortBy: 'LAST_USED',
      sortDir: 'ASC',
      lastUsedExceptRide: 'dimanche-12',
      nearLat: 45.7,
      nearLon: 4.8,
      nearType: 'START',
      surfaceType: ['GRAVEL', 'MIXED'],
      page: 0,
    })
    expect(lastParams()).not.toHaveProperty('windDirection')
    expect(screen.getByTestId('sheet-panel-row-lac')).toHaveTextContent('Roulé il y a 9 semaines')
    expect(screen.getByTestId('sheet-panel-row-neuf')).toHaveTextContent('Jamais roulé')
    expect(screen.getByText(/jamais roulés viennent en fin de liste/)).toBeInTheDocument()
    expect(screen.getByText(/partent près du départ/)).toBeInTheDocument()
  })

  it('filters by distance, practice and name, and sorts by the most recent', () => {
    open()
    fireEvent.click(screen.getByTestId('sheet-panel-distance-60'))
    expect(lastParams()).toMatchObject({ minDistance: 51_000, maxDistance: 69_000 })
    fireEvent.click(screen.getByTestId('sheet-panel-practice-GRAVEL'))
    expect(lastParams()).not.toHaveProperty('surfaceType')
    fireEvent.change(screen.getByPlaceholderText('Rechercher un parcours…'), {
      target: { value: 'lac' },
    })
    expect(lastParams().search).toBe('lac')
    fireEvent.change(screen.getByTestId('programme-route-sort'), { target: { value: 'recent' } })
    expect(lastParams()).toMatchObject({ sortBy: 'DATE_TIME', sortDir: 'DESC' })
    expect(screen.queryByText(/jamais roulés viennent en fin de liste/)).toBeNull()
  })

  it('saves the route on that group, then closes and refreshes the table and the routes', async () => {
    let answer!: (ride: object) => void
    state.save = vi.fn(() => new Promise((resolve) => (answer = resolve)))
    const { onChosen } = open()
    await choose('lac')
    expect(state.save).toHaveBeenCalledTimes(1)
    const sent = state.save.mock.calls[0][0]
    expect(sent).toMatchObject({ teamSlug: 'velo', rideSlug: 'dimanche-12' })
    expect(sent.data).toMatchObject({ status: 'DRAFT', expectedVersion: 7 })
    expect(sent.data.groups.map((g: { routeSlug?: string }) => g.routeSlug)).toEqual([
      'monts',
      'lac',
    ])
    expect(sent.data.alignVisibility).toBeUndefined()
    // Not before the answer.
    expect(onChosen).not.toHaveBeenCalled()
    await act(async () => answer({}))
    expect(onChosen).toHaveBeenCalledTimes(1)
    expect(invalidate.publications).toHaveBeenCalledWith(expect.anything(), 'velo')
    expect(invalidate.routes).toHaveBeenCalledWith(expect.anything(), 'velo', 'lac')
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: '« Route lac » : parcours de B, dim. 10 janv. 2027.' })
    )
  })

  it('on a conflict, stays open, says so, reads the ride and the table again', async () => {
    state.save = vi
      .fn()
      .mockRejectedValue(new ApiClientError(409, { code: 'RIDE_VERSION_CONFLICT' } as never))
    const { onChosen, rerender } = open()
    await choose('lac')
    expect(screen.getByTestId('programme-route-conflict')).toHaveTextContent("rien n'a été écrasé")
    expect(state.refetch).toHaveBeenCalled()
    expect(invalidate.publications).toHaveBeenCalled()
    expect(onChosen).not.toHaveBeenCalled()

    // Read again: the next try goes with the new version.
    state.ride = { ...RIDE, version: 8 }
    state.save = vi.fn().mockResolvedValue({})
    rerender()
    await choose('lac')
    expect(state.save.mock.calls[0][0].data.expectedVersion).toBe(8)
    expect(onChosen).toHaveBeenCalled()
  })

  it('waits for the ride being read again before offering a choice', () => {
    state.rideFetching = true
    open()
    expect(use('lac')).toBeDisabled()
  })

  it.each([
    ['published meanwhile', { status: 'PUBLISHED' }, /n'est plus en brouillon/],
    ['its group gone', { groups: [RIDE.groups[0]] }, /n'existe plus/],
    [
      'its group given a route meanwhile',
      { groups: RIDE.groups.map((g) => ({ ...g, routeSlug: 'x' })) },
      /a déjà un parcours/,
    ],
  ])('a ride %s: no choice, the reason and the sheet', (_case, over, message) => {
    state.ride = { ...RIDE, ...over }
    open()
    const alert = screen.getByTestId('programme-route-refused')
    expect(alert).toHaveTextContent(message)
    expect(screen.getByRole('link', { name: 'Ouvrir la feuille' })).toHaveAttribute(
      'href',
      expect.stringContaining('dimanche-12')
    )
    expect(use('lac')).toBeDisabled()
    fireEvent.click(use('lac'))
    expect(state.save).not.toHaveBeenCalled()
  })

  it('asks before raising a « Équipe » route, then replays the same choice', async () => {
    const refusal = new ApiClientError(400, {
      code: 'INCOMPATIBLE_VISIBILITY',
      errorDetails: {
        type: 'INCOMPATIBLE_VISIBILITY',
        routes: [
          {
            slug: 'lac',
            name: 'Route lac',
            visibility: 'TEAM',
            proposedVisibility: 'PUBLIC_UNLISTED',
          },
        ],
        usages: [],
      },
    } as never)
    state.save = vi.fn().mockRejectedValue(refusal)
    const { onChosen, onClose } = open()
    await choose('lac')
    const dialog = await screen.findByTestId('visibility-align-dialog')
    // Escape belongs to the question, not to the panel under it.
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('visibility-align-dialog')).toBeNull())
    expect(onClose).not.toHaveBeenCalled()
    expect(onChosen).not.toHaveBeenCalled()

    await choose('lac')
    await screen.findByTestId('visibility-align-dialog')
    state.save.mockResolvedValue({})
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ouvrir les parcours et enregistrer' }))
    })
    expect(state.save).toHaveBeenCalledTimes(3)
    expect(state.save.mock.calls[2][0].data).toMatchObject({
      alignVisibility: true,
      expectedVersion: 7,
    })
    expect(onChosen).toHaveBeenCalledTimes(1)
  })

  it('tells a list that failed from a list that is empty, and leads to the sheet to make a route', () => {
    state.list = { isError: true, error: new Error('boom'), data: undefined }
    open()
    expect(screen.queryByTestId('programme-route-empty')).toBeNull()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    cleanup()

    state.list = {}
    state.routes = []
    open()
    // The practice is a filter: cleared, nothing is left to clear.
    fireEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }))
    expect(screen.getByTestId('programme-route-empty')).toHaveTextContent(
      'créer un dans la feuille de la sortie'
    )
  })

  describe('the proposals « à étudier » (lot 3)', () => {
    const study = () => fireEvent.click(screen.getByRole('radio', { name: 'À étudier' }))
    const put = () =>
      act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Mettre au programme' }))
      })

    it('has no section while the catalog serves nothing: the panel is lot 2’s', () => {
      open()
      expect(screen.queryByTestId('programme-route-view')).toBeNull()
      expect(screen.getByTestId('programme-route-list')).toBeInTheDocument()
      // Asked for the group's practice, at the server's default distance
      expect(state.catalogCalls.at(-1)).toMatchObject({
        type: 'GRAVEL',
        distanceKm: 50,
        enabled: true,
      })
    })

    it('asks nothing for MTB alone, nor without a start, nor with the quota spent', () => {
      state.catalog = CATALOG
      state.ride = { ...RIDE, groups: [RIDE.groups[0], { id: 'g2', name: 'B', practice: 'MTB' }] }
      open()
      expect(state.catalogCalls.at(-1)?.enabled).toBe(false)
      expect(screen.queryByTestId('programme-route-view')).toBeNull()
      cleanup()

      state.ride = { ...RIDE, startPlace: undefined }
      open()
      expect(state.catalogCalls.at(-1)?.enabled).toBe(false)
      cleanup()

      state.ride = RIDE
      TEAM.plannerQuota.used = 20
      try {
        open()
        expect(state.catalogCalls.at(-1)?.enabled).toBe(false)
      } finally {
        TEAM.plannerQuota.used = 5
      }
    })

    it('follows the distance filter and the practice filter', () => {
      state.catalog = CATALOG
      open()
      fireEvent.click(screen.getByTestId('sheet-panel-distance-80'))
      expect(state.catalogCalls.at(-1)).toMatchObject({ type: 'GRAVEL', distanceKm: 80 })
      // The practice cleared: road, the catalog's default
      fireEvent.click(screen.getByTestId('sheet-panel-practice-GRAVEL'))
      expect(state.catalogCalls.at(-1)).toMatchObject({ type: 'ROAD' })
    })

    it('shows the night’s loops with their cost, and puts one into the programme', async () => {
      state.catalog = CATALOG
      const { onChosen } = open()
      study()
      expect(screen.queryByTestId('programme-route-list')).toBeNull()
      expect(screen.getByText('Boucles préparées cette nuit')).toBeInTheDocument()
      expect(screen.getByTestId('programme-study-cost')).toHaveTextContent(
        '1 des 20 enregistrements du mois. Il en reste 15.'
      )
      // The east loop chosen on the rose
      fireEvent.click(screen.getByRole('button', { name: /^Est/ }))
      await put()

      expect(state.create).toHaveBeenCalledTimes(1)
      const created = state.create.mock.calls[0][0]
      expect(created.teamSlug).toBe('velo')
      expect(created.data.route).toMatchObject({
        name: 'Sortie du dimanche #12 – B',
        surfaceType: 'GRAVEL',
        // A public ride: public by link, never PUBLIC
        visibility: 'PUBLIC_UNLISTED',
        excludedFromGenerator: false,
        points: [
          { lat: 45.7, lng: 4.8 },
          { lat: 45.71, lng: 4.81 },
        ],
      })
      expect(state.save).toHaveBeenCalledTimes(1)
      const sent = state.save.mock.calls[0][0].data
      expect(sent.groups.map((g: { routeSlug?: string }) => g.routeSlug)).toEqual([
        'monts',
        'boucle-n',
      ])
      expect(sent).toMatchObject({ createdRouteSlugs: ['boucle-n'], expectedVersion: 7 })
      expect(onChosen).toHaveBeenCalledTimes(1)
    })

    it('a team route chosen from the list is not marked as made for the ride', async () => {
      state.catalog = CATALOG
      open()
      await choose('lac')
      expect(state.save.mock.calls[0][0].data).not.toHaveProperty('createdRouteSlugs')
    })

    it('when the ride changed meanwhile, the route made stays in the bank and that is said', async () => {
      state.catalog = CATALOG
      state.save = vi
        .fn()
        .mockRejectedValue(new ApiClientError(409, { code: 'RIDE_VERSION_CONFLICT' } as never))
      const { onChosen } = open()
      study()
      await put()
      expect(state.create).toHaveBeenCalledTimes(1)
      expect(onChosen).not.toHaveBeenCalled()
      expect(screen.getByTestId('programme-route-conflict')).toBeInTheDocument()
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("reste dans les parcours de l'équipe"),
        })
      )
    })

    it('a save that failed is tried again with the same route, never a second one', async () => {
      state.catalog = CATALOG
      state.save = vi
        .fn()
        .mockRejectedValueOnce(new ApiClientError(500, { code: 'INTERNAL_ERROR' } as never))
        .mockResolvedValue({})
      const { onChosen } = open()
      study()
      await put()
      expect(onChosen).not.toHaveBeenCalled()
      // The save may have gone through: the ride is read again before the next try
      expect(state.refetch).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('programme-route-conflict')).toBeNull()

      await put()
      expect(state.create).toHaveBeenCalledTimes(1)
      expect(state.save).toHaveBeenCalledTimes(2)
      expect(state.save.mock.calls[1][0].data).toMatchObject({ createdRouteSlugs: ['boucle-n'] })
      expect(onChosen).toHaveBeenCalledTimes(1)
    })

    it('another loop after a failed save makes its own route', async () => {
      state.catalog = {
        ...CATALOG,
        routes: [
          CATALOG.routes[0],
          { bearing: 'E', route: { ...LOOP, polyline: '_yhdvA__~cH_qR_pR' } },
        ],
      }
      state.save = vi.fn().mockRejectedValue(new ApiClientError(500, {} as never))
      open()
      study()
      await put()
      fireEvent.click(screen.getByRole('button', { name: /^Est/ }))
      await put()
      expect(state.create).toHaveBeenCalledTimes(2)
    })

    it('two clicks at once make one route', async () => {
      state.catalog = CATALOG
      open()
      study()
      const button = screen.getByRole('button', { name: 'Mettre au programme' })
      await act(async () => {
        fireEvent.click(button)
        fireEvent.click(button)
      })
      expect(state.create).toHaveBeenCalledTimes(1)
      expect(state.save).toHaveBeenCalledTimes(1)
    })

    it('stays on the study while filters leave no loop, and waits for those loading', () => {
      state.catalog = CATALOG
      open()
      study()
      state.catalog = { ...CATALOG, stale: true }
      fireEvent.click(screen.getByTestId('sheet-panel-distance-80'))
      expect(screen.getByRole('button', { name: 'Mettre au programme' })).toBeDisabled()
      state.catalog = null
      fireEvent.click(screen.getByTestId('sheet-panel-distance-60'))
      expect(screen.getByTestId('programme-study-none')).toBeInTheDocument()
      expect(screen.queryByTestId('programme-route-list')).toBeNull()
      fireEvent.click(screen.getByRole('radio', { name: "Parcours de l'équipe" }))
      expect(screen.getByTestId('programme-route-list')).toBeInTheDocument()
    })

    it('a refused creation gives nothing to the group', async () => {
      state.catalog = CATALOG
      state.create = vi
        .fn()
        .mockRejectedValue(new ApiClientError(403, { code: 'PLANNER_QUOTA_REACHED' } as never))
      const { onChosen } = open()
      study()
      await put()
      expect(state.save).not.toHaveBeenCalled()
      expect(onChosen).not.toHaveBeenCalled()
    })
  })
})
