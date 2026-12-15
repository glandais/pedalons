import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RouteDetailDto, TeamDetailDto, TripDto, TripWeatherDto } from '@/api/dto'
import { Status, WeatherStatus } from '@/api/dto'
import { weatherLeg } from '@/test/weatherFixtures'
import { pathVariants, paths } from '@/config/paths'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  trip: undefined as unknown,
  weather: undefined as unknown,
  section: undefined as Record<string, unknown> | undefined,
  map: undefined as Record<string, unknown> | undefined,
  routes: new Map<string, RouteDetailDto>(),
  teamLoading: false,
}))

const scrollToAnchor = vi.hoisted(() => vi.fn())
vi.mock('@/hooks/useScrollToAnchor', () => ({ useScrollToAnchor: scrollToAnchor }))

vi.mock('./tripDetailData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./tripDetailData')>()),
  useTripDetailData: () => ({
    team: {
      data: {
        slug: 'np',
        name: 'N Peloton',
        enableTrips: true,
        enableRoutes: true,
        role: 'MEMBER',
      } as TeamDetailDto,
      // The page never waits for it (docs/LEDGER_*.md WEB-326); it reads it on an error only.
      isLoading: state.teamLoading,
    },
    trip: { data: state.trip, isLoading: false, error: null, refetch: () => {} },
    weather: { data: state.weather, isLoading: false, isFetching: false, refetch: () => {} },
    routesBySlug: state.routes,
  }),
  invalidateTripWeather: () => Promise.resolve(),
}))
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { id: 'u' } }),
}))
vi.mock('@/components/trip/TripOverviewMap', () => ({
  TripOverviewMap: () => <div data-testid="trip-overview-map" />,
}))
vi.mock('@/components/route/RouteMapPanel', () => ({
  RouteMapPanel: (props: Record<string, unknown>) => {
    state.map = props
    return <div data-testid="route-map-panel" />
  },
}))
vi.mock('@/components/team/TeamContextBanner', () => ({ TeamContextBanner: () => null }))
vi.mock('@/components/moderation/ContentActionsMenu', () => ({ ContentActionsMenu: () => null }))
vi.mock('@/components/comment', () => ({
  CommentSection: () => <div data-testid="comments" />,
}))
vi.mock('@/components/weather/RouteWeatherSection', () => ({
  RouteWeatherSection: (props: Record<string, unknown>) => {
    state.section = props
    return <div data-testid="route-weather" />
  },
}))

import { TripDetailPage } from './TripDetailPage'

const stage = (id: string) => ({
  id,
  slug: `etape-${id}`,
  name: `Étape ${id}`,
  dateTime: '2026-10-26T07:00:00Z',
  timezone: 'Europe/Lisbon',
  media: { markdown: '', assets: { attachments: [] } },
  permissions: { canEdit: false, canDelete: false, canComment: true, indexable: true },
  route: { slug: `r${id}`, distance: 60_000, elevationGain: 800, media: { assets: {} } },
})

const trip = (stageIds: string[]): TripDto =>
  ({
    id: 't1',
    slug: 'voyage',
    name: 'Voyage',
    status: Status.PUBLISHED,
    finished: false,
    dateTime: '2026-10-26T07:00:00Z',
    timezone: 'Europe/Paris',
    media: { markdown: '', assets: { attachments: [] } },
    tags: [],
    team: { slug: 'np', name: 'N Peloton', visibility: 'PUBLIC', accessible: true },
    // The backend's answers for a member (docs/LEDGER_*.md WEB-166).
    permissions: {
      canEdit: false,
      canDelete: false,
      canRegister: true,
      canComment: true,
      canSeeParticipants: true,
      indexable: true,
    },
    participantCount: 0,
    stageCount: stageIds.length,
    registered: false,
    deleted: false,
    stages: stageIds.map(stage),
  }) as unknown as TripDto

