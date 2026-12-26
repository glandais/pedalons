import type { TraceLegendContent } from '@/lib/traceLegend'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { stubOnScreen } from '@/test/onScreen'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type {
  RideDto,
  RideGroupDto,
  RideWeatherDto,
  RouteDetailDto,
  TeamDetailDto,
} from '@/api/dto'
import { Status, WeatherStatus } from '@/api/dto'
import { okWeather, plain, weatherLeg } from '@/test/weatherFixtures'
import { pathVariants, paths } from '@/config/paths'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  team: undefined as unknown,
  ride: undefined as unknown,
  weather: undefined as unknown,
  join: (() => {}) as (groupId: string) => void,
  switchTo: (() => {}) as (groupId: string) => void,
  stories: undefined as unknown,
  rideError: null as unknown,
  map: {} as Record<string, unknown>,
  mapProps: {} as Record<string, unknown>,
  routes: new Map<string, unknown>(),
  isAuthenticated: true,
  leave: (() => {}) as (groupId: string) => void,
}))

vi.mock('./rideDetailData', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./rideDetailData')>()
  return {
    ...actual,
    useRideStories: () => ({ data: state.stories, isError: false, refetch: () => {} }),
    useRideDetailData: () => {
      const ride = state.ride as RideDto
      const weather = state.weather as RideWeatherDto | undefined
      const solo = actual.soloGroup(ride)
      return {
        team: { data: state.team, isLoading: false },
        ride: {
          data: ride,
          isLoading: false,
          isError: !!state.rideError,
          error: state.rideError,
          refetch: () => {},
        },
        weather: { data: weather, isLoading: false, isFetching: false, refetch: () => {} },
        routes: { data: undefined },
        routesBySlug: state.routes,
        soloGroup: solo,
        soloLeg: solo ? actual.ownLeg(ride, weather) : undefined,
      }
    },
  }
})
vi.mock('@/components/common/PlaceNotesInfo', () => ({
  PlaceNotesInfo: ({ enabled }: { enabled: boolean }) => <span data-testid={`notes-${enabled}`} />,
}))
vi.mock('@/components/ride/DraftRideWeather', () => ({
  DraftRideWeather: ({ teamSlug }: { teamSlug: string }) => (
    <div data-testid="draft-weather">{teamSlug}</div>
  ),
}))
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: state.isAuthenticated }),
}))
vi.mock('@/hooks/useRideGroupMembership', () => ({
  useRideGroupMembership: () => ({
    join: (groupId: string) => state.join(groupId),
    leave: (groupId: string) => state.leave(groupId),
    switchTo: (groupId: string) => state.switchTo(groupId),
    isPending: false,
    error: null,
  }),
}))
vi.mock('@/components/ride/ParticipantList', () => ({
  ParticipantList: (props: { source: { groupId?: string } }) => (
    <div data-testid="participant-list">{props.source.groupId}</div>
  ),
}))
vi.mock('@/components/route/GpsMenuButton', () => ({
  GpsMenuButton: ({ routeSlug, subtitle }: { routeSlug: string; subtitle?: string }) => (
    <div data-testid="gps-button" data-route={routeSlug} data-subtitle={subtitle} />
  ),
}))
// The ride's one map (WEB-310): the page hands it the group chosen as `chosen`, which `state.map` keeps
// — the same props a single route's map takes —, and its legend and overlays are drawn.
vi.mock('@/components/route/RoutesMapView', async () => {
  const { TraceLegend } = await import('@/components/map/TraceLegend')
  return {
    RoutesMapView: (props: {
      kmMarkers?: boolean
      chosen?: Record<string, unknown>
      items: { id: string }[]
    }) => {
      state.map = props.chosen ?? {}
      state.mapProps = props
      return (
        <div data-testid="routes-map" data-km-markers={String(!!props.kmMarkers)}>
          {props.chosen?.windLegend ? (
            <TraceLegend content={props.chosen.windLegend as TraceLegendContent} />
          ) : null}
          {props.chosen?.overlays as React.ReactNode}
        </div>
      )
    },
  }
})
vi.mock('@/components/route/RouteMapView', async () => {
  const { TraceLegend } = await import('@/components/map/TraceLegend')
  return {
    RouteMapView: (props: Record<string, unknown>) => {
      state.map = props
      // The panel's content, opened
      return (
        <div data-testid="route-map">
          {props.windLegend ? (
            <TraceLegend content={props.windLegend as TraceLegendContent} />
          ) : null}
          {props.overlays as React.ReactNode}
        </div>
      )
    },
  }
})
// The badges pull react-map-gl: a stand-in saying which popup is open, and a badge to press.
vi.mock('@/components/weather/WeatherCheckpointMarkers', () => ({
  WeatherCheckpointMarkers: ({
    openIndex,
    onOpenChange,
  }: {
    openIndex?: number | null
    onOpenChange?: (index: number | null) => void
  }) => (
    <>
      <span data-testid="markers-open">{String(openIndex)}</span>
      <button type="button" onClick={() => onOpenChange?.(1)}>
        Pastille 1
      </button>
      <button type="button" onClick={() => onOpenChange?.(null)}>
        Fermer la bulle
      </button>
    </>
  ),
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
// The roll call's dialog is RollCall.test's own: a stand-in saying its ride and group
vi.mock('@/components/ride/rollcall/RollCallModal', () => ({
  RollCallModal: ({ rideSlug, group }: { rideSlug: string; group: { id: string } }) => (
    <div data-testid="roll-call-modal">{`${rideSlug}:${group.id}`}</div>
  ),
}))
vi.mock('@/components/comment', () => ({
  CommentSection: () => <div data-testid="comment-section" />,
}))
vi.mock('@/components/messaging/RideDiscussion', () => ({
  RideDiscussion: () => <div data-testid="ride-discussion" />,
}))
vi.mock('@/components/messaging/DiscussionButton', () => ({
  DiscussionButton: () => <button>Discussion</button>,
}))
vi.mock('@/components/moderation/ContentActionsMenu', () => ({ ContentActionsMenu: () => null }))
vi.mock('@/components/ridetemplate/SaveAsTemplateModal', () => ({
  SaveAsTemplateModal: ({ rideSlug }: { rideSlug: string }) => (
    <div data-testid="save-as-template">{rideSlug}</div>
  ),
}))
vi.mock('@/components/team/TeamContextBanner', () => ({ TeamContextBanner: () => null }))
vi.mock('@/components/common/MediaDisplay', () => ({
  MediaDisplay: () => <div data-testid="media-display" />,
}))

import { RideDetailPage } from './RideDetailPage'

// The map mounts once on screen (`DeferredMap`, WEB-96)
beforeEach(stubOnScreen)

const group = (overrides: Partial<RideGroupDto> = {}): RideGroupDto =>
  ({
    id: 'g1',
    name: 'Rapide',
    routeSlug: 'boucle',
    startAt: '2026-10-08T06:40:00Z',
    averageSpeed: 28,
    distance: 82_000,
    elevationGain: 950,
    maxParticipants: 12,
    countParticipants: 11,
    participants: [],
    registered: false,
    full: false,
    ...overrides,
  }) as RideGroupDto

const MEMBER_RIGHTS = {
  canEdit: false,
  canDelete: false,
  canRegister: true,
  canComment: true,
  canSeeParticipants: true,
  indexable: true,
}

const ride = (overrides: Partial<RideDto> = {}): RideDto =>
  ({
    id: 'r1',
    slug: 'sortie',
    name: 'Sortie du samedi',
    status: Status.PUBLISHED,
    finished: false,
    registered: false,
    dateTime: '2026-10-08T06:40:00Z',
    timezone: 'UTC',
    participantCount: 11,
    media: { markdown: '', assets: { images: [], attachments: [] } },
    team: { slug: 'np', name: 'N Peloton', visibility: 'PUBLIC', accessible: true },
    tags: [],
    createdBy: { id: 'u9', displayName: 'Créatrice de la sortie' },
    // What the backend answers a member (docs/LEDGER_*.md WEB-166): the page reads nothing else.
    permissions: MEMBER_RIGHTS,
    groups: [group()],
    ...overrides,
  }) as unknown as RideDto

const member = {
  slug: 'np',
  name: 'N Peloton',
  role: 'MEMBER',
  enableRides: true,
  enableRoutes: true,
} as TeamDetailDto
const OUTSIDER_RIGHTS = {
  canEdit: false,
  canDelete: false,
  canRegister: false,
  canComment: false,
  canSeeParticipants: false,
  indexable: true,
}

/** The router's own, for the tests of the history and of the addresses (WEB-310). */
const router = vi.hoisted(() => ({
  navigate: (() => {}) as (delta: number) => void,
  location: '',
}))
function RouterProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  router.navigate = (delta) => navigate(delta)
  router.location = location.pathname + location.search + location.hash
  return null
}

// The ride's and a group's address mount the same component, as `routes.config.ts` has it: the
// page is the same element in the tree whichever the address.
function pageTree(initialPath = paths.ride('np', 'sortie')) {
  const element = <RideDetailPage />
  return (
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[initialPath]}>
          <RouterProbe />
          <Routes>
            {Object.values(pathVariants.ride(':teamSlug', ':rideSlug')).map((path) => (
              <Route key={path} path={path} element={element} />
            ))}
            {Object.values(pathVariants.rideGroup(':teamSlug', ':rideSlug', ':groupId')).map(
              (path) => (
                <Route key={path} path={path} element={element} />
              )
            )}
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

function renderPage(initialPath?: string) {
  return render(pageTree(initialPath))
}

/** A ride's page opened on « Tous » for a reader whose own group the bare URL would show. */
const ALL = `${paths.ride('np', 'sortie')}?vue=tous`
const groupUrl = (id: string, suffix = '') => paths.rideGroup('np', 'sortie', id) + suffix

const groupLinks = () =>
  screen
    .queryAllByRole('link')
    .filter((a) => /\/(groupes|groups)\//.test(a.getAttribute('href') ?? ''))

const BOUCLE = { slug: 'boucle', tracks: [], waypoints: [] }

beforeEach(() => {
  state.routes = new Map([['boucle', BOUCLE]])
  state.isAuthenticated = true
  state.stories = undefined
  state.rideError = null
  state.leave = vi.fn()
  state.switchTo = vi.fn()
})

describe('RideDetailPage — a ride with one group is its group page (WEB-79)', () => {
  beforeEach(() => {
    state.team = member
    state.ride = ride()
    state.weather = { ...okWeather, legs: [weatherLeg('g1')] }
    state.join = vi.fn()
  })
  afterEach(cleanup)

  it('names the group as a block, with no link to a group page', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 2, name: 'Rapide' })).toBeTruthy()
    expect(groupLinks()).toHaveLength(0)
    expect(screen.queryByRole('link', { name: /Voir le groupe/ })).toBeNull()
  })

  it("carries the group's places, figures and inline participants", async () => {
    renderPage()
    expect(plain(screen.getByTestId('group-places').textContent)).toContain('11/12 personnes')
    const stats = plain(screen.getByTestId('group-stats').textContent)
    expect(stats).toContain('28 km/h')
    expect(stats).toContain('Arrivée estimée')
    expect(screen.getByTestId('participant-list').textContent).toBe('g1')
    // One section only: the group's.
    expect(screen.getAllByRole('region', { name: 'Personnes inscrites' })).toHaveLength(1)
    expect(await screen.findByTestId('route-map')).toBeTruthy()
  })

  it('draws no track colour bar: its single-route map has no coloured trace', () => {
    renderPage()
    expect(screen.queryByTestId('group-track-color')).toBeNull()
  })

  it('joins the group', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect(state.join).toHaveBeenCalledWith('g1')
  })

  // R6 and R7 (docs/LEDGER_*.md WEB-167): the group card's controls, on the solo panel too.
  it('gives a rider the red « Quitter le groupe » at the foot, « GPS » in the header (WEB-203)', () => {
    state.ride = ride({
      registered: true,
      registeredGroupId: 'g1',
      groups: [group({ registered: true })],
    })
    renderPage()
    const panel = screen.getByTestId('solo-group')
    expect(within(panel).queryByTestId('gps-button')).toBeNull()
    expect(screen.getByTestId('gps-button').getAttribute('data-route')).toBe('boucle')
    expect(within(panel).getByRole('button', { name: 'Quitter le groupe' })).toBeTruthy()
    expect(within(panel).queryByRole('button', { name: 'Quitter' })).toBeNull()
  })

  it('says « Complet » with a disabled button', () => {
    state.ride = ride({ groups: [group({ full: true, countParticipants: 12 })] })
    renderPage()
    const panel = screen.getByTestId('solo-group')
    expect(within(panel).getByRole('button', { name: 'Complet' })).toBeDisabled()
  })

  // docs/LEDGER_*.md WEB-286: the page is also its group's, so the group page's « GPS » rule
  it.each<[string, Partial<RideDto>]>([
    ['a reader who does not ride', {}],
    [
      'a finished ride',
      { dateTime: '2020-01-04T08:00:00Z', endDateTime: '2020-01-04T12:00:00Z', finished: true },
    ],
    ['a cancelled ride', { status: Status.CANCELLED }],
  ])('offers « GPS » for its one route: %s', (_, overrides) => {
    state.ride = ride(overrides)
    renderPage()
    const buttons = screen.getAllByTestId('gps-button')
    expect(buttons).toHaveLength(1)
    expect(buttons[0].getAttribute('data-route')).toBe('boucle')
    expect(buttons[0].getAttribute('data-subtitle')).toBeNull()
  })

  it('offers no « GPS » without a route', () => {
    state.ride = ride({ groups: [group({ routeSlug: undefined })] })
    renderPage()
    expect(screen.queryByTestId('gps-button')).toBeNull()
  })

  it('shows no leader without one — never the ride creator', () => {
    renderPage()
    expect(screen.queryByTestId('group-leader')).toBeNull()
    expect(screen.queryByText('Capitaine')).toBeNull()
    expect(screen.queryByText('Créatrice de la sortie')).toBeNull()
  })

  it('shows the designated leader', () => {
    state.ride = ride({
      groups: [
        group({ leader: { id: 'u1', displayName: 'Léa Meneuse' } as RideGroupDto['leader'] }),
      ],
    })
    renderPage()
    expect(plain(screen.getByTestId('group-leader').textContent)).toContain('Léa Meneuse')
  })

  it("unrolls the group's route weather under #meteo, no « Météo au départ », before the comments", () => {
    const { container } = renderPage()
    const weather = container.querySelectorAll('#meteo')
    expect(weather).toHaveLength(1)
    expect(weather[0].textContent).toContain('Météo du parcours')
    expect(weather[0].textContent).not.toContain('Météo au départ')
    // Full width, out of the side column, beside which the map stands
    expect(weather[0].closest('.detail-side')).toBeNull()
  })

  it("offers the Météo mode on its map, its fullscreen map the ride's own in that mode (WEB-118)", async () => {
    renderPage()
    await screen.findByTestId('route-map')
    // The grade by default, the ride's map opened without a mode
    expect(state.map.fullscreenPath).toBe(paths.rideMap('np', 'sortie'))
    expect(state.map.lineColorAt).toBeUndefined()
    fireEvent.click(screen.getByLabelText('Météo'))
    expect(state.map.fullscreenPath).toBe(`${paths.rideMap('np', 'sortie')}?color=wind`)
    expect(state.map.lineColorAt).toBeTypeOf('function')
    expect(state.map.kmMarkers).toBe(false)
    expect(state.map.overlays).toBeTruthy()
    expect(screen.getByTestId('trace-legend')).toBeTruthy()
  })

  it('offers no Météo mode without a forecast, nor on a cancelled ride', async () => {
    state.weather = {
      ...okWeather,
      legs: [weatherLeg('g1', { status: WeatherStatus.NOT_YET_AVAILABLE })],
    }
    renderPage()
    await screen.findByTestId('route-map')
    expect(screen.queryByLabelText('Météo')).toBeNull()
    cleanup()
    state.weather = { ...okWeather, legs: [weatherLeg('g1')] }
    for (const over of [{ status: Status.CANCELLED }]) {
      state.ride = ride(over)
      renderPage()
      await screen.findByTestId('route-map')
      expect(screen.queryByLabelText('Météo')).toBeNull()
      expect(state.map.fullscreenPath).toBe(paths.rideMap('np', 'sortie'))
      cleanup()
    }
  })

  it('keeps one linked card per group on a ride with two', async () => {
    state.ride = ride({ groups: [group(), group({ id: 'g2', name: 'Cool' })] })
    state.weather = okWeather
    renderPage()
    // The cards: the weather table below also leads to each group (WEB-310)
    const cards = within(screen.getByTestId('ride-groups'))
    expect(cards.getByRole('link', { name: 'Rapide' })).toBeTruthy()
    expect(cards.getByRole('link', { name: 'Cool' })).toBeTruthy()
    expect(screen.queryByTestId('group-stats')).toBeNull()
    // Everyone on the ride, under the groups, in their column — the solo ride's section.
    const section = screen.getByRole('region', { name: 'Personnes inscrites' })
    expect(plain(section.textContent)).toContain('11 personnes')
    expect(screen.getByTestId('ride-groups').contains(section)).toBe(true)
    expect(await screen.findByTestId('routes-map')).toBeTruthy()
  })
})

