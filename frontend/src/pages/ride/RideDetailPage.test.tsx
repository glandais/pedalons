import type { TraceLegendContent } from '@/lib/traceLegend'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { stubOnScreen } from '@/test/onScreen'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto, RideGroupDto, RideWeatherDto, TeamDetailDto } from '@/api/dto'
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
  map: {} as Record<string, unknown>,
}))

vi.mock('./rideDetailData', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./rideDetailData')>()
  return {
    ...actual,
    useRideDetailData: () => {
      const ride = state.ride as RideDto
      const weather = state.weather as RideWeatherDto | undefined
      const solo = actual.soloGroup(ride)
      return {
        team: { data: state.team, isLoading: false },
        ride: { data: ride, isLoading: false, error: null, refetch: () => {} },
        weather: { data: weather, isLoading: false, isFetching: false, refetch: () => {} },
        routes: { data: undefined },
        routesBySlug: new Map([['boucle', { slug: 'boucle', tracks: [], waypoints: [] }]]),
        soloGroup: solo,
        soloLeg: solo ? actual.ownLeg(ride, weather) : undefined,
      }
    },
  }
})
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true }),
}))
vi.mock('@/hooks/useRideGroupMembership', () => ({
  useRideGroupMembership: () => ({
    join: (groupId: string) => state.join(groupId),
    leave: () => {},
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
vi.mock('@/components/route/RoutesMapView', () => ({
  RoutesMapView: (props: { kmMarkers?: boolean }) => (
    <div data-testid="routes-map" data-km-markers={String(!!props.kmMarkers)} />
  ),
}))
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
        </div>
      )
    },
  }
})
vi.mock('@/components/comment', () => ({
  CommentSection: () => <div data-testid="comment-section" />,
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

const member = { slug: 'np', name: 'N Peloton', role: 'MEMBER' } as TeamDetailDto

function renderPage() {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[paths.ride('np', 'sortie')]}>
          <Routes>
            {Object.values(pathVariants.ride(':teamSlug', ':rideSlug')).map((path) => (
              <Route key={path} path={path} element={<RideDetailPage />} />
            ))}
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const groupLinks = () =>
  screen
    .queryAllByRole('link')
    .filter((a) => /\/(groupes|groups)\//.test(a.getAttribute('href') ?? ''))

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
    expect(screen.getByRole('link', { name: 'Rapide' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Cool' })).toBeTruthy()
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
    screen.getByRole('link', { name }).closest<HTMLElement>('.mantine-Paper-root')!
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

  it('carries the start place, written once on the page', () => {
    state.ride = ride({
      groups: two(),
      startPlace: { id: 'p1', name: 'Parking de la gare', startPlace: true, endPlace: false },
    } as Partial<RideDto>)
    renderPage()
    expect(within(block()).getByText('Parking de la gare')).toBeTruthy()
    expect(screen.getAllByText('Parking de la gare')).toHaveLength(1)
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
    renderPage()
    expect(screen.getByRole('button', { name: 'Rejoindre' })).toBeTruthy()
    expect(screen.getByTestId('comment-section')).toBeTruthy()
  })
})

// KIT §8 and §9, ledger WEB-165 (docs/LEDGER_*.md WEB-167): one call, no confirmation.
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
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Changer pour Rapide' }))
    expect(state.switchTo).toHaveBeenCalledWith('g1')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
  })

  // KIT §9 (2026-11-12): no control at all on a cancelled ride's group card, « GPS » included.
  it('offers neither « Changer pour », « Quitter » nor « GPS » on a cancelled ride', () => {
    state.ride = ride({ groups: two(), registered: true, registeredGroupId: 'g2' })
    renderPage()
    expect(screen.getByTestId('gps-button')).toBeTruthy()
    cleanup()
    state.ride = ride({
      groups: two(),
      registered: true,
      registeredGroupId: 'g2',
      status: Status.CANCELLED,
    })
    renderPage()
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
    renderPage()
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
    renderPage()
    expect(screen.queryByRole('button', { name: /Changer pour/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Quitter le groupe' })).toBeTruthy()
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