const weatherFor = (stageIds: string[]): TripWeatherDto => ({
  status: WeatherStatus.OK,
  stages: stageIds.map((stageId) => ({
    stageId,
    leg: weatherLeg(undefined),
    departure: { status: WeatherStatus.OK },
  })),
  attribution: { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' },
})

function renderPage() {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[paths.trip('np', 'voyage')]}>
          <Routes>
            {Object.values(pathVariants.trip(':teamSlug', ':tripSlug')).map((path) => (
              <Route key={path} path={path} element={<TripDetailPage />} />
            ))}
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('TripDetailPage — the weather of a trip of one stage (WEB-155)', () => {
  beforeEach(() => {
    state.section = undefined
    state.map = undefined
    state.routes = new Map()
    state.teamLoading = false
  })
  afterEach(cleanup)

  it('draws as soon as the trip is read, without waiting for the team (WEB-326)', () => {
    state.trip = trip(['s1'])
    state.weather = weatherFor(['s1'])
    state.teamLoading = true
    renderPage()

    expect(screen.getByRole('heading', { level: 1, name: 'Voyage' })).toBeTruthy()
  })

  it('follows #meteo like a ride does, once the trip is read and its weather loaded (WEB-325)', () => {
    state.trip = trip(['s1'])
    state.weather = weatherFor(['s1'])
    renderPage()

    expect(scrollToAnchor).toHaveBeenCalledWith('meteo', true, { settleMs: 4000 })
  })

  it("unrolls its only stage's route weather under #meteo, before the comments", () => {
    state.trip = trip(['s1'])
    state.weather = weatherFor(['s1'])
    const { container } = renderPage()

    const section = screen.getByTestId('route-weather')
    expect(section.closest('#meteo')).toBeTruthy()
    expect(state.section?.subject).toBe('stage')
    expect(state.section?.leg).toBe((state.weather as TripWeatherDto).stages[0].leg)
    expect(state.section?.departure).toBe((state.weather as TripWeatherDto).stages[0].departure)
    expect(state.section?.timezone).toBe('Europe/Lisbon')
    const comments = screen.getByTestId('comments')
    expect(
      section.compareDocumentPosition(comments) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(container.querySelector('.detail-side #meteo')).toBeNull()
  })

  it('keeps no weather block for a trip of several stages: their cards and the map say it', () => {
    state.trip = trip(['s1', 's2'])
    state.weather = weatherFor(['s1', 's2'])
    renderPage()
    expect(screen.queryByTestId('route-weather')).toBeNull()
  })
})

// KIT §9 (2026-11-12): a cancelled trip's stage cards carry no control, « GPS » included.
describe('TripDetailPage — the stages of a cancelled trip', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-20T08:00:00Z'))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  // docs/LEDGER_*.md WEB-286, WEB-327: the stage's « GPS » for whoever reads, even once cancelled.
  it('offers « GPS » on every stage with a route, joined or not, cancelled or not', () => {
    state.weather = undefined
    for (const overrides of [{ registered: true }, {}, { status: Status.CANCELLED }]) {
      state.trip = { ...trip(['s1', 's2']), ...overrides }
      renderPage()
      expect(screen.getAllByTestId('gps-button')).toHaveLength(2)
      cleanup()
    }
  })
})

// D6 (docs/LEDGER_*.md WEB-206): a trip with a route of its own and no stages has its « GPS »
// in the header, whoever reads (WEB-286); with stages, each stage card keeps its own.
describe('TripDetailPage — the header « GPS »', () => {
  afterEach(cleanup)

  it.each([
    ['joined', { registered: true }],
    ['not joined', {}],
    ['cancelled', { status: Status.CANCELLED }],
    ['finished', { finished: true }],
  ])("offers the trip's own route in the header when it has no stages: %s", (_, overrides) => {
    state.weather = undefined
    state.trip = { ...trip([]), routeSlug: 'mon-parcours', ...overrides }
    renderPage()
    const actions = screen.getByTestId('detail-header-actions')
    expect(within(actions).getByTestId('gps-button')).toBeTruthy()
  })

  it('has none in the header once the trip has stages', () => {
    state.weather = undefined
    state.trip = { ...trip(['s1', 's2']), routeSlug: 'mon-parcours', registered: true }
    renderPage()
    const actions = screen.getByTestId('detail-header-actions')
    expect(within(actions).queryByTestId('gps-button')).toBeNull()
  })

  it('has none without a route', () => {
    state.weather = undefined
    state.trip = trip([])
    renderPage()
    expect(screen.queryByTestId('gps-button')).toBeNull()
  })
})

describe('TripDetailPage — a lone route drawn like a solo ride (WEB-324)', () => {
  const route = { slug: 'rs1', name: 'Parcours' } as RouteDetailDto

  beforeEach(() => {
    state.section = undefined
    state.map = undefined
    state.routes = new Map()
  })
  afterEach(cleanup)

  it("draws a trip of one stage on its stage's route map, with its fullscreen map", () => {
    state.trip = trip(['s1'])
    state.weather = weatherFor(['s1'])
    state.routes = new Map([['rs1', route]])
    renderPage()

    expect(screen.getByTestId('route-map-panel').closest('.detail-map--solo')).toBeTruthy()
    expect(screen.queryByTestId('trip-overview-map')).toBeNull()
    expect(state.map?.routeSlug).toBe('rs1')
    expect(state.map?.route).toBe(route)
    expect(state.map?.subject).toBe('stage')
    expect(state.map?.heightVariant).toBe('sticky')
    expect(state.map?.timezone).toBe('Europe/Lisbon')
    const fullscreen = state.map?.fullscreenPath as (color: string) => string
    expect(fullscreen('grade')).toBe(paths.stageMap('np', 'voyage', 'etape-s1'))
    expect(fullscreen('wind')).toBe(`${paths.stageMap('np', 'voyage', 'etape-s1')}?color=wind`)
  })

  it("keeps no trace colour on the lone stage's card: the map is graded", () => {
    state.trip = trip(['s1'])
    state.weather = weatherFor(['s1'])
    state.routes = new Map([['rs1', route]])
    renderPage()
    expect(screen.queryByTestId('stage-track-color')).toBeNull()
  })

  it('draws a trip without stages on its own route, its fullscreen map the trip map', () => {
    state.trip = { ...trip([]), routeSlug: 'rs1' }
    state.weather = undefined
    state.routes = new Map([['rs1', route]])
    renderPage()

    expect(screen.getByTestId('route-map-panel')).toBeTruthy()
    expect(screen.queryByTestId('trip-overview-map')).toBeNull()
    expect(state.map?.routeSlug).toBe('rs1')
    expect(state.map?.timezone).toBe('Europe/Paris')
    const fullscreen = state.map?.fullscreenPath as (color: string) => string
    expect(fullscreen('grade')).toBe(paths.tripMap('np', 'voyage'))
    expect(fullscreen('wind')).toBe(`${paths.tripMap('np', 'voyage')}?color=wind`)
  })

  it("offers the wind of the trip's single leg, without stage, and shares its point with the weather", () => {
    state.trip = { ...trip([]), routeSlug: 'rs1' }
    const leg = weatherLeg(undefined)
    state.weather = {
      status: WeatherStatus.OK,
      stages: [{ leg, departure: { status: WeatherStatus.OK } }],
      attribution: { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' },
    } as TripWeatherDto
    renderPage()

    expect(state.map?.leg).toBe(leg)
    expect(state.map?.attribution).toEqual({
      name: 'Open-Meteo.com',
      url: 'https://open-meteo.com/',
    })
    expect(state.section?.leg).toBe(leg)
    // The two halves of the shared point: the table's selection and the map's open badge
    expect(state.section?.selection).toEqual({ position: 0 })
    expect(state.section?.onSelectionChange).toBeTypeOf('function')
    expect(state.map?.selectedCheckpoint).toBeNull()
    expect(state.map?.onSelectCheckpoint).toBeTypeOf('function')
  })

  it('keeps the overview map for a trip of several stages, and for a stage without a route', () => {
    state.weather = undefined
    state.trip = trip(['s1', 's2'])
    renderPage()
    expect(screen.getByTestId('trip-overview-map')).toBeTruthy()
    expect(screen.queryByTestId('route-map-panel')).toBeNull()
    cleanup()

    const base = trip(['s1'])
    state.trip = { ...base, stages: [{ ...base.stages[0], route: undefined }] }
    renderPage()
    expect(screen.queryByTestId('route-map-panel')).toBeNull()
  })
})