describe('RideDetailPage — one trace per route, shared by the groups that ride it', () => {
  beforeEach(() => {
    state.team = member
    state.weather = okWeather
    // Rapide and Cool ride the same route, Col its own.
    state.ride = ride({
      groups: [
        group(),
        group({ id: 'g2', name: 'Cool' }),
        group({ id: 'g3', name: 'Col', routeSlug: 'col' }),
      ],
    })
  })
  afterEach(cleanup)

  const card = (name: string) =>
    within(screen.getByTestId('ride-groups'))
      .getByRole('link', { name })
      .closest<HTMLElement>('.mantine-Paper-root')!
  const bar = (name: string) =>
    within(card(name))
      .getByTestId('group-track-color')
      .querySelector<HTMLElement>('[data-trace-swatch]')!.style.background
  const isLit = (name: string) =>
    card(name).style.backgroundColor === 'var(--mantine-primary-color-light)'

  it('gives the groups on the same route the same colour', () => {
    renderPage()
    expect(bar('Rapide')).toBe(bar('Cool'))
    expect(bar('Col')).not.toBe(bar('Rapide'))
  })

  it("lights every card on the hovered group's route", () => {
    renderPage()
    fireEvent.mouseEnter(card('Rapide'))
    expect(isLit('Rapide')).toBe(true)
    expect(isLit('Cool')).toBe(true)
    expect(isLit('Col')).toBe(false)
    fireEvent.mouseLeave(card('Rapide'))
    expect(isLit('Cool')).toBe(false)
  })
})

describe('RideDetailPage — km markers on a multi-group map (WEB-145)', () => {
  const kmMarkers = async () =>
    (await screen.findByTestId('routes-map')).getAttribute('data-km-markers')

  it('shows them when every group rides the same route', async () => {
    state.ride = ride({ groups: [group(), group({ id: 'g2', name: 'Cool' })] })
    renderPage()
    expect(await kmMarkers()).toBe('true')
  })

  it('not when the groups ride different routes', async () => {
    state.ride = ride({
      groups: [group(), group({ id: 'g2', name: 'Cool', routeSlug: 'col' })],
    })
    renderPage()
    expect(await kmMarkers()).toBe('false')
  })
})

describe('RideDetailPage — layout A: instructions beside a sticky map (WEB-134)', () => {
  beforeEach(() => {
    state.team = member
    state.weather = okWeather
    state.ride = ride({ groups: [group(), group({ id: 'g2', name: 'Cool' })] })
  })
  afterEach(cleanup)

  const asset = { id: 'a1', url: 'https://x/a.pdf', fileName: 'a.pdf' }
  const media = (markdown: string, images: unknown[] = [], attachments: unknown[] = []) =>
    ({ markdown, assets: { images, attachments } }) as unknown as RideDto['media']

  it('leaves the instructions out when the organiser wrote and attached nothing', () => {
    // An image no text references draws nothing either: MediaDisplay only shows referenced ones.
    for (const empty of [media(''), media('  \n '), media('', [asset])]) {
      state.ride = ride({ media: empty })
      renderPage()
      expect(screen.queryByTestId('ride-instructions')).toBeNull()
      expect(screen.queryByTestId('media-display')).toBeNull()
      cleanup()
    }
  })

  it('shows the instructions, untitled but named, as a section, for a text or an attachment', () => {
    for (const full of [media('Rendez-vous au parking'), media('', [], [asset])]) {
      state.ride = ride({ media: full })
      renderPage()
      const section = screen.getByTestId('ride-instructions')
      expect(within(section).queryByRole('heading', { name: 'Consignes' })).toBeNull()
      expect(screen.getByRole('region', { name: 'Consignes' })).toBe(section)
      expect(within(section).getByTestId('media-display')).toBeTruthy()
      cleanup()
    }
  })

  it('puts the map in its own sticky column, after the groups in the page order', async () => {
    const { container } = renderPage()
    await screen.findByTestId('routes-map')
    const layout = container.querySelector('.detail-layout')!
    expect(layout.classList.contains('detail-layout--no-map')).toBe(false)
    const map = layout.querySelector(':scope > .detail-map')!
    const side = layout.querySelector(':scope > .detail-side')!
    // Focus and reading order follow the md+ layout (column left, map right); CSS puts the map
    // first below md.
    expect(side.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(side as HTMLElement).getByTestId('ride-groups')).toBeTruthy()
    expect(side.querySelector('#meteo')).toBeTruthy()
  })

  it('gives the column the full width when there is no map', () => {
    state.ride = ride({
      groups: [
        group({ routeSlug: undefined }),
        group({ id: 'g2', name: 'Cool', routeSlug: undefined }),
      ],
    })
    const { container } = renderPage()
    expect(container.querySelector('.detail-layout--no-map')).toBeTruthy()
    expect(container.querySelector('.detail-map')).toBeNull()
    expect(screen.getByTestId('ride-groups')).toBeTruthy()
  })
})

