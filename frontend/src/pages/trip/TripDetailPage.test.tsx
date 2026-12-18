import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RouteDetailDto, TeamDetailDto, TripDto, TripWeatherDto } from '@/api/dto'
import { ReportTargetType, Status, WeatherStatus } from '@/api/dto'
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
  overview: undefined as Record<string, any> | undefined, // eslint-disable-line @typescript-eslint/no-explicit-any
  routes: new Map<string, RouteDetailDto>(),
  teamLoading: false,
  stageRoute: undefined as unknown,
  comments: undefined as Record<string, unknown> | undefined,
  reportTarget: undefined as unknown,
  table: undefined as Record<string, any> | undefined, // eslint-disable-line @typescript-eslint/no-explicit-any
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
    stageRoute: { data: state.stageRoute, isLoading: false },
  }),
  invalidateTripWeather: () => Promise.resolve(),
}))
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { id: 'u' } }),
}))
vi.mock('@/components/trip/TripOverviewMap', () => ({
  TripOverviewMap: (props: Record<string, unknown>) => {
    state.overview = props
    return <div data-testid="trip-overview-map" />
  },
}))
vi.mock('@/components/route/RouteMapPanel', () => ({
  RouteMapPanel: (props: Record<string, unknown>) => {
    state.map = props
    return <div data-testid="route-map-panel" />
  },
}))
// The climb's detail is ClimbDetail's own test: a stand-in with its back button (WEB-340)
vi.mock('@/components/route/climbs/ClimbDetail', () => ({
  ClimbDetail: ({ climb, onBack }: { climb: { number: number }; onBack: () => void }) => (
    <div data-testid="climb-detail" data-climb={climb.number}>
      <button data-testid="climb-back" onClick={onBack}>
        ← Montées
      </button>
    </div>
  ),
}))
vi.mock('@/components/team/TeamContextBanner', () => ({ TeamContextBanner: () => null }))
vi.mock('@/components/moderation/ContentActionsMenu', () => ({
  ContentActionsMenu: ({ targetType }: { targetType: unknown }) => {
    state.reportTarget = targetType
    return null
  },
}))
vi.mock('@/components/comment', () => ({
  CommentSection: (props: Record<string, unknown>) => {
    state.comments = props
    return <div data-testid="comments" />
  },
}))
vi.mock('@/components/route/GpsMenuButton', () => ({
  GpsMenuButton: ({ routeSlug }: { routeSlug: string }) => (
    <div data-testid="gps-button" data-route={routeSlug} />
  ),
}))
vi.mock('@/components/common/PlaceNotesInfo', () => ({
  PlaceNotesInfo: ({ enabled }: { enabled: boolean }) => <span data-testid={`notes-${enabled}`} />,
}))
vi.mock('@/components/common/MediaDisplay', () => ({
  MediaDisplay: () => <div data-testid="media" />,
}))
vi.mock('@/components/weather/RouteWeatherSection', () => ({
  RouteWeatherSection: (props: Record<string, unknown>) => {
    state.section = props
    return <div data-testid="route-weather" />
  },
}))