// docs/BRANDING.md §7.8, docs/LEDGER_*.md WEB-137.
describe('RideDetailPage — the departure block', () => {
  const two = () => [
    group(),
    group({ id: 'g2', name: 'Cool', startAt: '2026-10-08T07:10:00Z', registered: true }),
  ]
  const block = () => screen.getByRole('region', { name: 'Date et heure de départ' })

  beforeEach(() => {
    state.team = member
    state.weather = okWeather
  })
  afterEach(cleanup)

  it('comes before the instructions, with the ride’s time and its return', () => {
    state.ride = ride({
      groups: two(),
      endDateTime: '2026-10-08T11:00:00Z',
      media: {
        markdown: 'Rendez-vous au parking',
        assets: { images: [], attachments: [] },
      } as unknown as RideDto['media'],
    })
    renderPage()
    const section = block()
    expect(within(section).getByText('Départ 06:40')).toBeTruthy()
    expect(section.textContent).not.toContain('retour vers')
    const instructions = screen.getByTestId('ride-instructions')
    expect(
      section.compareDocumentPosition(instructions) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('leaves at the reader’s group’s time when that group has its own (WEB-165)', () => {
    state.ride = ride({ groups: two(), registered: true, registeredGroupId: 'g2' })
    renderPage()
    expect(within(block()).getByText('Départ 07:10')).toBeTruthy()
    expect(within(block()).getByTestId('departure-group').textContent).toBe(
      'Cool · premier départ 06:40'
    )
  })

  it('names no group for a group leaving with the ride, nor for a reader not registered', () => {
    state.ride = ride({ groups: two(), registered: true, registeredGroupId: 'g1' })
    renderPage()
    expect(screen.queryByTestId('departure-group')).toBeNull()
    cleanup()
    state.ride = ride({ groups: two() })
    renderPage()
    expect(screen.queryByTestId('departure-group')).toBeNull()
  })

  it('announces the first group’s departure when it leaves before the ride’s time (WEB-404)', () => {
    const early = () => [
      group(),
      group({ id: 'g2', name: 'Cool', startAt: '2026-10-08T05:40:00Z' }),
    ]
    state.ride = ride({ groups: early() })
    renderPage()
    expect(within(block()).getByText('Départ 05:40')).toBeTruthy()
    expect(screen.queryByTestId('departure-group')).toBeNull()
    cleanup()
    state.ride = ride({ groups: early(), registered: true, registeredGroupId: 'g1' })
    renderPage()
    expect(within(block()).getByText('Départ 06:40')).toBeTruthy()
    expect(within(block()).getByTestId('departure-group').textContent).toContain(
      'premier départ 05:40'
    )
  })

  it('carries the start place, written once on the page', () => {
    state.ride = ride({
      groups: two(),
      startPlace: { id: 'p1', name: 'Parking de la gare', startPlace: true, endPlace: false },
    } as Partial<RideDto>)
    renderPage()
    expect(within(block()).getByText('Parking de la gare')).toBeTruthy()
    expect(screen.getAllByText('Parking de la gare')).toHaveLength(1)
  })

  it('passes the backend canEdit to the notes info of the start and end places', () => {
    const places = {
      startPlace: { id: 'p1', name: 'Parking de la gare', startPlace: true, endPlace: false },
      endPlace: { id: 'p2', name: 'Café', startPlace: false, endPlace: true },
    }
    state.ride = ride({
      groups: two(),
      ...places,
      permissions: { ...MEMBER_RIGHTS, canEdit: true },
    } as Partial<RideDto>)
    renderPage()
    expect(screen.getAllByTestId('notes-true')).toHaveLength(2)
    cleanup()
    state.ride = ride({ groups: two(), ...places } as Partial<RideDto>)
    renderPage()
    expect(screen.getAllByTestId('notes-false')).toHaveLength(2)
  })
})

/**
 * A private team's public ride, opened by link by someone outside the team (docs/LEDGER_*.md
 * WEB-166): the ride's embedded summary says `accessible: false`. The page renders the ride from
 * it, never offers what the backend refuses, and never leads into the closed team.
 */
describe('RideDetailPage — a private team’s public ride, read by link (WEB-166)', () => {
  const outsider = {
    canEdit: false,
    canDelete: false,
    canRegister: false,
    canComment: false,
    canSeeParticipants: false,
    indexable: false,
  }
  beforeEach(() => {
    // No team at all: its query is never enabled for a closed team.
    state.team = undefined
    state.ride = ride({
      team: { id: 't1', slug: 'np', name: 'N Peloton', visibility: 'TEAM', accessible: false },
      permissions: outsider,
    } as Partial<RideDto>)
    state.weather = { ...okWeather, legs: [weatherLeg('g1')] }
  })
  afterEach(cleanup)

  it('renders the ride instead of « not found » without the team', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Sortie du samedi' })).toBeTruthy()
    expect(screen.queryByText('Sortie introuvable')).toBeNull()
  })

  it('offers no registration, no comments and no participants — the backend refuses them', () => {
    renderPage()
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
    expect(screen.queryByTestId('comment-section')).toBeNull()
    expect(screen.queryByTestId('participant-list')).toBeNull()
  })

  it('says why, without a link to the team it cannot open', () => {
    renderPage()
    expect(screen.getByText('Rejoignez cette équipe pour participer aux sorties.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: "Voir l'équipe" })).toBeNull()
    const teamLinks = screen
      .queryAllByRole('link')
      .filter((a) => (a.getAttribute('href') ?? '').replace(/\/$/, '') === paths.team('np'))
    expect(teamLinks).toHaveLength(0)
  })

  it('shows a member the same ride with what the backend lets them do', () => {
    state.ride = ride({
      team: { id: 't1', slug: 'np', name: 'N Peloton', visibility: 'TEAM', accessible: true },
    } as Partial<RideDto>)
    state.team = member
    renderPage()
    expect(screen.getByRole('button', { name: 'Rejoindre' })).toBeTruthy()
    expect(screen.getByTestId('comment-section')).toBeTruthy()
    expect(screen.queryByTestId('ride-discussion')).toBeNull()
  })

  it('shows a member the discussion in place of the comments once the team has messaging (MSG-2)', () => {
    state.ride = ride({
      team: { id: 't1', slug: 'np', name: 'N Peloton', visibility: 'TEAM', accessible: true },
    } as Partial<RideDto>)
    state.team = { ...member, messagingEnabled: true }
    renderPage()
    expect(screen.getByTestId('ride-discussion')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Discussion' })).toBeTruthy()
    expect(screen.queryByTestId('comment-section')).toBeNull()
  })

  it('shows neither to who reads the ride from outside the team (MSG-2)', () => {
    state.team = { ...member, messagingEnabled: true }
    renderPage()
    expect(screen.queryByTestId('ride-discussion')).toBeNull()
    expect(screen.queryByTestId('comment-section')).toBeNull()
  })
})

// KIT §8 and §9, ledger WEB-165 (docs/LEDGER_*.md WEB-167): one call, no confirmation.
// On « Tous » (`?vue=tous`): a registered reader's bare URL opens their own group (WEB-310).
describe('RideDetailPage — « Changer pour » on the other groups', () => {
  const two = (overrides: Partial<RideGroupDto> = {}) => [
    group(),
    group({ id: 'g2', name: 'Cool', registered: true, ...overrides }),
  ]

  beforeEach(() => {
    state.team = member
    state.weather = okWeather
    state.switchTo = vi.fn()
  })
  afterEach(cleanup)

  it('moves the reader in one call, without a dialog', () => {
    state.ride = ride({ groups: two(), registered: true, registeredGroupId: 'g2' })
    renderPage(ALL)
    fireEvent.click(screen.getByRole('button', { name: 'Changer pour Rapide' }))
    expect(state.switchTo).toHaveBeenCalledWith('g1')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
  })

  // KIT §9 (2026-11-12): no control at all on a cancelled ride's group card, « GPS » included.
  it('offers neither « Changer pour », « Quitter » nor « GPS » on a cancelled ride', () => {
    state.ride = ride({ groups: two(), registered: true, registeredGroupId: 'g2' })
    renderPage(ALL)
    expect(screen.getByTestId('gps-button')).toBeTruthy()
    cleanup()
    state.ride = ride({
      groups: two(),
      registered: true,
      registeredGroupId: 'g2',
      status: Status.CANCELLED,
    })
    renderPage(ALL)
    expect(screen.queryByRole('button', { name: /Changer pour/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Quitter le groupe' })).toBeNull()
    expect(screen.queryByTestId('gps-button')).toBeNull()
  })

  // docs/LEDGER_*.md WEB-203: one « GPS » in the header, the reader's group's route, named
  it("puts « GPS » once, in the header, for the reader's own group's route", () => {
    state.ride = ride({
      groups: two({ routeSlug: 'cool-route' }),
      registered: true,
      registeredGroupId: 'g2',
    })
    renderPage(ALL)
    const buttons = screen.getAllByTestId('gps-button')
    expect(buttons).toHaveLength(1)
    expect(buttons[0].getAttribute('data-route')).toBe('cool-route')
    expect(buttons[0].getAttribute('data-subtitle')).toMatch(/^Cool · 82/)
  })

  it('offers no switch to a full group', () => {
    state.ride = ride({
      groups: [group({ full: true }), group({ id: 'g2', name: 'Cool', registered: true })],
      registered: true,
      registeredGroupId: 'g2',
    })
    renderPage(ALL)
    expect(screen.queryByRole('button', { name: /Changer pour/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Quitter le groupe' })).toBeTruthy()
  })
})

describe('RideDetailPage — « Écrire aux personnes inscrites » (NOTIF-33)', () => {
  const organizer = { ...MEMBER_RIGHTS, canEdit: true, canDelete: true }
  const NAME = 'Écrire aux personnes inscrites'
  const toCome = (overrides: Partial<RideGroupDto> = {}) =>
    group({ startAt: '2099-10-08T06:40:00Z', ...overrides })

  beforeEach(() => {
    state.team = member
    state.weather = undefined
  })
  afterEach(cleanup)

  const openMenu = async (overrides: Partial<RideDto>) => {
    state.ride = ride({ permissions: organizer, groups: [toCome()], ...overrides })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
    await screen.findAllByRole('menuitem', { hidden: true })
  }
  // `hidden`: the dropdown's transition may still be running, and an absence must be a real one.
  const item = () => screen.queryByRole('menuitem', { name: NAME, hidden: true })

  it('offers it to an organizer of a published ride with people registered', async () => {
    await openMenu({})
    expect(item()).toBeTruthy()
  })

  it.each([
    ['a draft', { status: Status.DRAFT }],
    ['a cancelled ride', { status: Status.CANCELLED }],
    ['a deleted ride', { deleted: true }],
    ['a ride whose groups have left', { groups: [group({ startAt: '2020-01-01T08:00:00Z' })] }],
    ['a ride nobody is registered in', { groups: [toCome({ countParticipants: 0 })] }],
  ])('does not offer it on %s', async (_, overrides) => {
    await openMenu(overrides)
    expect(item()).toBeNull()
  })

  it('offers nothing to a reader who may not edit the ride', () => {
    state.ride = ride({ groups: [toCome()] })
    renderPage()
    expect(screen.queryByRole('button', { name: 'Options de gestion' })).toBeNull()
  })
})

describe('RideDetailPage — « Enregistrer comme modèle » (WEB-252)', () => {
  const organizer = { ...MEMBER_RIGHTS, canEdit: true, canDelete: true }
  const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))

  beforeEach(() => {
    state.team = { ...member, role: 'ORGANIZER' }
    state.weather = okWeather
  })
  afterEach(cleanup)

  it('is in the organisers’ menu of a published ride and opens the modal on that ride', async () => {
    state.ride = ride({ permissions: organizer })
    renderPage()
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Enregistrer comme modèle' }))
    expect(screen.getByTestId('save-as-template').textContent).toBe('sortie')
  })

  it('is not offered on a draft', async () => {
    state.ride = ride({ permissions: organizer, status: Status.DRAFT })
    renderPage()
    openMenu()
    expect(await screen.findByRole('menuitem', { name: 'Supprimer' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Enregistrer comme modèle' })).toBeNull()
  })

  it('is not offered on a deleted ride', async () => {
    state.ride = ride({ permissions: organizer, deleted: true })
    renderPage()
    openMenu()
    await screen.findAllByRole('menuitem')
    expect(screen.queryByRole('menuitem', { name: 'Enregistrer comme modèle' })).toBeNull()
  })

  it('is not offered to a member who cannot edit', () => {
    state.ride = ride()
    renderPage()
    expect(screen.queryByRole('button', { name: 'Options de gestion' })).toBeNull()
  })
})

describe('RideDetailPage — « Refaire cette sortie » (WEB-376)', () => {
  const organizer = { ...MEMBER_RIGHTS, canEdit: true, canDelete: true }
  const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))

  beforeEach(() => {
    state.weather = okWeather
  })
  afterEach(cleanup)

  it('links to the creation page on this ride when the team lets the reader create rides', async () => {
    state.team = { ...member, role: 'ORGANIZER', permissions: { canCreateRide: true } }
    state.ride = ride({ permissions: organizer })
    renderPage()
    openMenu()
    const item = await screen.findByRole('menuitem', { name: 'Refaire cette sortie' })
    expect(item.getAttribute('href')).toBe(
      `${paths.rideNew(member.slug)}?from=${(state.ride as RideDto).slug}`
    )
  })

  it('is not offered when the reader cannot create a ride', async () => {
    state.team = { ...member, role: 'ORGANIZER', permissions: { canCreateRide: false } }
    state.ride = ride({ permissions: organizer })
    renderPage()
    openMenu()
    await screen.findByRole('menuitem', { name: 'Enregistrer comme modèle' })
    expect(screen.queryByRole('menuitem', { name: 'Refaire cette sortie' })).toBeNull()
  })
})

// ---- WEB-310: the ride's page opened on a group of its own ride ----------------------------------

/** The other group: the page is a ride's with several groups. */
const cool = () => group({ id: 'g2', name: 'Cool', countParticipants: 4 })
const two = (overrides: Partial<RideDto> = {}) => ride({ groups: [group(), cool()], ...overrides })
/** The ride, read again after the reader registered in `groupId` (the optimistic update, then the refetch). */
const registeredIn = (groupId: string) =>
  two({
    registered: true,
    registeredGroupId: groupId,
    groups: [group({ registered: groupId === 'g1' }), { ...cool(), registered: groupId === 'g2' }],
  })

const bar = () => screen.queryByTestId('group-bar')
const barLinks = () => within(screen.getByTestId('group-bar')).getAllByRole('link')
const current = () => barLinks().filter((a) => a.getAttribute('aria-current') === 'true')
const onAll = () =>
  screen.queryByTestId('group-panel') === null && screen.queryByTestId('solo-group') === null

describe('RideDetailPage — the group bar and the view it chooses (WEB-310)', () => {
  beforeEach(() => {
    state.team = member
    state.weather = okWeather
    state.join = vi.fn()
    state.leave = vi.fn()
  })
  afterEach(cleanup)

  it('has a bar for a ride with several groups, none for zero or one', () => {
    state.ride = two()
    renderPage()
    expect(bar()).toBeTruthy()
    cleanup()
    state.ride = ride({ groups: [group()] })
    renderPage()
    expect(bar()).toBeNull()
    cleanup()
    state.ride = ride({ groups: [] })
    renderPage()
    expect(bar()).toBeNull()
  })

  it('shows « Tous » — the cards — for a reader registered nowhere, and marks it current', () => {
    state.ride = two()
    renderPage()
    expect(onAll()).toBe(true)
    expect(screen.getAllByRole('link', { name: 'Rapide' }).length).toBeGreaterThan(0)
    expect(current().map((a) => a.textContent)).toEqual([expect.stringContaining('Tous')])
  })

  it("opens the reader's group at the ride's bare URL, the address unchanged", () => {
    state.ride = registeredIn('g2')
    renderPage()
    expect(screen.getByTestId('group-panel')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Cool' })).toBeTruthy()
    expect(router.location).toBe(paths.ride('np', 'sortie'))
    expect(current()[0].textContent).toContain('Cool')
  })

  it('opens « Tous » at ?vue=tous, whatever the registration', () => {
    state.ride = registeredIn('g2')
    renderPage(ALL)
    expect(onAll()).toBe(true)
    expect(current()[0].textContent).toContain('Tous')
    expect(router.location).toBe(ALL)
  })

  it("lets the URL's group win over the reader's", () => {
    state.ride = registeredIn('g2')
    renderPage(groupUrl('g1'))
    expect(screen.getByRole('heading', { level: 2, name: 'Rapide' })).toBeTruthy()
    expect(current()[0].textContent).toContain('Rapide')
  })

  it('says a group the ride no longer has is gone, and shows « Tous », address left as it is', () => {
    state.ride = registeredIn('g2')
    renderPage(groupUrl('gone'))
    expect(screen.getByTestId('group-not-found').textContent).toContain("Ce groupe n'existe plus")
    expect(onAll()).toBe(true)
    expect(router.location).toBe(groupUrl('gone'))
  })

  it('links « Tous » to ?vue=tous only for a reader who has a group, the bare URL otherwise', () => {
    state.ride = two()
    renderPage()
    expect(barLinks()[0].getAttribute('href')).toBe(paths.ride('np', 'sortie'))
    cleanup()
    state.ride = registeredIn('g1')
    renderPage()
    expect(barLinks()[0].getAttribute('href')).toBe(ALL)
  })

  it('keeps the map colour of the URL in the group links, drops ?q, ?p and ?vue', () => {
    state.ride = two()
    renderPage(groupUrl('g1', '?color=wind&q=x&p=2'))
    const hrefs = barLinks().map((a) => a.getAttribute('href'))
    expect(hrefs[1]).toBe(`${groupUrl('g1')}?color=wind`)
    expect(hrefs[2]).toBe(`${groupUrl('g2')}?color=wind`)
    expect(hrefs.join()).not.toMatch(/[?&](q|p|vue)=/)
  })

  it('pushes the first group chosen, replaces the next: back returns to the ride', async () => {
    state.ride = two()
    renderPage()
    fireEvent.click(barLinks()[1])
    await screen.findByRole('heading', { level: 2, name: 'Rapide' })
    expect(router.location).toBe(groupUrl('g1'))
    fireEvent.click(barLinks()[2])
    await screen.findByRole('heading', { level: 2, name: 'Cool' })
    expect(router.location).toBe(groupUrl('g2'))
    act(() => router.navigate(-1))
    await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie')))
    expect(onAll()).toBe(true)
  })

  describe('the return to the bar', () => {
    const scrollIntoView = vi.fn()
    beforeEach(() => {
      scrollIntoView.mockClear()
      Element.prototype.scrollIntoView = scrollIntoView
      // The bar's anchor is above the screen
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
        top: -200,
      } as DOMRect)
    })
    afterEach(() => vi.restoreAllMocks())

    it('goes back to the bar when a group is entered from « Tous »', async () => {
      state.ride = two()
      renderPage()
      fireEvent.click(barLinks()[1])
      await screen.findByRole('heading', { level: 2, name: 'Rapide' })
      expect(scrollIntoView).toHaveBeenCalled()
    })

    it("stays where it is from the reader's own group at the bare URL, though the click is a push", async () => {
      state.ride = registeredIn('g1')
      renderPage()
      fireEvent.click(barLinks()[2])
      await screen.findByRole('heading', { level: 2, name: 'Cool' })
      expect(scrollIntoView).not.toHaveBeenCalled()
    })
  })

  describe('the bar further down', () => {
    const scrollIntoView = vi.fn()
    beforeEach(() => {
      scrollIntoView.mockClear()
      Element.prototype.scrollIntoView = scrollIntoView
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
        top: 500,
      } as DOMRect)
    })
    afterEach(() => vi.restoreAllMocks())

    it('scrolls down to it at every choice, « Tous » included, not on Retour', async () => {
      state.ride = two()
      renderPage()
      fireEvent.click(barLinks()[1])
      await screen.findByRole('heading', { level: 2, name: 'Rapide' })
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
      fireEvent.click(barLinks()[2])
      await screen.findByRole('heading', { level: 2, name: 'Cool' })
      expect(scrollIntoView).toHaveBeenCalledTimes(2)
      fireEvent.click(barLinks()[0])
      await waitFor(() => expect(onAll()).toBe(true))
      expect(scrollIntoView).toHaveBeenCalledTimes(3)
      act(() => router.navigate(-1))
      await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie')))
      expect(scrollIntoView).toHaveBeenCalledTimes(3)
    })

    it("leaves the screen at the top on arrival at a group's address", async () => {
      state.ride = two()
      renderPage(groupUrl('g1'))
      await screen.findByRole('heading', { level: 2, name: 'Rapide' })
      expect(scrollIntoView).not.toHaveBeenCalled()
    })
  })

  it('« Tous » replaces, from a group', async () => {
    state.ride = two()
    renderPage()
    fireEvent.click(barLinks()[1])
    await screen.findByRole('heading', { level: 2, name: 'Rapide' })
    fireEvent.click(barLinks()[0])
    await waitFor(() => expect(onAll()).toBe(true))
    act(() => router.navigate(-1))
    await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie')))
  })

  it('keeps the same map element from « Tous » to a group and back', async () => {
    state.ride = two()
    const { container } = renderPage()
    const map = container.querySelector('.detail-map')
    expect(map).not.toBeNull()
    fireEvent.click(barLinks()[1])
    await screen.findByRole('heading', { level: 2, name: 'Rapide' })
    expect(container.querySelector('.detail-map')).toBe(map)
    fireEvent.click(barLinks()[0])
    await waitFor(() => expect(onAll()).toBe(true))
    expect(container.querySelector('.detail-map')).toBe(map)
  })

  it('stays on « Tous » when the reader joins from it at the bare URL', () => {
    state.ride = two()
    const { rerender } = renderPage()
    fireEvent.click(screen.getAllByRole('button', { name: 'Rejoindre' })[0])
    expect(state.join).toHaveBeenCalledWith('g1')
    // The registration is known at once (optimistic update)
    state.ride = registeredIn('g1')
    rerender(pageTree())
    expect(onAll()).toBe(true)
    expect(router.location).toBe(paths.ride('np', 'sortie'))
  })

  it('stays on the group when the reader leaves it, and « Tous » then works (same address as the bare one)', async () => {
    state.ride = registeredIn('g1')
    const { rerender } = renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Quitter le groupe' }))
    expect(state.leave).toHaveBeenCalledWith('g1')
    state.ride = two()
    rerender(pageTree())
    expect(screen.getByTestId('group-panel')).toBeTruthy()
    expect(barLinks()[0].getAttribute('href')).toBe(ALL)
    fireEvent.click(barLinks()[0])
    await waitFor(() => expect(onAll()).toBe(true))
  })

  it('moves to the reader’s group when the registration is only known after the first render', () => {
    state.ride = two()
    const { rerender } = renderPage()
    expect(onAll()).toBe(true)
    state.ride = registeredIn('g2')
    rerender(pageTree())
    expect(screen.getByRole('heading', { level: 2, name: 'Cool' })).toBeTruthy()
    expect(router.location).toBe(paths.ride('np', 'sortie'))
  })

  // The registration on the page of a group (2026-12-18): the view, the address and the map stay,
  // only the panel and the bar learn the new state.
  it("joins from a group's address: same address, same view, same map, the group marked « J'y vais »", () => {
    state.ride = two()
    const { container, rerender } = renderPage(groupUrl('g2'))
    const map = container.querySelector('.detail-map')
    fireEvent.click(
      within(screen.getByTestId('group-panel')).getByRole('button', { name: 'Rejoindre' })
    )
    expect(state.join).toHaveBeenCalledWith('g2')
    state.ride = registeredIn('g2')
    rerender(pageTree())
    expect(router.location).toBe(groupUrl('g2'))
    expect(screen.getByRole('heading', { level: 2, name: 'Cool' })).toBeTruthy()
    expect(container.querySelector('.detail-map')).toBe(map)
    // The reader's group moves right after « Tous », still the current one, with its badge
    const links = barLinks()
    expect(links[1].textContent).toContain('Cool')
    expect(links[1].getAttribute('aria-current')).toBe('true')
    expect(links[1].textContent).toContain("J'y vais")
    expect(
      within(screen.getByTestId('group-panel')).queryByRole('button', { name: 'Rejoindre' })
    ).toBeNull()
  })

  it('« Changer pour » on a chosen group moves the reader there, the address and the view kept', () => {
    state.ride = registeredIn('g2')
    const { rerender } = renderPage(groupUrl('g1'))
    // The panel's button; the phone's sticky bar (`group-join-bar`) carries the same one
    fireEvent.click(
      within(screen.getByTestId('group-panel')).getByRole('button', {
        name: 'Changer pour Rapide',
      })
    )
    expect(state.switchTo).toHaveBeenCalledWith('g1')
    state.ride = registeredIn('g1')
    rerender(pageTree())
    expect(router.location).toBe(groupUrl('g1'))
    expect(screen.getByRole('heading', { level: 2, name: 'Rapide' })).toBeTruthy()
    expect(current()[0].textContent).toContain('Rapide')
    expect(screen.queryByRole('button', { name: /Changer pour/ })).toBeNull()
  })

  it('stays on the group chosen from « Tous » when the reader joins it', async () => {
    state.ride = two()
    const { rerender } = renderPage()
    fireEvent.click(barLinks()[1])
    await screen.findByRole('heading', { level: 2, name: 'Rapide' })
    fireEvent.click(
      within(screen.getByTestId('group-panel')).getByRole('button', { name: 'Rejoindre' })
    )
    expect(state.join).toHaveBeenCalledWith('g1')
    state.ride = registeredIn('g1')
    rerender(pageTree())
    expect(router.location).toBe(groupUrl('g1'))
    expect(screen.getByRole('heading', { level: 2, name: 'Rapide' })).toBeTruthy()
  })

  it('goes back to the ride then forward to the last group, on the same map', async () => {
    state.ride = two()
    const { container } = renderPage()
    const map = container.querySelector('.detail-map')
    fireEvent.click(barLinks()[1])
    await screen.findByRole('heading', { level: 2, name: 'Rapide' })
    fireEvent.click(barLinks()[2])
    await screen.findByRole('heading', { level: 2, name: 'Cool' })
    act(() => router.navigate(-1))
    await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie')))
    expect(onAll()).toBe(true)
    act(() => router.navigate(1))
    await waitFor(() => expect(router.location).toBe(groupUrl('g2')))
    expect(screen.getByRole('heading', { level: 2, name: 'Cool' })).toBeTruthy()
    expect(current()[0].textContent).toContain('Cool')
    expect(container.querySelector('.detail-map')).toBe(map)
  })

  it("goes back to the reader's own group at the bare URL from another group chosen", async () => {
    state.ride = registeredIn('g1')
    renderPage()
    expect(screen.getByRole('heading', { level: 2, name: 'Rapide' })).toBeTruthy()
    fireEvent.click(barLinks()[2])
    await screen.findByRole('heading', { level: 2, name: 'Cool' })
    expect(router.location).toBe(groupUrl('g2'))
    act(() => router.navigate(-1))
    await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie')))
    expect(screen.getByRole('heading', { level: 2, name: 'Rapide' })).toBeTruthy()
    expect(current()[0].textContent).toContain('Rapide')
  })

  it('puts the departure of the shown group in the header', () => {
    state.ride = two({ groups: [group({ startAt: '2026-10-08T07:10:00Z' }), cool()] })
    renderPage(groupUrl('g1'))
    expect(
      within(screen.getByRole('region', { name: 'Date et heure de départ' })).getByText(
        'Départ 07:10'
      )
    ).toBeTruthy()
  })

  it('offers « GPS » for the chosen group only, none for a group without a route', () => {
    state.ride = two({
      groups: [group(), group({ id: 'g2', name: 'Cool', routeSlug: 'cool-route' })],
    })
    renderPage(groupUrl('g2'))
    const gps = screen.getByTestId('gps-button')
    expect(gps.getAttribute('data-route')).toBe('cool-route')
    // Beside the group's name, no longer in the header
    expect(screen.getByTestId('group-panel').contains(gps)).toBe(true)
    cleanup()
    state.ride = two({
      groups: [group({ routeSlug: undefined }), cool()],
      registered: true,
      registeredGroupId: 'g2',
    })
    renderPage(groupUrl('g1'))
    expect(screen.queryByTestId('gps-button')).toBeNull()
  })
})

describe('RideDetailPage — a group chosen (WEB-77, WEB-310)', () => {
  beforeEach(() => {
    state.team = member
    state.ride = two()
    state.weather = okWeather
    state.join = vi.fn()
    state.leave = vi.fn()
    state.switchTo = vi.fn()
  })
  afterEach(cleanup)

  it('titles the group, with its places, stats and participants — in the column', () => {
    renderPage(groupUrl('g1'))
    expect(screen.getByRole('heading', { level: 2, name: 'Rapide' })).toBeTruthy()
    const text = plain(screen.getByTestId('ride-groups').textContent)
    expect(text).toContain('11/12 personnes')
    expect(text).toContain('1 place restante')
    expect(text).toContain('Départ')
    expect(text).toContain('28 km/h')
    expect(text).toContain('Dénivelé positif')
    expect(plain(screen.getByTestId('participant-list').textContent)).toBe('g1')
    // No second « Groupe » label: that is the solo ride's
    expect(screen.queryByText('Groupe', { selector: 'p' })).toBeNull()
  })

  it('shows the practice badge of a group that has one, none otherwise (WEB-232)', () => {
    state.ride = two({ groups: [group({ practice: 'GRAVEL' }), cool()] })
    renderPage(groupUrl('g1'))
    expect(screen.getByTestId('practice-badge').textContent).toBe('Gravel')
    cleanup()
    state.ride = two()
    renderPage(groupUrl('g1'))
    expect(screen.queryByTestId('practice-badge')).toBeNull()
  })

  it('leaves out a stat the group does not have', () => {
    state.ride = two({
      groups: [
        group({ averageSpeed: undefined, elevationGain: undefined, maxParticipants: undefined }),
        cool(),
      ],
    })
    renderPage(groupUrl('g1'))
    const text = plain(screen.getByTestId('group-stats').textContent)
    expect(text).not.toContain('Vitesse moyenne')
    expect(text).not.toContain('Dénivelé positif')
    expect(text).toContain('Distance')
    expect(screen.queryByTestId('group-places')).toBeNull()
  })

  it('renders no leader when the group has none — never the ride creator', () => {
    renderPage(groupUrl('g1'))
    expect(screen.queryByTestId('group-leader')).toBeNull()
    expect(screen.queryByText('Capitaine')).toBeNull()
    expect(screen.queryByText('Créatrice de la sortie')).toBeNull()
  })

  it('renders the designated leader', () => {
    state.ride = two({
      groups: [
        group({ leader: { id: 'u1', displayName: 'Léa Meneuse' } as RideGroupDto['leader'] }),
        cool(),
      ],
    })
    renderPage(groupUrl('g1'))
    const leader = plain(screen.getByTestId('group-leader').textContent)
    expect(leader).toContain('Léa Meneuse')
    expect(leader).toContain('Capitaine')
  })

  it('offers a member « Rejoindre », the one filled button', () => {
    renderPage(groupUrl('g1'))
    const panel = screen.getByTestId('group-panel')
    fireEvent.click(within(panel).getByRole('button', { name: 'Rejoindre' }))
    expect(state.join).toHaveBeenCalledWith('g1')
    expect(within(panel).queryByRole('button', { name: 'Quitter' })).toBeNull()
  })

  it('offers « GPS » for the group’s route', () => {
    renderPage(groupUrl('g1'))
    expect(screen.getByTestId('gps-button').getAttribute('data-route')).toBe('boucle')
  })

  it('offers « Quitter le groupe » to a rider of the group, after the end too, never on a cancelled ride', () => {
    const mine = {
      registered: true,
      registeredGroupId: 'g1',
      groups: [group({ registered: true }), cool()],
    }
    state.ride = ride(mine)
    renderPage(groupUrl('g1'))
    expect(screen.getAllByText("J'y vais").length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Quitter le groupe' }))
    expect(state.leave).toHaveBeenCalledWith('g1')
    cleanup()
    state.ride = ride({
      ...mine,
      dateTime: '2020-01-04T08:00:00Z',
      endDateTime: '2020-01-04T12:00:00Z',
      finished: true,
    })
    renderPage(groupUrl('g1'))
    expect(screen.getByRole('button', { name: 'Quitter le groupe' })).toBeTruthy()
    cleanup()
    state.ride = ride({ ...mine, status: Status.CANCELLED })
    renderPage(groupUrl('g1'))
    expect(screen.queryByRole('button', { name: 'Quitter le groupe' })).toBeNull()
    expect(screen.getAllByText("J'y vais").length).toBeGreaterThan(0)
  })

  it('says « Complet » with a disabled button on a full group', () => {
    state.ride = two({ groups: [group({ full: true, countParticipants: 12 }), cool()] })
    renderPage(groupUrl('g1'))
    expect(
      within(screen.getByTestId('group-panel')).getByRole('button', { name: 'Complet' })
    ).toBeDisabled()
    expect(plain(document.body.textContent)).toContain('Aucune place restante')
  })

  it('tells a rider of another group where they are, with « Changer pour » and no join', () => {
    state.ride = registeredIn('g2')
    renderPage(groupUrl('g1'))
    const panel = screen.getByTestId('group-panel')
    expect(within(panel).queryByRole('button', { name: 'Rejoindre' })).toBeNull()
    const notice = screen.getByTestId('registered-elsewhere')
    expect(plain(notice.textContent)).toContain('Votre inscription est dans le groupe Cool.')
    expect(notice.querySelector('a')?.getAttribute('href')).toBe(groupUrl('g2'))
    fireEvent.click(within(panel).getByRole('button', { name: 'Changer pour Rapide' }))
    expect(state.switchTo).toHaveBeenCalledWith('g1')
  })

  it('shows only the figures of the group’s own route, never the ride’s', () => {
    state.ride = two({
      distance: 64_000,
      elevationGain: 700,
      groups: [group({ distance: undefined, elevationGain: undefined }), cool()],
    })
    renderPage(groupUrl('g1'))
    const stats = plain(screen.getByTestId('group-stats').textContent)
    expect(stats).not.toContain('64')
    expect(stats).not.toContain('700')
  })

  it('offers no registration to a signed-out visitor, the alert below says why', () => {
    state.isAuthenticated = false
    state.ride = two({ permissions: OUTSIDER_RIGHTS })
    renderPage(groupUrl('g1'))
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
    expect(screen.queryByTestId('participant-list')).toBeNull()
  })

  it('offers no registration on a finished ride', () => {
    state.ride = two({
      dateTime: '2020-01-04T08:00:00Z',
      endDateTime: '2020-01-04T12:00:00Z',
      finished: true,
    })
    renderPage(groupUrl('g1'))
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
  })

  it("holds the group's whole weather under #meteo, and none on a cancelled ride", () => {
    const { container } = renderPage(groupUrl('g1'))
    const weather = container.querySelectorAll('#meteo')
    expect(weather).toHaveLength(1)
    expect(weather[0].textContent).toContain('Météo du parcours')
    expect(weather[0].querySelector('[aria-label="Le vent, tronçon par tronçon"]')).not.toBeNull()
    expect(weather[0].textContent).toContain('Heure par heure, à votre passage')
    expect(weather[0].closest('.detail-side')).toBeNull()
    cleanup()
    state.ride = two({ status: Status.CANCELLED })
    const { container: cancelled } = renderPage(groupUrl('g1'))
    expect(cancelled.querySelector('#meteo section')).toBeNull()
  })

  it('shows the departure weather and not the group’s on « Tous »', () => {
    const { container } = renderPage()
    expect(container.querySelector('.detail-side #meteo')).not.toBeNull()
  })

  it('switches group by going to its address, and a click on it shows it', async () => {
    renderPage(groupUrl('g1'))
    fireEvent.click(barLinks()[2])
    expect(await screen.findByRole('heading', { level: 2, name: 'Cool' })).toBeTruthy()
    expect(plain(screen.getByTestId('participant-list').textContent)).toBe('g2')
  })

  describe('the wind on the map (WEB-115)', () => {
    const weatherWith = (status: WeatherStatus): RideWeatherDto => ({
      ...okWeather,
      status,
      legs: [weatherLeg('g1', { status }), weatherLeg('g2')],
    })
    const boucle = {
      slug: 'boucle',
      waypoints: [],
      tracks: [
        {
          line: {
            type: 'LineString',
            coordinates: Array.from({ length: 6 }, (_, i) => [5, 45 + i * 0.09, 300, i * 10_000]),
          },
          climbs: [],
        },
      ],
    } as unknown as RouteDetailDto
    beforeEach(() => {
      state.routes = new Map([['boucle', boucle]])
    })

    it('offers « Météo » beside « Pente » when the group has a forecast', async () => {
      renderPage(groupUrl('g1'))
      await screen.findByTestId('routes-map')
      expect(state.map.lineColorAt).toBeUndefined()
      fireEvent.click(screen.getByLabelText('Météo'))
      expect(state.map.lineColorAt).toBeTypeOf('function')
      expect(screen.getByTestId('trace-legend')).toBeTruthy()
    })

    it('offers it on an old forecast, flagged as such', async () => {
      state.weather = weatherWith(WeatherStatus.STALE)
      renderPage(groupUrl('g1'))
      await screen.findByTestId('routes-map')
      fireEvent.click(screen.getByLabelText('Météo'))
      expect(plain(screen.getByTestId('trace-legend').textContent)).toContain('Prévision ancienne')
    })

    it('offers nothing before the forecast opens, nor on a cancelled ride', async () => {
      state.weather = weatherWith(WeatherStatus.NOT_YET_AVAILABLE)
      renderPage(groupUrl('g1'))
      await screen.findByTestId('routes-map')
      expect(screen.queryByLabelText('Météo')).toBeNull()
      cleanup()
      state.weather = okWeather
      state.ride = two({ status: Status.CANCELLED })
      renderPage(groupUrl('g1'))
      await screen.findByTestId('routes-map')
      expect(screen.queryByLabelText('Météo')).toBeNull()
    })

    it('opens its own fullscreen map, in the mode the line is in (WEB-117)', async () => {
      renderPage(groupUrl('g1'))
      await screen.findByTestId('routes-map')
      const map = paths.rideGroupMap('np', 'sortie', 'g1')
      expect(state.map.fullscreenPath).toBe(map)
      fireEvent.click(screen.getByLabelText('Météo'))
      expect(state.map.fullscreenPath).toBe(`${map}?color=wind`)
    })

    /** The « Heure par heure » table's columns, one button per point. */
    const columns = () =>
      within(screen.getByRole('group', { name: 'Prévisions à chaque passage' })).getAllByRole(
        'button'
      )

    it("lights the table's row on the map in the Météo mode, never switching to it (WEB-117)", async () => {
      renderPage(groupUrl('g1'))
      await screen.findByTestId('routes-map')
      fireEvent.click(columns()[1])
      expect(state.map.lineColorAt).toBeUndefined()
      expect(screen.queryByTestId('markers-open')).toBeNull()
      fireEvent.click(screen.getByLabelText('Météo'))
      expect((await screen.findByTestId('markers-open')).textContent).toBe('1')
      fireEvent.click(columns()[0])
      expect(screen.getByTestId('markers-open').textContent).toBe('0')
    })

    it("selects a badge's row in the table, and keeps it when its popup closes (WEB-117)", async () => {
      renderPage(groupUrl('g1'))
      await screen.findByTestId('routes-map')
      fireEvent.click(screen.getByLabelText('Météo'))
      expect((await screen.findByTestId('markers-open')).textContent).toBe('null')
      expect(columns()[0].getAttribute('aria-pressed')).toBe('true')
      fireEvent.click(screen.getByRole('button', { name: 'Pastille 1' }))
      expect(screen.getByTestId('markers-open').textContent).toBe('1')
      expect(columns()[1].getAttribute('aria-pressed')).toBe('true')
      fireEvent.click(screen.getByRole('button', { name: 'Fermer la bulle' }))
      expect(screen.getByTestId('markers-open').textContent).toBe('null')
      expect(columns()[1].getAttribute('aria-pressed')).toBe('true')
    })
  })
})

describe('RideDetailPage — one map for « Tous » and every group (WEB-310)', () => {
  const boucle = {
    slug: 'boucle',
    waypoints: [],
    tracks: [
      {
        line: {
          type: 'LineString',
          coordinates: Array.from({ length: 6 }, (_, i) => [5, 45 + i * 0.09, 300, i * 10_000]),
        },
        climbs: [],
      },
    ],
  }
  beforeEach(() => {
    state.team = member
    state.ride = two()
    state.weather = okWeather
    state.join = vi.fn()
    state.routes = new Map([['boucle', boucle]])
  })
  afterEach(cleanup)

  const chosen = () => state.mapProps.chosen as Record<string, unknown> | undefined
  const modeControl = () => screen.getByTestId('ride-map-mode')

  it('keeps the very same map from « Tous » to two groups and back', async () => {
    renderPage()
    const map = await screen.findByTestId('routes-map')
    expect(chosen()).toBeUndefined()
    fireEvent.click(barLinks()[1])
    await screen.findByRole('heading', { level: 2, name: 'Rapide' })
    expect(screen.getByTestId('routes-map')).toBe(map)
    expect(chosen()).toMatchObject({ itemId: 'route-boucle' })
    fireEvent.click(barLinks()[2])
    await screen.findByRole('heading', { level: 2, name: 'Cool' })
    expect(screen.getByTestId('routes-map')).toBe(map)
    fireEvent.click(barLinks()[0])
    await waitFor(() => expect(onAll()).toBe(true))
    expect(screen.getByTestId('routes-map')).toBe(map)
    expect(chosen()).toBeUndefined()
  })

  it('hands the chosen group its route, its fullscreen map in the mode of ?color=', async () => {
    renderPage(groupUrl('g2', '?color=wind'))
    await screen.findByTestId('routes-map')
    expect(chosen()).toMatchObject({
      itemId: 'route-boucle',
      fullscreenPath: `${paths.rideGroupMap('np', 'sortie', 'g2')}?color=wind`,
    })
  })

  it('draws every trace neutral for a group without a route', async () => {
    state.ride = two({ groups: [group({ routeSlug: undefined }), cool()] })
    renderPage(groupUrl('g1'))
    await screen.findByTestId('routes-map')
    expect(chosen()).toMatchObject({ itemId: null })
    expect(screen.queryByTestId('ride-map-mode')).toBeNull()
  })

  it('offers the layers on « Tous » to a reader registered nowhere: the first group with a route', async () => {
    state.ride = two({ groups: [group({ routeSlug: undefined }), cool()] })
    renderPage()
    await screen.findByTestId('routes-map')
    expect(plain(modeControl().textContent)).toBe('ParcoursPenteMétéoDifficulté')
    fireEvent.click(within(modeControl()).getByLabelText('Météo'))
    await waitFor(() =>
      expect(router.location).toBe(`${paths.rideGroup('np', 'sortie', 'g2')}?color=wind`)
    )
    expect(chosen()).toMatchObject({ itemId: 'route-boucle' })
  })

  it("goes to the reader's own group on « Tous », a push so that back returns to the ride", async () => {
    state.ride = registeredIn('g2')
    renderPage(ALL)
    await screen.findByTestId('routes-map')
    fireEvent.click(within(modeControl()).getByLabelText('Difficulté'))
    await waitFor(() =>
      expect(router.location).toBe(`${paths.rideGroup('np', 'sortie', 'g2')}?color=difficulty`)
    )
    act(() => router.navigate(-1))
    await waitFor(() => expect(router.location).toBe(ALL))
  })

  it('leaves the colour mode out of the layers a group without a forecast cannot offer', async () => {
    state.weather = { ...okWeather, legs: [] }
    renderPage()
    await screen.findByTestId('routes-map')
    expect(plain(modeControl().textContent)).toBe('ParcoursPente')
  })
})

describe('RideDetailPage — a ride with at most one group has no group address (WEB-79, WEB-310)', () => {
  beforeEach(() => {
    state.team = member
    state.weather = okWeather
  })
  afterEach(cleanup)

  it("replaces a solo ride's group URL with the ride's, query string and #meteo kept", async () => {
    state.ride = ride({ groups: [group()] })
    renderPage(groupUrl('g1', '?q=a#meteo'))
    await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie') + '?q=a#meteo'))
    expect(screen.getByTestId('solo-group')).toBeTruthy()
  })

  it('leaves for the ride from a group a solo ride does not have, or a ride without groups', async () => {
    state.ride = ride({ groups: [group()] })
    renderPage(groupUrl('gone'))
    await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie')))
    cleanup()
    state.ride = ride({ groups: [] })
    renderPage(groupUrl('g1'))
    await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie')))
  })

  it('still leaves when the ride, first read with two groups, comes back with one', async () => {
    state.ride = two()
    const { rerender } = renderPage(groupUrl('g1'))
    expect(screen.getByTestId('group-panel')).toBeTruthy()
    state.ride = ride({ groups: [group()] })
    rerender(pageTree())
    await waitFor(() => expect(router.location).toBe(paths.ride('np', 'sortie')))
    expect(screen.getByTestId('solo-group')).toBeTruthy()
    expect(bar()).toBeNull()
  })

  it('ignores ?vue=tous', () => {
    state.ride = ride({ groups: [group()] })
    renderPage(ALL)
    expect(screen.getByTestId('solo-group')).toBeTruthy()
  })
})

describe('RideDetailPage — the groups’ weather table on « Tous » (WEB-310)', () => {
  const summary = (overrides: Record<string, unknown> = {}) => ({
    status: WeatherStatus.OK,
    condition: 'CLEAR',
    daylight: true,
    temperature: 12,
    temperatureMin: 9,
    temperatureMax: 14,
    maxPrecipitationProbability: 20,
    wind: { speed: 15, direction: 225, compass: 'SW' },
    ...overrides,
  })
  const withSummaries = (legs: ReturnType<typeof weatherLeg>[]) =>
    ({ ...okWeather, legs }) as RideWeatherDto
  const legs = () => [
    weatherLeg('g1', { summary: summary() as never }),
    weatherLeg('g2', {
      summary: summary({ maxPrecipitationProbability: 60 }) as never,
      startTime: '2026-10-08T07:10:00Z',
      arrivalTime: '2026-10-08T09:30:00Z',
    }),
  ]

  beforeEach(() => {
    state.team = member
  })
  afterEach(cleanup)

  const rows = () => screen.queryAllByTestId('group-weather-row')

  it('has one row per group, the reader’s first, each leading to its group', () => {
    state.weather = withSummaries(legs())
    state.ride = registeredIn('g2')
    renderPage(ALL)
    const table = screen.getByTestId('group-weather-table')
    // full width, out of the 440 px column
    expect(table.closest('.detail-side')).toBeNull()
    expect(rows()).toHaveLength(2)
    const first = within(rows()[0])
    expect(first.getByRole('link', { name: 'Cool' }).getAttribute('href')).toBe(groupUrl('g2'))
    // start, arrival, temperature, wind, rain: the leg's own figures
    const text = plain(rows()[0].textContent)
    expect(text).toContain('07:10')
    expect(text).toContain('09:30')
    expect(text).toContain('9–14')
    expect(text).toContain('15')
    expect(text).toContain('60')
    expect(within(rows()[1]).getByRole('link', { name: 'Rapide' })).toBeTruthy()
  })

  it("scrolls to the chosen group's « Météo du parcours », not to the bar", async () => {
    state.weather = withSummaries(legs())
    state.ride = registeredIn('g2')
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    renderPage(ALL)
    fireEvent.click(within(rows()[1]).getByRole('link', { name: 'Rapide' }))
    await screen.findByRole('heading', { level: 2, name: 'Rapide' })
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
    const target = scrollIntoView.mock.contexts[0] as Element
    expect(target.id).toBe('meteo')
    expect(target.querySelector('#group-weather-title')).not.toBeNull()
  })

  it('shows only on a wide screen, by CSS, and keeps the departure section', () => {
    state.weather = withSummaries(legs())
    state.ride = two()
    renderPage()
    expect(screen.getByTestId('group-weather-table').classList.contains('ride-wide-only')).toBe(
      true
    )
    expect(screen.getByRole('region', { name: 'Météo au départ' })).toBeTruthy()
  })

  it('says « – » for a leg with no forecast, never a guess', () => {
    state.weather = withSummaries([
      weatherLeg('g1', { summary: summary() as never }),
      weatherLeg('g2', { status: WeatherStatus.NOT_YET_AVAILABLE }),
    ])
    state.ride = two()
    renderPage()
    expect(rows()).toHaveLength(2)
    expect(plain(rows()[1].textContent)).toContain('–')
    expect(plain(rows()[1].textContent)).not.toContain('°')
  })

  it('is absent without a forecast, with a single leg, and on a chosen group', () => {
    state.weather = { ...okWeather, status: WeatherStatus.UNAVAILABLE, legs: [] }
    state.ride = two()
    renderPage()
    expect(screen.queryByTestId('group-weather-table')).toBeNull()
    cleanup()
    state.weather = withSummaries([weatherLeg('g1', { summary: summary() as never })])
    renderPage()
    expect(screen.queryByTestId('group-weather-table')).toBeNull()
    cleanup()
    state.weather = withSummaries(legs())
    renderPage(groupUrl('g1'))
    expect(screen.queryByTestId('group-weather-table')).toBeNull()
  })
})

describe('RideDetailPage — the join button stuck at the foot of a phone (WEB-310)', () => {
  beforeEach(() => {
    state.team = member
    state.weather = okWeather
    state.join = vi.fn()
    state.switchTo = vi.fn()
  })
  afterEach(cleanup)

  const stuck = () => screen.queryByTestId('group-join-bar')

  it('holds « Rejoindre » of the group chosen, and the panel has no other', () => {
    state.ride = two()
    renderPage(groupUrl('g1'))
    expect(within(stuck()!).getByRole('button', { name: 'Rejoindre' })).toBeTruthy()
    const inPanel = within(screen.getByTestId('group-panel')).getByRole('button', {
      name: 'Rejoindre',
    })
    // The panel's, hidden below 64em by CSS: the two never show together
    expect(inPanel.closest('.ride-wide-only')).not.toBeNull()
    fireEvent.click(within(stuck()!).getByRole('button', { name: 'Rejoindre' }))
    expect(state.join).toHaveBeenCalledWith('g1')
  })

  it('holds « Changer pour » for a reader registered in another group', () => {
    state.ride = registeredIn('g2')
    renderPage(groupUrl('g1'))
    fireEvent.click(within(stuck()!).getByRole('button', { name: 'Changer pour Rapide' }))
    expect(state.switchTo).toHaveBeenCalledWith('g1')
  })

  it('wraps a long group name instead of cutting it', () => {
    const name = 'Les rapides du dimanche matin, départ groupé de la place du marché'
    const registered = registeredIn('g2')
    state.ride = {
      ...registered,
      groups: registered.groups!.map((g) => (g.id === 'g1' ? { ...g, name } : g)),
    }
    renderPage(groupUrl('g1'))
    const button = within(stuck()!).getByRole('button', { name: `Changer pour ${name}` })
    const label = button.querySelector<HTMLElement>('.mantine-Button-label')
    expect(label?.style.whiteSpace).toBe('normal')
    expect(button.style.height).toBe('auto')
  })

  it('sticks no « Rejoindre » for « Complet », a group of the reader, « Tous » or a solo ride', () => {
    state.ride = two({ groups: [group({ full: true, countParticipants: 12 }), cool()] })
    renderPage(groupUrl('g1'))
    expect(stuck()).toBeNull()
    expect(screen.getByRole('button', { name: 'Complet' })).toBeTruthy()
    cleanup()
    state.ride = registeredIn('g1')
    renderPage(groupUrl('g1'))
    expect(stuck()).toBeNull()
    cleanup()
    state.ride = two()
    renderPage()
    expect(stuck()).toBeNull()
    cleanup()
    state.ride = ride({ groups: [group()] })
    renderPage()
    expect(stuck()).toBeNull()
  })
})

describe('RideDetailPage — « Choisir un groupe » at the foot of a phone, on « Tous » (WEB-407)', () => {
  const scrollIntoView = vi.fn()
  /** Says whether the cards are on screen, as the browser would. */
  let showCards: (shown: boolean) => void = () => {}
  beforeEach(() => {
    state.team = member
    state.weather = okWeather
    state.join = vi.fn()
    scrollIntoView.mockClear()
    Element.prototype.scrollIntoView = scrollIntoView
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private readonly cb: (entries: unknown[]) => void) {}
        observe = (target: Element) => {
          if (target.contains(screen.queryAllByRole('button', { name: 'Rejoindre' })[0] ?? null))
            showCards = (isIntersecting) => act(() => this.cb([{ target, isIntersecting }]))
        }
        unobserve = () => {}
        disconnect = () => {}
      }
    )
  })
  afterEach(cleanup)

  const choose = () => screen.queryByTestId('choose-group-bar')

  it('is there for a member registered nowhere, one group full or not', () => {
    state.ride = two()
    renderPage()
    expect(within(choose()!).getByRole('button', { name: 'Choisir un groupe' })).toBeTruthy()
    cleanup()
    state.ride = two({ groups: [group({ full: true, countParticipants: 12 }), cool()] })
    renderPage()
    expect(choose()).not.toBeNull()
  })

  it('is absent when no card offers « Rejoindre », on a chosen group and on a solo ride', () => {
    const full = { full: true, countParticipants: 12 }
    const cases: [string, RideDto, string?][] = [
      ['registered', registeredIn('g1'), ALL],
      ['may not register', two({ permissions: OUTSIDER_RIGHTS })],
      ['cancelled', two({ status: Status.CANCELLED })],
      ['over', two({ finished: true, endDateTime: '2020-10-08T10:00:00Z' })],
      ['all full', two({ groups: [group(full), { ...cool(), ...full }] })],
      ['solo', ride({ groups: [group()] })],
      ['no group', ride({ groups: [] })],
    ]
    for (const [name, dto, path] of cases) {
      state.ride = dto
      renderPage(path)
      expect(choose(), name).toBeNull()
      cleanup()
    }
    // A chosen group keeps its own « Rejoindre »
    state.ride = two()
    renderPage(groupUrl('g1'))
    expect(choose()).toBeNull()
    expect(screen.getByTestId('group-join-bar')).toBeTruthy()
  })

  it('goes down to « Groupes » with the focus, the address and the registration unchanged', () => {
    state.ride = two()
    renderPage()
    const before = router.location
    fireEvent.click(screen.getByRole('button', { name: 'Choisir un groupe' }))
    const heading = screen.getByRole('heading', { level: 2, name: 'Groupes' })
    expect(document.activeElement).toBe(heading)
    expect(scrollIntoView.mock.contexts).toEqual([heading])
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
    expect(router.location).toBe(before)
    expect(state.join).not.toHaveBeenCalled()
  })

  it('goes there at once under reduced motion', () => {
    const matchMedia = window.matchMedia
    window.matchMedia = ((query: string) => ({
      ...matchMedia(query),
      matches: query.includes('prefers-reduced-motion'),
    })) as typeof window.matchMedia
    onTestFinished(() => {
      window.matchMedia = matchMedia
    })
    state.ride = two()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Choisir un groupe' }))
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' })
  })

  it('steps aside while the cards are on screen, its room kept, and comes back after', () => {
    state.ride = two()
    renderPage()
    showCards(true)
    expect(choose()!.style.visibility).toBe('hidden')
    showCards(false)
    expect(choose()!.style.visibility).toBe('')
  })
})

describe('RideDetailPage — the climbs of the group in view (WEB-340)', () => {
  const line = {
    type: 'LineString',
    coordinates: Array.from({ length: 6 }, (_, i) => [5, 45 + i * 0.09, 300, i * 10_000]),
  }
  const climbs = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      startDistance: 5000 + i * 20_000,
      endDistance: 10_000 + i * 20_000,
      length: 5000,
      elevationGain: 300,
      averageGrade: 6,
      maxGrade: 9,
    }))
  const boucle = {
    slug: 'boucle',
    distance: 50_000,
    waypoints: [],
    tracks: [{ line, climbs: climbs(2) }],
  }
  const plat = { slug: 'plat', distance: 50_000, waypoints: [], tracks: [{ line, climbs: [] }] }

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
  const layer = () =>
    (state.mapProps.chosen as { climbLayer?: { refs: unknown[]; open: number | null } } | undefined)
      ?.climbLayer
  const rows = () => screen.queryAllByTestId('route-climb-row')

  beforeEach(() => {
    state.team = member
    state.weather = okWeather
    state.join = vi.fn()
    state.routes = new Map<string, unknown>([
      ['boucle', boucle],
      ['plat', plat],
    ])
    state.mapProps = {}
    wide(true)
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('opens the detail in the column of the group the address names, the list back on « ← Montées »', async () => {
    state.ride = two()
    renderPage(groupUrl('g2', '?montee=2'))
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    expect(screen.getByTestId('climb-detail').getAttribute('data-climb')).toBe('2')
    // The detail takes the column's place
    expect(screen.queryByTestId('group-panel')).toBeNull()
    expect(layer()?.open).toBe(2)
    fireEvent.click(screen.getByTestId('climb-back'))
    expect(screen.queryByTestId('climb-detail')).toBeNull()
    expect(screen.getByTestId('group-panel')).toBeTruthy()
    expect(rows()).toHaveLength(2)
    expect(router.location).toBe(groupUrl('g2'))
  })

  it('opens a row in the URL, and hands the map the layer', async () => {
    state.ride = two()
    renderPage(groupUrl('g1'))
    await screen.findByTestId('routes-map')
    expect(layer()?.refs).toHaveLength(2)
    fireEvent.click(rows()[0])
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    expect(router.location).toBe(groupUrl('g1', '?montee=1'))
  })

  it('leaves no « montee » in the bar’s addresses', () => {
    state.ride = two()
    renderPage(groupUrl('g1', '?montee=1'))
    const hrefs = barLinks().map((a) => a.getAttribute('href'))
    expect(hrefs.length).toBeGreaterThan(0)
    for (const href of hrefs) expect(href).not.toContain('montee')
  })

  it('has the list on a solo ride', async () => {
    state.ride = ride({ groups: [group()] })
    renderPage()
    await screen.findByTestId('route-map')
    expect(rows()).toHaveLength(2)
  })

  it('has neither a list nor a layer on « Tous », and ignores ?montee there', async () => {
    state.ride = two()
    renderPage(`${paths.ride('np', 'sortie')}?montee=1`)
    await screen.findByTestId('routes-map')
    expect(rows()).toHaveLength(0)
    expect(screen.queryByTestId('climb-detail')).toBeNull()
    expect(layer()).toBeUndefined()
  })

  it('has no list for a group without route, nor for a route without climb', async () => {
    state.ride = two({
      groups: [
        group({ routeSlug: undefined }),
        group({ id: 'g2', name: 'Cool', routeSlug: 'plat' }),
      ],
    })
    renderPage(groupUrl('g1', '?montee=1'))
    await screen.findByTestId('routes-map')
    expect(rows()).toHaveLength(0)
    expect(screen.queryByTestId('climb-detail')).toBeNull()
    cleanup()
    renderPage(groupUrl('g2'))
    await screen.findByTestId('routes-map')
    expect(rows()).toHaveLength(0)
  })

  it('opens the reader’s group at its own address when a row is pressed on the bare one', async () => {
    state.ride = registeredIn('g2')
    renderPage()
    expect(screen.getByTestId('group-panel')).toBeTruthy()
    fireEvent.click(rows()[1])
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    expect(router.location).toBe(groupUrl('g2', '?montee=2'))
    // A replace: back does not return to the bare address
    act(() => router.navigate(-1))
    expect(router.location).toBe(groupUrl('g2', '?montee=2'))
  })

  it('brings the column into view when a climb opens from the map, as from the list', async () => {
    state.ride = two()
    renderPage(groupUrl('g1'))
    await screen.findByTestId('routes-map')
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    // The column's top is above the screen
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: -200 } as DOMRect)
    const onOpen = (state.mapProps.chosen as { climbLayer: { onOpen: (n: number) => void } })
      .climbLayer.onOpen
    act(() => onOpen(1))
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }))
  })

  describe('« Cols et montées » on « Tous »', () => {
    const apart = () =>
      two({
        groups: [group(), group({ id: 'g2', name: 'Cool', routeSlug: 'plat' })],
      })
    const overview = () => screen.queryByTestId('ride-climbs-overview')

    it('is a column per route, with the climbs of the route that has any', async () => {
      state.ride = apart()
      renderPage(ALL)
      await screen.findByTestId('routes-map')
      expect(overview()).toBeTruthy()
      expect(screen.getAllByTestId('ride-climbs-column')).toHaveLength(2)
      expect(screen.getAllByTestId('child-climb-link')).toHaveLength(2)
      expect(screen.getByTestId('ride-climbs-none')).toBeTruthy()
    })

    it('is absent on a group, on a solo ride, and when no route has a climb', async () => {
      state.ride = apart()
      renderPage(groupUrl('g1'))
      await screen.findByTestId('routes-map')
      expect(overview()).toBeNull()
      cleanup()
      state.ride = ride({ groups: [group()] })
      renderPage()
      await screen.findByTestId('route-map')
      expect(overview()).toBeNull()
      cleanup()
      state.ride = two({
        groups: [
          group({ routeSlug: 'plat' }),
          group({ id: 'g2', name: 'Cool', routeSlug: 'plat' }),
        ],
      })
      renderPage(ALL)
      await screen.findByTestId('routes-map')
      expect(overview()).toBeNull()
    })

    it('opens the group on the climb with a push, and Back returns to « Tous »', async () => {
      state.ride = apart()
      renderPage(ALL)
      await screen.findByTestId('routes-map')
      fireEvent.click(screen.getAllByTestId('child-climb-link')[1])
      expect(await screen.findByTestId('climb-detail')).toBeTruthy()
      expect(screen.getByTestId('climb-detail').getAttribute('data-climb')).toBe('2')
      expect(router.location).toBe(groupUrl('g1', '?montee=2'))
      expect(overview()).toBeNull()
      act(() => router.navigate(-1))
      expect(await screen.findByTestId('ride-climbs-overview')).toBeTruthy()
      expect(screen.queryByTestId('climb-detail')).toBeNull()
    })
  })

  it('opens a sheet over the page, without zoom, below the column’s width', async () => {
    wide(false)
    state.ride = two()
    renderPage(groupUrl('g1', '?montee=1'))
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    // The page keeps its column behind the sheet
    expect(screen.getByTestId('group-panel')).toBeTruthy()
    expect((state.mapProps.chosen as { focus?: unknown }).focus).toBeNull()
  })
})

describe('RideDetailPage, the weather of a draft (WEB-371)', () => {
  const organizer = { ...MEMBER_RIGHTS, canEdit: true, canDelete: true }

  beforeEach(() => {
    state.team = { ...member, role: 'ORGANIZER' }
    state.weather = { ...okWeather, status: WeatherStatus.OUT_OF_RANGE, legs: [] }
  })
  afterEach(cleanup)

  it('shows the forecast at the departure to whoever can edit the draft', () => {
    state.ride = ride({ permissions: organizer, status: Status.DRAFT })
    renderPage()
    expect(screen.getByTestId('draft-weather')).toBeTruthy()
  })

  it('leaves a published ride to its own weather, and asks nothing for a reader', () => {
    state.ride = ride({ permissions: organizer })
    renderPage()
    expect(screen.queryByTestId('draft-weather')).toBeNull()
    cleanup()
    state.ride = ride({ status: Status.DRAFT })
    renderPage()
    expect(screen.queryByTestId('draft-weather')).toBeNull()
  })
})

describe('RideDetailPage — « Après la sortie » (API-347)', () => {
  const story = (groupId: string, text: string) => ({
    groupId,
    canEdit: false,
    story: {
      text,
      author: { id: 'u2', displayName: 'Camille Martin' },
      authorIsLeader: true,
      canReport: false,
      updatedAt: '2026-10-09T08:00:00Z',
      version: 0,
    },
  })
  const two = [group(), group({ id: 'g2', name: 'Tranquille' })]

  beforeEach(() => {
    state.team = member
    state.weather = undefined
    state.ride = ride({ groups: two, dateTime: '2020-10-08T06:40:00Z' })
    ;(state.ride as RideDto).groups.forEach((g) => (g.startAt = '2020-10-08T06:40:00Z'))
    state.stories = { groups: [story('g1', 'Vent de face'), story('g2', 'Tranquille au retour')] }
  })
  afterEach(cleanup)

  const cards = () => screen.queryAllByTestId('ride-story')

  it('shows one card per group on « Tous »', () => {
    renderPage(ALL)
    expect(cards().map((c) => c.dataset.group)).toEqual(['g1', 'g2'])
  })

  it('shows the chosen group’s card alone', () => {
    renderPage(groupUrl('g2'))
    expect(cards().map((c) => c.dataset.group)).toEqual(['g2'])
  })

  it('shows nothing of what was cached once the ride is cancelled', () => {
    state.ride = ride({ groups: two, status: Status.CANCELLED })
    renderPage(ALL)
    expect(cards()).toHaveLength(0)
    expect(screen.queryByRole('heading', { name: 'Après la sortie' })).toBeNull()
  })
})