vi.mock('@/components/weather/StageWeatherTable', () => ({
  StageWeatherTable: (props: Record<string, unknown>) => {
    state.table = props
    return <div data-testid="stage-weather-table" />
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

/** Shows where the page is, and the state of the entry, and goes back. */
function LocationProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <div>
      <span data-testid="location">{location.pathname + location.search}</span>
      <span data-testid="nav-state">{JSON.stringify(location.state)}</span>
      <button data-testid="back" onClick={() => void navigate(-1)} />
    </div>
  )
}

// Both addresses mount the same element, as `routes.config.ts` does (WEB-329).
function renderPage(path: string | string[] = paths.trip('np', 'voyage')) {
  const entries = Array.isArray(path) ? path : [path]
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
          <LocationProbe />
          <Routes>
            {[
              ...Object.values(pathVariants.trip(':teamSlug', ':tripSlug')),
              ...Object.values(pathVariants.stage(':teamSlug', ':tripSlug', ':stageSlug')),
            ].map((p) => (
              <Route key={p} path={p} element={<TripDetailPage />} />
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
    state.stageRoute = undefined
    state.comments = undefined
    state.table = undefined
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

  it('keeps the section when the weather could not be read, at the bare address too (WEB-343)', () => {
    state.weather = undefined
    for (const read of [trip(['s1']), { ...trip([]), routeSlug: 'boucle' }]) {
      cleanup()
      state.trip = read
      renderPage()
      expect(screen.getByTestId('route-weather').closest('#meteo')).toBeTruthy()
      expect(state.section?.offered).toBe(true)
      expect(state.section?.status).toBeUndefined()
    }
  })

  it('offers no weather when the answer has no leg (a draft), nor without stage or route', () => {
    state.trip = trip(['s1'])
    state.weather = { ...weatherFor([]), status: WeatherStatus.OUT_OF_RANGE }
    renderPage()
    expect(state.section?.offered).toBe(false)
    cleanup()
    state.trip = trip([])
    state.weather = undefined
    renderPage()
    expect(screen.queryByTestId('route-weather')).toBeNull()
  })

  it('unrolls no route weather on « Tous » of several stages: the table compares them', () => {
    state.trip = trip(['s1', 's2'])
    state.weather = weatherFor(['s1', 's2'])
    renderPage()
    expect(screen.queryByTestId('route-weather')).toBeNull()
    expect(screen.getByTestId('stage-weather-table')).toBeTruthy()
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

  // docs/LEDGER_*.md WEB-329: the stage's « GPS » is beside its name in its view, not on its card.
  it("offers no « GPS » on the stage cards: it is beside the stage's name in its view (WEB-329)", () => {
    state.weather = undefined
    for (const overrides of [{ registered: true }, {}, { status: Status.CANCELLED }]) {
      state.trip = { ...trip(['s1', 's2']), ...overrides }
      renderPage()
      expect(screen.queryByTestId('gps-button')).toBeNull()
      cleanup()
    }
  })
})

// D6 (docs/LEDGER_*.md WEB-206): a trip with a route of its own and no stages has its « GPS »
// in the header, whoever reads (WEB-286); with several stages, each stage's view has its own (WEB-329).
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

  it("has its only stage's in the header at the bare address, as a solo ride (WEB-329)", () => {
    state.weather = undefined
    state.trip = { ...trip(['s1']), registered: true }
    renderPage()
    const actions = screen.getByTestId('detail-header-actions')
    expect(within(actions).getByTestId('gps-button').getAttribute('data-route')).toBe('rs1')
  })

  it('has none in the header once the trip has several stages', () => {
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

// docs/LEDGER_*.md WEB-323: the server refuses to leave a cancelled trip. A finished one keeps the
// button, on purpose (WEB-211).
describe('TripDetailPage — « Quitter le voyage » (WEB-323)', () => {
  afterEach(cleanup)

  it.each([
    ['published', {}, true],
    ['finished', { finished: true }, true],
    ['cancelled', { status: Status.CANCELLED }, false],
    ['cancelled and finished', { status: Status.CANCELLED, finished: true }, false],
  ])('for who has joined a %s trip', (_, overrides, offered) => {
    state.weather = undefined
    state.trip = { ...trip(['s1', 's2']), registered: true, ...overrides }
    renderPage()
    expect(screen.queryAllByRole('button', { name: 'Quitter le voyage' })).toHaveLength(
      offered ? 1 : 0
    )
    expect(screen.queryByRole('button', { name: 'Rejoindre le voyage' })).toBeNull()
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

  it("shows the lone stage in full, not a card, at the trip's address (WEB-346)", () => {
    const base = trip(['s1'])
    state.trip = { ...base, stages: [{ ...base.stages[0], averageSpeed: 25 }] }
    state.weather = weatherFor(['s1'])
    state.routes = new Map([['rs1', route]])
    renderPage()
    expect(screen.queryByTestId('trip-stages')).toBeNull()
    const panel = screen.getByTestId('stage-panel')
    expect(within(panel).getByRole('heading', { level: 2, name: 'Étape s1' })).toBeTruthy()
    expect(screen.getByTestId('stage-stats').textContent).toContain('60')
    expect(screen.getByTestId('stage-stats').textContent).toMatch(/[Aa]rrivée/)
    // Its « GPS » is the header's alone, as a solo ride's.
    expect(screen.getAllByTestId('gps-button')).toHaveLength(1)
    expect(within(panel).queryByTestId('gps-button')).toBeNull()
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

  it("draws a trip of one stage on its stage's route even when the trip has its own (WEB-329)", () => {
    state.trip = { ...trip(['s1']), routeSlug: 'mon-parcours' }
    state.weather = undefined
    state.routes = new Map([['rs1', route]])
    renderPage()
    expect(screen.getByTestId('route-map-panel')).toBeTruthy()
    expect(state.map?.routeSlug).toBe('rs1')
    const actions = screen.getByTestId('detail-header-actions')
    expect(within(actions).getByTestId('gps-button').getAttribute('data-route')).toBe('rs1')
  })

  it('gives no colour in the bar to a stage without a route (WEB-329)', () => {
    state.weather = undefined
    const base = trip(['s1', 's2'])
    state.trip = { ...base, stages: [base.stages[0], { ...base.stages[1], route: undefined }] }
    renderPage()
    const [first, second] = screen.getAllByTestId('stage-bar-item')
    expect(first.firstElementChild?.classList.contains('group-bar-text')).toBe(false)
    expect(second.firstElementChild?.classList.contains('group-bar-text')).toBe(true)
  })

  it('keeps the overview map for a trip of several stages, and none for a lone stage without route', () => {
    state.weather = undefined
    state.trip = trip(['s1', 's2'])
    renderPage()
    expect(screen.getByTestId('trip-overview-map')).toBeTruthy()
    expect(screen.queryByTestId('route-map-panel')).toBeNull()
    cleanup()

    const base = trip(['s1'])
    state.trip = { ...base, stages: [{ ...base.stages[0], route: undefined }] }
    const { container } = renderPage()
    expect(screen.queryByTestId('route-map-panel')).toBeNull()
    expect(screen.queryByTestId('trip-overview-map')).toBeNull()
    expect(container.querySelector('.detail-layout--no-map')).toBeTruthy()
  })
})

// ---------------------------------------------------------------------------------------------
// The trip's page opened on a stage (docs/LEDGER_*.md WEB-329): the cases of the former stage page,
// now the view of a stage, and the bar, the threads and the history of the page's two addresses.
// ---------------------------------------------------------------------------------------------

const STAGE_1 = paths.stage('np', 'voyage', 'etape-1')
const STAGE_2 = paths.stage('np', 'voyage', 'etape-2')
const TRIP_PATH = paths.trip('np', 'voyage')

/** A trip of two stages, the first with a route and a note, the second without a route. */
const twoStages = (overrides: Partial<TripDto> = {}): TripDto => {
  const base = trip(['1', '2'])
  return {
    ...base,
    stages: [
      {
        ...base.stages[0],
        media: { markdown: 'Col au départ', assets: { attachments: [] } },
        route: { slug: 'aller', distance: 72_000, elevationGain: 1_650, media: { assets: {} } },
      },
      { ...base.stages[1], route: undefined },
    ],
    ...overrides,
  } as TripDto
}

const stageWeatherOf = (leg = weatherLeg(undefined)): TripWeatherDto => ({
  status: WeatherStatus.OK,
  stages: [{ stageId: '1', leg, departure: { status: leg.status } }],
  attribution: { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' },
})

function resetStageState() {
  state.trip = twoStages()
  state.weather = stageWeatherOf()
  state.section = undefined
  state.map = undefined
  state.overview = undefined
  state.routes = new Map([['aller', { slug: 'aller', name: 'Bulk' } as RouteDetailDto]])
  state.teamLoading = false
  state.stageRoute = { slug: 'aller', name: 'Aller' } as RouteDetailDto
  state.comments = undefined
  state.reportTarget = undefined
  state.table = undefined
}

describe("TripDetailPage — a stage's view (WEB-329)", () => {
  beforeEach(resetStageState)
  afterEach(cleanup)

  it("passes the stage's canEdit to the notes info of its places", () => {
    const places = {
      startPlace: { id: 'p1', name: 'Départ', startPlace: true, endPlace: false },
      endPlace: { id: 'p2', name: 'Arrivée', startPlace: false, endPlace: true },
    }
    const base = twoStages()
    const stages = (canEdit: boolean) =>
      base.stages.map((st, i) =>
        i === 0 ? { ...st, ...places, permissions: { ...st.permissions, canEdit } } : st
      )
    state.trip = twoStages({ stages: stages(true) } as Partial<TripDto>)
    renderPage(STAGE_1)
    expect(screen.getAllByTestId('notes-true')).toHaveLength(2)
    cleanup()
    state.trip = twoStages({ stages: stages(false) } as Partial<TripDto>)
    renderPage(STAGE_1)
    expect(screen.getAllByTestId('notes-false')).toHaveLength(2)
  })

  it('draws as soon as the trip is read, without waiting for the team (WEB-326)', () => {
    state.teamLoading = true
    renderPage(STAGE_1)
    expect(screen.getByRole('heading', { level: 1, name: 'Voyage' })).toBeTruthy()
  })

  it("has one h1, the trip's: the stage is the h2 of its panel, « Étape 1 sur 2 » above it", () => {
    renderPage(STAGE_1)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const panel = screen.getByTestId('stage-panel')
    expect(within(panel).getByRole('heading', { level: 2, name: 'Étape 1' })).toBeTruthy()
    expect(within(panel).getByText('Étape 1 sur 2')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Retour au voyage/ })).toBeNull()
    expect(screen.queryByTestId('sibling-nav')).toBeNull()
  })

  it('moves from a stage to the other by the bar, « Tous » being the trip', () => {
    renderPage(STAGE_1)
    const items = screen.getAllByTestId('stage-bar-item')
    expect(items).toHaveLength(2)
    expect(items[0].getAttribute('aria-current')).toBe('true')
    const second = screen.getByRole('link', { name: /2 · Étape 2/ })
    expect(second.getAttribute('href')).toBe(STAGE_2)
    expect(screen.getByTestId('stage-bar-all').getAttribute('href')).toBe(TRIP_PATH)
    expect(screen.getByTestId('stage-bar-all').getAttribute('aria-current')).toBeNull()
  })

  it('gives its figures, its untitled instructions and « GPS » in its panel, and the people', () => {
    state.trip = twoStages({ participantCount: 3 } as Partial<TripDto>)
    renderPage(STAGE_1)
    expect(screen.getByTestId('stage-stats')).toBeTruthy()
    expect(screen.getByTestId('stage-instructions')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Consignes' })).toBeNull()
    expect(screen.queryByTestId('trip-instructions')).toBeNull()
    const gps = within(screen.getByTestId('stage-panel')).getByTestId('gps-button')
    expect(gps.getAttribute('data-route')).toBe('aller')
    // One joins the trip, not a stage: the people are the trip's, in every view.
    expect(screen.getByText('Personnes inscrites')).toBeTruthy()
  })

  it('draws no empty figures frame for a stage without a route (WEB-188)', () => {
    renderPage(STAGE_2)
    expect(screen.queryByTestId('stage-stats')).toBeNull()
  })

  it("hands the route's weather the stage's leg, departure and zone, under #meteo", () => {
    renderPage(STAGE_1)
    const stageWeather = (state.weather as TripWeatherDto).stages[0]
    expect(screen.getByTestId('route-weather').closest('#meteo')).toBeTruthy()
    expect(state.section?.subject).toBe('stage')
    expect(state.section?.leg).toBe(stageWeather.leg)
    expect(state.section?.departure).toBe(stageWeather.departure)
    expect(state.section?.timezone).toBe('Europe/Lisbon')
    expect(state.section?.offered).toBe(true)
    expect(state.section?.titleId).toBe('stage-weather-title')
  })

  it('offers no weather on a cancelled trip', () => {
    state.trip = twoStages({ status: Status.CANCELLED })
    renderPage(STAGE_1)
    expect(state.section?.offered).toBe(false)
  })

  it('gives no thread to a reader who may not comment, and the stage’s own to a member', () => {
    const base = twoStages()
    state.trip = {
      ...base,
      permissions: { ...base.permissions, canComment: false },
      stages: base.stages.map((st) => ({
        ...st,
        permissions: { ...st.permissions, canComment: false },
      })),
    } as TripDto
    renderPage(STAGE_1)
    expect(screen.queryByTestId('comments')).toBeNull()
    cleanup()

    state.trip = twoStages()
    renderPage(STAGE_1)
    expect(state.comments?.entityType).toBe('stages')
    expect(state.comments?.entitySlug).toBe('etape-1')
  })

  it("reports the trip from a stage's view, and keeps « Rejoindre » in the header", () => {
    renderPage(STAGE_1)
    expect(state.reportTarget).toBe(ReportTargetType.TRIP)
    const actions = screen.getByTestId('detail-header-actions')
    expect(within(actions).getByRole('button', { name: /Rejoindre le voyage/ })).toBeTruthy()
    expect(
      within(screen.getByTestId('stage-panel')).queryByRole('button', { name: /Rejoindre/ })
    ).toBeNull()
  })

  it('keeps the bar a direct child of .trip-stages-page, with nothing stuck at the foot', () => {
    for (const path of [TRIP_PATH, STAGE_1]) {
      renderPage(path)
      // PublicationChildBar writes --group-bar-height on its parent: a wrapper would break it.
      expect(
        screen.getByTestId('stage-bar').parentElement?.classList.contains('trip-stages-page')
      ).toBe(true)
      expect(screen.queryByTestId('group-join-bar')).toBeNull()
      expect(document.querySelector('.group-join-bar')).toBeNull()
      cleanup()
    }
  })

  it('links the stage thread to the trip’s, and « Tous » to the stages that have comments', () => {
    renderPage(STAGE_1)
    expect(
      within(screen.getByTestId('trip-thread-link')).getByRole('link').getAttribute('href')
    ).toBe(TRIP_PATH)
    cleanup()

    const base = twoStages()
    state.trip = {
      ...base,
      stages: [base.stages[0], { ...base.stages[1], commentCount: 3 }],
    } as TripDto
    renderPage(TRIP_PATH)
    const links = within(screen.getByTestId('stage-thread-links')).getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute('href')).toBe(STAGE_2)
  })
})

describe("TripDetailPage — the Météo mode of a stage's map (WEB-118, WEB-329)", () => {
  beforeEach(resetStageState)
  afterEach(cleanup)

  const layer = () => state.overview!.layerStage
  const fullscreen = (color: string) => layer().fullscreenPath(color) as string

  it("hands its map the stage's own route read, its leg in the stage's zone, with the credit", () => {
    state.routes = new Map([['aller', { slug: 'aller', name: 'Bulk' } as RouteDetailDto]])
    renderPage(STAGE_1)
    expect(screen.getByTestId('trip-overview-map')).toBeTruthy()
    expect(screen.queryByTestId('route-map-panel')).toBeNull()
    expect(state.overview?.staged).toBe(true)
    expect(layer().route).toBe(state.stageRoute)
    expect(layer().leg).toBe((state.weather as TripWeatherDto).stages[0].leg)
    expect(state.overview?.weather?.attribution).toEqual(
      (state.weather as TripWeatherDto).attribution
    )
    expect(state.overview?.timezone).toBe('Europe/Lisbon')
    expect(state.overview?.subject).toBeUndefined()
  })

  it("opens the stage's fullscreen map in the mode its line is in", () => {
    renderPage(STAGE_1)
    expect(fullscreen('grade')).toBe(paths.stageMap('np', 'voyage', 'etape-1'))
    expect(fullscreen('wind')).toBe(`${paths.stageMap('np', 'voyage', 'etape-1')}?color=wind`)
  })

  it('offers no Météo mode for a stage gone, nor on a cancelled trip', () => {
    state.weather = stageWeatherOf(weatherLeg(undefined, { status: WeatherStatus.OUT_OF_RANGE }))
    renderPage(STAGE_1)
    expect(layer().leg).toBeUndefined()
    cleanup()
    state.weather = stageWeatherOf()
    state.trip = twoStages({ status: Status.CANCELLED })
    renderPage(STAGE_1)
    expect(layer().leg).toBeUndefined()
  })

  it("shares the map's point with the stage's « Heure par heure » (WEB-117)", () => {
    renderPage(STAGE_1)
    expect(state.overview?.selectedCheckpoint).toBeNull()
    act(() => state.overview!.onSelectCheckpoint(1))
    expect(state.section?.selection).toMatchObject({ position: 1, fromMap: true })
  })
})

describe('TripDetailPage — the bar and the history of the two addresses (WEB-329)', () => {
  beforeEach(resetStageState)
  afterEach(cleanup)

  it('keeps the page mounted from « Tous » to a stage and back: the h1 is the same node', () => {
    renderPage(TRIP_PATH)
    const h1 = screen.getByRole('heading', { level: 1 })
    fireEvent.click(screen.getAllByTestId('stage-bar-item')[1])
    expect(screen.getByTestId('location').textContent).toBe(STAGE_2)
    expect(screen.getByTestId('stage-panel')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1 })).toBe(h1)
    fireEvent.click(screen.getByTestId('stage-bar-all'))
    expect(screen.getByTestId('location').textContent).toBe(TRIP_PATH)
    expect(screen.queryByTestId('stage-panel')).toBeNull()
    expect(screen.getByRole('heading', { level: 1 })).toBe(h1)
  })

  it('pushes from « Tous », replaces from a stage to the other', () => {
    renderPage(TRIP_PATH)
    fireEvent.click(screen.getAllByTestId('stage-bar-item')[0])
    fireEvent.click(screen.getAllByTestId('stage-bar-item')[1])
    expect(screen.getByTestId('location').textContent).toBe(STAGE_2)
    // The second click replaced the first stage's entry: back is « Tous ».
    fireEvent.click(screen.getByTestId('back'))
    expect(screen.getByTestId('location').textContent).toBe(TRIP_PATH)
    expect(screen.queryByTestId('stage-panel')).toBeNull()
  })

  it('opens « Tous » at the bare address even for who has joined', () => {
    state.trip = twoStages({ registered: true })
    renderPage(TRIP_PATH)
    expect(screen.getByTestId('stage-bar-all').getAttribute('aria-current')).toBe('true')
    expect(screen.queryByTestId('stage-panel')).toBeNull()
    expect(screen.getByTestId('location').textContent).toBe(TRIP_PATH)
  })

  it('shows one « J’y vais », in the header, in every view, for who has joined (WEB-346)', () => {
    state.trip = twoStages({ registered: true })
    for (const path of [TRIP_PATH, STAGE_1]) {
      renderPage(path)
      expect(screen.getAllByText("J'y vais")).toEqual([
        within(screen.getByTestId('header-registered')).getByText("J'y vais"),
      ])
      cleanup()
    }
    state.trip = twoStages()
    renderPage(TRIP_PATH)
    expect(screen.queryByTestId('header-registered')).toBeNull()
  })

  it('shows « Personnes inscrites » in every view, nobody yet included (WEB-346)', () => {
    for (const path of [TRIP_PATH, STAGE_1]) {
      renderPage(path)
      const people = screen.getByRole('region', { name: 'Personnes inscrites' })
      expect(within(people).getByText(/^0 personnes?$/)).toBeTruthy()
      cleanup()
    }
  })

  it('says « Parcours à venir » on a stage to come without a route, card and view (WEB-346)', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2026-10-20T08:00:00Z'))
      for (const path of [TRIP_PATH, STAGE_2]) {
        renderPage(path)
        expect(screen.getAllByText('Parcours à venir')).toHaveLength(1)
        cleanup()
      }
      renderPage(STAGE_1)
      expect(screen.queryByText('Parcours à venir')).toBeNull()
      cleanup()
      // Over, it has nothing to come.
      vi.setSystemTime(new Date('2026-10-27T08:00:00Z'))
      renderPage(STAGE_2)
      expect(screen.queryByText('Parcours à venir')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the map’s colour mode in the stages’ addresses', () => {
    renderPage(`${TRIP_PATH}?color=wind`)
    for (const item of screen.getAllByTestId('stage-bar-item')) {
      expect(item.getAttribute('href')).toContain('color=wind')
    }
  })

  it('opens « Tous » on the first stage with a route, its layers on offer (WEB-329)', () => {
    renderPage(TRIP_PATH)
    const layer = state.overview!.layerStage
    expect(state.overview!.staged).toBe(false)
    expect(layer.itemId).toBe('1')
    expect(layer.route).toBe(state.routes.get('aller'))
    expect(state.overview!.timezone).toBe('Europe/Lisbon')
    expect(layer.fullscreenPath('wind')).toBe(
      `${paths.stageMap('np', 'voyage', 'etape-1')}?color=wind`
    )
  })

  it('opens the stage on the layer asked for, a push that keeps the scroll', () => {
    renderPage(TRIP_PATH)
    act(() => state.overview!.onLayer('grade'))
    expect(screen.getByTestId('location').textContent).toBe(STAGE_1)
    expect(JSON.parse(screen.getByTestId('nav-state').textContent!).keepScroll).toBe(true)
    cleanup()
    renderPage(TRIP_PATH)
    act(() => state.overview!.onLayer('surface'))
    expect(screen.getByTestId('location').textContent).toBe(`${STAGE_1}?color=surface`)
    fireEvent.click(screen.getByTestId('back'))
    expect(screen.getByTestId('location').textContent).toBe(TRIP_PATH)
  })

  it('offers no layer when no stage has a route', () => {
    const base = twoStages()
    state.trip = { ...base, stages: base.stages.map((st) => ({ ...st, route: undefined })) }
    renderPage(TRIP_PATH)
    expect(state.overview?.layerStage).toBeUndefined()
  })

  it('draws no bar for a trip without stages, and says a stage is missing at an unknown one', () => {
    state.trip = trip([])
    state.weather = undefined
    renderPage(TRIP_PATH)
    expect(screen.queryByTestId('stage-bar')).toBeNull()
    expect(document.querySelector('.trip-stages-page')).toBeNull()
    cleanup()

    renderPage(paths.stage('np', 'voyage', 'inconnue'))
    expect(screen.getByTestId('stage-not-found')).toBeTruthy()
    expect(screen.queryByTestId('stage-bar')).toBeNull()
  })

  it('says a stage is gone, shows « Tous » and the trip’s thread', () => {
    renderPage(paths.stage('np', 'voyage', 'etape-supprimee'))
    expect(screen.getByTestId('stage-not-found')).toBeTruthy()
    expect(screen.getByTestId('stage-bar-all').getAttribute('aria-current')).toBe('true')
    expect(screen.queryByTestId('stage-panel')).toBeNull()
    expect(state.comments?.entityType).toBe('trips')
  })

  it('leads a card of « Tous » to the stage’s view, the scroll kept', () => {
    renderPage(TRIP_PATH)
    const card = within(screen.getByTestId('trip-stages')).getAllByRole('link')[0]
    fireEvent.click(card)
    expect(screen.getByTestId('location').textContent).toBe(STAGE_1)
    expect(JSON.parse(screen.getByTestId('nav-state').textContent!).keepScroll).toBe(true)
  })

  it('keeps the very same map from « Tous » to a stage, to a stage without route and back', () => {
    const { container } = renderPage(TRIP_PATH)
    const map = screen.getByTestId('trip-overview-map')
    const box = () => container.querySelector('.detail-map')
    const click = (testId: string) => fireEvent.click(screen.getByTestId(testId))
    const items = () => screen.getAllByTestId('stage-bar-item')
    expect(state.overview!.staged).toBe(false)
    expect(box()?.classList.contains('detail-map--solo')).toBe(true)

    fireEvent.click(items()[0])
    expect(screen.getByTestId('trip-overview-map')).toBe(map)
    expect(state.overview!.staged).toBe(true)
    expect(state.overview!.layerStage.itemId).toBe('1')

    fireEvent.click(items()[1])
    expect(screen.getByTestId('trip-overview-map')).toBe(map)
    expect(state.overview!.staged).toBe(true)
    expect(state.overview!.layerStage).toBeUndefined()
    expect(container.querySelector('.detail-layout--no-map')).toBeNull()
    expect(box()?.classList.contains('detail-map--solo')).toBe(true)

    click('stage-bar-all')
    expect(screen.getByTestId('trip-overview-map')).toBe(map)
    expect(state.overview!.staged).toBe(false)
    expect(screen.queryByTestId('route-map-panel')).toBeNull()
  })

  it('draws the stages of a trip that has its own route too, not that route (WEB-329)', () => {
    state.trip = { ...trip(['1', '2']), routeSlug: 'mon-parcours' }
    renderPage(TRIP_PATH)
    expect(state.overview!.items.map((i: { id: string }) => i.id)).toEqual(['1', '2'])
  })
})

describe('TripDetailPage — a trip of one stage, at its two addresses (WEB-329)', () => {
  beforeEach(() => {
    resetStageState()
    const base = trip(['1'])
    state.trip = {
      ...base,
      stages: [{ ...base.stages[0], route: { slug: 'aller', media: { assets: {} } } }],
    } as unknown as TripDto
    state.weather = stageWeatherOf()
  })
  afterEach(cleanup)

  it('has, at its bare address, no bar, the stage’s panel and map, and the trip’s thread', () => {
    renderPage(TRIP_PATH)
    expect(screen.queryByTestId('stage-bar')).toBeNull()
    expect(screen.getByTestId('route-map-panel')).toBeTruthy()
    expect(screen.getByTestId('stage-panel')).toBeTruthy()
    expect(state.comments?.entityType).toBe('trips')
  })

  it('has, at the stage’s address, no bar, its panel « Étape » and its thread, and stays there', () => {
    renderPage(paths.stage('np', 'voyage', 'etape-1'))
    expect(screen.queryByTestId('stage-bar')).toBeNull()
    const panel = screen.getByTestId('stage-panel')
    expect(within(panel).getByText('Étape')).toBeTruthy()
    expect(state.comments?.entityType).toBe('stages')
    expect(screen.getByTestId('location').textContent).toBe(paths.stage('np', 'voyage', 'etape-1'))
  })
})

describe("TripDetailPage — the stages' weather on « Tous » (WEB-329)", () => {
  beforeEach(resetStageState)
  afterEach(cleanup)

  it("compares the stages in a table fed with the page's trip and weather", () => {
    renderPage(TRIP_PATH)
    expect(screen.getByTestId('stage-weather-table')).toBeTruthy()
    expect(state.table!.trip).toBe(state.trip)
    expect(state.table!.weather).toBe(state.weather)
    expect(state.table!.isLoading).toBe(false)
    expect(state.table!.onRetry).toBeTypeOf('function')
    expect(state.table!.trackStrokeOf('1')).toBeDefined()
  })

  it("leads a row to the stage's address, the map's colour mode kept", () => {
    const stageTwo = (state.trip as TripDto).stages[1]
    renderPage(TRIP_PATH)
    expect(state.table!.stageTo(stageTwo)).toBe(paths.stage('np', 'voyage', 'etape-2'))
    cleanup()
    renderPage(`${TRIP_PATH}?color=wind`)
    expect(state.table!.stageTo(stageTwo)).toContain('color=wind')
  })

  it('sits full width after the layout, before the comments, with no #meteo of its own', () => {
    const { container } = renderPage(TRIP_PATH)
    const table = screen.getByTestId('stage-weather-table')
    expect(container.querySelector('.detail-side')?.contains(table)).toBe(false)
    const layout = container.querySelector('.detail-layout')!
    expect(layout.contains(table)).toBe(false)
    expect(layout.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(
      table.compareDocumentPosition(screen.getByTestId('comments')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(container.querySelector('#meteo')).toBeNull()
  })

  it("has no table in a stage's view, nor for a trip of one stage or of none", () => {
    renderPage(STAGE_1)
    expect(screen.queryByTestId('stage-weather-table')).toBeNull()
    cleanup()
    state.trip = trip(['1'])
    renderPage(TRIP_PATH)
    expect(screen.queryByTestId('stage-weather-table')).toBeNull()
    cleanup()
    state.trip = trip([])
    renderPage(TRIP_PATH)
    expect(screen.queryByTestId('stage-weather-table')).toBeNull()
  })

  it('falls back to « Tous », table included, for a stage the trip no longer has', () => {
    renderPage(paths.stage('np', 'voyage', 'etape-inconnue'))
    expect(screen.getByTestId('stage-weather-table')).toBeTruthy()
  })
})

describe('TripDetailPage — the climbs of the stage in view (WEB-340)', () => {
  const line = {
    type: 'LineString',
    coordinates: Array.from({ length: 6 }, (_, i) => [5, 45 + i * 0.09, 300, i * 10_000]),
  }
  const withClimbs = (slug: string, n: number) =>
    ({
      slug,
      distance: 50_000,
      waypoints: [],
      tracks: [
        {
          line,
          climbs: Array.from({ length: n }, (_, i) => ({
            startDistance: 5000 + i * 20_000,
            endDistance: 10_000 + i * 20_000,
          })),
        },
      ],
    }) as unknown as RouteDetailDto
  const wide = (on: boolean) =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: on && query.includes('min-width: 64em'),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    )
  const rows = () => screen.queryAllByTestId('route-climb-row')
  const stagePath = (id: string, suffix = '') => paths.stage('np', 'voyage', `etape-${id}`) + suffix

  beforeEach(() => {
    state.overview = undefined
    state.map = undefined
    state.section = undefined
    state.table = undefined
    state.teamLoading = false
    state.stageRoute = undefined
    state.routes = new Map([
      ['r1', withClimbs('r1', 2)],
      ['r2', withClimbs('r2', 0)],
    ])
    wide(true)
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('opens the detail in the column of the stage the address names, the list back on « ← Montées »', () => {
    state.trip = trip(['1', '2'])
    state.weather = weatherFor(['1', '2'])
    renderPage(stagePath('1', '?montee=1'))
    expect(screen.getByTestId('climb-detail').getAttribute('data-climb')).toBe('1')
    expect(screen.queryByTestId('stage-panel')).toBeNull()
    expect(state.overview?.climbs.layer.open).toBe(1)
    fireEvent.click(screen.getByTestId('climb-back'))
    expect(screen.queryByTestId('climb-detail')).toBeNull()
    expect(screen.getByTestId('stage-panel')).toBeTruthy()
    expect(rows()).toHaveLength(2)
    expect(screen.getByTestId('location').textContent).toBe(stagePath('1'))
  })

  it('has no « montee » in the bar’s addresses', () => {
    state.trip = trip(['1', '2'])
    state.weather = weatherFor(['1', '2'])
    renderPage(stagePath('1', '?montee=1'))
    const links = screen
      .getAllByRole('link')
      .map((a) => a.getAttribute('href') ?? '')
      .filter((href) => href.includes('/etapes/') || href.includes('/stages/'))
    expect(links.length).toBeGreaterThan(0)
    for (const href of links) expect(href).not.toContain('montee')
  })

  it('has no list for a stage without route, nor for a route without climb', () => {
    state.trip = trip(['1', '2'])
    state.weather = weatherFor(['1', '2'])
    renderPage(stagePath('2', '?montee=1'))
    expect(rows()).toHaveLength(0)
    expect(screen.queryByTestId('climb-detail')).toBeNull()
    cleanup()
    const noRoute = trip(['1', '2'])
    ;(noRoute.stages[0] as unknown as { route?: unknown }).route = undefined
    state.trip = noRoute
    renderPage(stagePath('1', '?montee=1'))
    expect(rows()).toHaveLength(0)
    expect(screen.queryByTestId('climb-detail')).toBeNull()
  })

  it('has neither a list nor a layer on « Tous », and ignores ?montee there', () => {
    state.trip = trip(['1', '2'])
    state.weather = weatherFor(['1', '2'])
    renderPage(`${paths.trip('np', 'voyage')}?montee=1`)
    expect(rows()).toHaveLength(0)
    expect(screen.queryByTestId('climb-detail')).toBeNull()
    expect(state.overview?.climbs).toBeUndefined()
  })

  it('opens a stage’s climb from the map layer, bringing the column into view', () => {
    state.trip = trip(['1', '2'])
    state.weather = weatherFor(['1', '2'])
    renderPage(stagePath('1'))
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: -200 } as DOMRect)
    act(() => state.overview?.climbs.layer.onOpen(2))
    expect(screen.getByTestId('climb-detail').getAttribute('data-climb')).toBe('2')
    expect(screen.getByTestId('location').textContent).toBe(stagePath('1', '?montee=2'))
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }))
  })

  it('has the list and the layer on a trip of one stage, drawn as a solo ride', () => {
    state.trip = trip(['1'])
    state.weather = weatherFor(['1'])
    renderPage()
    expect(rows()).toHaveLength(2)
    expect(state.map?.climbLayer).toBeTruthy()
    fireEvent.click(rows()[0])
    expect(screen.getByTestId('climb-detail')).toBeTruthy()
    expect(screen.getByTestId('location').textContent).toBe(
      `${paths.trip('np', 'voyage')}?montee=1`
    )
  })
  describe('« Cols et montées du voyage » on « Tous »', () => {
    const overview = () => screen.queryByTestId('trip-climbs-overview')
    const sized = (slug: string, n: number) => {
      const route = withClimbs(slug, n) as unknown as {
        tracks: { climbs: Record<string, unknown>[] }[]
      }
      route.tracks[0].climbs.forEach((c) => {
        c.elevationGain = 150
        c.averageGradient = 6
      })
      return route as unknown as RouteDetailDto
    }
    beforeEach(() => {
      state.routes = new Map([
        ['r1', sized('r1', 2)],
        ['r2', sized('r2', 1)],
      ])
      state.trip = trip(['1', '2'])
      state.weather = weatherFor(['1', '2'])
    })

    it('sums the trip up and has a card per stage', () => {
      renderPage()
      expect(overview()).toBeTruthy()
      expect(screen.getByTestId('trip-climbs-summary').textContent?.replace(/\s/g, ' ')).toBe(
        '3 montées · 450 m de dénivelé en montée'
      )
      expect(screen.getAllByTestId('trip-climbs-stage')).toHaveLength(2)
      expect(screen.getAllByTestId('child-climb-link')).toHaveLength(3)
    })

    it('is absent on a stage, and on a trip of one stage', () => {
      renderPage(stagePath('1'))
      expect(overview()).toBeNull()
      cleanup()
      state.trip = trip(['1'])
      state.weather = weatherFor(['1'])
      renderPage()
      expect(overview()).toBeNull()
    })

    it('opens the stage on the climb with a push, and Back returns to « Tous »', () => {
      renderPage()
      fireEvent.click(screen.getAllByTestId('child-climb-link')[2])
      expect(screen.getByTestId('location').textContent).toBe(stagePath('2', '?montee=1'))
      expect(screen.getByTestId('climb-detail').getAttribute('data-climb')).toBe('1')
      expect(overview()).toBeNull()
      fireEvent.click(screen.getByTestId('back'))
      expect(overview()).toBeTruthy()
      expect(screen.queryByTestId('climb-detail')).toBeNull()
    })
  })
})