// The dialog guards its text with `useLeaveGuard`: a data router, as the site has.
describe('RideDetailPage — the text being written outlives the page’s states (API-347)', () => {
  const RIDE_URL = paths.ride('np', 'sortie')

  beforeEach(() => {
    state.team = member
    state.weather = undefined
    state.ride = ride()
    state.stories = { groups: [{ groupId: 'g1', canEdit: true }] }
  })
  afterEach(cleanup)

  async function write() {
    const element = <RideDetailPage />
    const data = createMemoryRouter(
      [
        ...Object.values(pathVariants.ride(':teamSlug', ':rideSlug')).map((path) => ({
          path,
          element,
        })),
        { path: '/ailleurs', element: <p>ailleurs-page</p> },
      ],
      { initialEntries: ['/ailleurs', RIDE_URL], initialIndex: 1 }
    )
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={data} />
        </QueryClientProvider>
      </MantineProvider>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Raconter la sortie' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'Personnes présentes' }), {
      target: { value: 'Huit' },
    })
    return data
  }

  const typed = () =>
    (screen.getByRole('textbox', { name: 'Personnes présentes' }) as HTMLInputElement).value

  it('keeps it when the ride goes into error or is gone, read again in the background', async () => {
    const data = await write()
    state.rideError = new Error('Network Error')
    state.ride = undefined
    // A replaced address: the page renders again, as a failed read would make it
    await act(() => data.navigate(`${RIDE_URL}?vue=tous`, { replace: true }))
    expect(screen.queryByTestId('ride-groups')).toBeNull()
    expect(typed()).toBe('Huit')
  })

  it('lets the ride’s new address through, without asking', async () => {
    const data = await write()
    state.ride = ride({ slug: 'nouveau-nom' })
    await act(() => data.navigate(paths.ride('np', 'nouveau-nom'), { replace: true }))
    expect(data.state.location.pathname).toBe(paths.ride('np', 'nouveau-nom'))
    expect(screen.queryByTestId('leave-guard')).toBeNull()
    expect(typed()).toBe('Huit')
  })

  it('asks on Back, and keeps the text on « Rester »', async () => {
    const data = await write()
    await act(() => data.navigate(-1))
    fireEvent.click(await screen.findByRole('button', { name: 'Rester' }))
    expect(data.state.location.pathname).toBe(RIDE_URL)
    expect(typed()).toBe('Huit')

    await act(() => data.navigate(-1))
    fireEvent.click(await screen.findByRole('button', { name: 'Quitter' }))
    await screen.findByText('ailleurs-page')
    expect(screen.queryByRole('textbox', { name: 'Personnes présentes' })).toBeNull()
  })
})

describe('RideDetailPage — the roll call (API-348)', () => {
  const RIDE_URL = paths.ride('np', 'sortie')
  const called = () =>
    group({ rollCall: { opensAt: '2020-01-01T00:00:00Z', closesAt: '2999-01-01T00:00:00Z' } })

  beforeEach(() => {
    state.team = member
    state.weather = undefined
    state.ride = ride({ groups: [called()] })
  })
  afterEach(cleanup)

  const open = () => screen.queryByRole('button', { name: 'Pointer les personnes' })

  it('offers it from `rollCall` alone, never from a role', () => {
    state.ride = ride({ permissions: { ...MEMBER_RIGHTS, canEdit: true }, groups: [group()] })
    renderPage()
    expect(open()).toBeNull()
    cleanup()
    state.ride = ride({ groups: [called()] })
    renderPage()
    expect(open()).not.toBeNull()
  })

  it('keeps the dialog over a ride in error or renamed, and closes it on leaving', async () => {
    const element = <RideDetailPage />
    const data = createMemoryRouter(
      [
        ...Object.values(pathVariants.ride(':teamSlug', ':rideSlug')).map((path) => ({
          path,
          element,
        })),
        { path: '/ailleurs', element: <p>ailleurs-page</p> },
      ],
      { initialEntries: ['/ailleurs', RIDE_URL], initialIndex: 1 }
    )
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={data} />
        </QueryClientProvider>
      </MantineProvider>
    )
    fireEvent.click(open()!)
    expect(screen.getByTestId('roll-call-modal').textContent).toBe('sortie:g1')

    state.ride = undefined
    state.rideError = new Error('Network Error')
    await act(() => data.navigate(paths.ride('np', 'nouveau-nom'), { replace: true }))
    expect(screen.queryByTestId('ride-groups')).toBeNull()
    expect(screen.getByTestId('roll-call-modal').textContent).toBe('nouveau-nom:g1')

    await act(() => data.navigate(-1))
    await screen.findByText('ailleurs-page')
    expect(screen.queryByTestId('roll-call-modal')).toBeNull()
  })
})
