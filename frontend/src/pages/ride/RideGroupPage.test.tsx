import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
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

vi.mock('@/components/route/GpsMenuButton', () => ({
  GpsMenuButton: ({ routeSlug }: { routeSlug: string }) => (
    <div data-testid="gps-button" data-route={routeSlug} />
  ),
}))
vi.mock('@/components/moderation/ContentActionsMenu', () => ({
  ContentActionsMenu: (props: { targetType: string; targetId: string }) => (
    <div data-testid="more" data-type={props.targetType} data-id={props.targetId} />
  ),
}))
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
  routes: new Map<string, unknown>(),
  isAuthenticated: true,
  join: (() => {}) as (groupId: string) => void,
  leave: (() => {}) as (groupId: string) => void,
  switchTo: (() => {}) as (groupId: string) => void,
}))

vi.mock('./rideGroupData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./rideGroupData')>()),
  useRideGroupData: (_team: string, _ride: string, groupId: string) => {
    const ride = state.ride as RideDto | undefined
    const weather = state.weather as RideWeatherDto | undefined
    return {
      team: { data: state.team, isLoading: false },
      ride: { data: ride, isLoading: false, error: null, refetch: () => {} },
      weather: {
        data: weather,
        isLoading: false,
        isFetching: false,
        refetch: () => {},
      },
      routes: { data: undefined },
      routesBySlug: state.routes,
      group: ride?.groups.find((g) => g.id === groupId),
      leg: weather?.legs.find((l) => l.groupId === groupId),
    }
  },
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
  // No invite of its own: the list's « Rechercher une personne… », as everywhere (RL7).
  ParticipantList: (props: { source: { groupId?: string } }) => (
    <div data-testid="participant-list">{props.source.groupId}</div>
  ),
}))
// The map is lazy and pulls map vendors: a stand-in saying whether the wind colours the line,
// where its fullscreen button leads, and holding the forecast's badges it is handed.
vi.mock('@/components/route/RouteMapView', () => ({
  RouteMapView: ({
    lineColorAt,
    fullscreenPath,
    overlays,
  }: {
    lineColorAt?: unknown
    fullscreenPath?: string
    overlays?: React.ReactNode
  }) => (
    <>
      <div data-testid="map">{lineColorAt ? 'wind' : 'plain'}</div>
      <span data-testid="map-fullscreen">{fullscreenPath}</span>
      {overlays}
    </>
  ),
}))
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

import { RideGroupPage } from './RideGroupPage'

const group = (overrides: Partial<RideGroupDto> = {}): RideGroupDto =>
  ({
    id: 'g1',
    name: 'Rapide',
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

/** The other group: the page is a ride's with several groups (WEB-79: a solo ride has none). */
const cool = () => group({ id: 'g2', name: 'Cool', countParticipants: 4 })

/**
 * What the backend answers a member (docs/LEDGER_*.md WEB-166): registering only on a published ride
 * not yet over — the page reads this, never the team's role.
 */
const memberRights = (r: Partial<RideDto>) => ({
  canEdit: false,
  canDelete: false,
  canRegister: (r.status ?? Status.PUBLISHED) === Status.PUBLISHED && !r.finished,
  canComment: true,
  canSeeParticipants: true,
  indexable: true,
})
const OUTSIDER = {
  canEdit: false,
  canDelete: false,
  canRegister: false,
  canComment: false,
  canSeeParticipants: false,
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
    routeSlug: 'boucle',
    groups: [group(), cool()],
    team: { slug: 'np', name: 'N Peloton', visibility: 'PUBLIC', accessible: true },
    permissions: memberRights(overrides),
    ...overrides,
  }) as RideDto

const member = { slug: 'np', name: 'N Peloton', role: 'MEMBER' } as TeamDetailDto

/** Where a solo ride's group page leads: the ride's, its URL in full. */
function RideProbe() {
  const location = useLocation()
  return <div data-testid="ride-page">{location.pathname + location.search + location.hash}</div>
}

function pageTree(groupId = 'g1', suffix = '') {
  return (
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[paths.rideGroup('np', 'sortie', groupId) + suffix]}>
          <Routes>
            {Object.values(pathVariants.ride(':teamSlug', ':rideSlug')).map((path) => (
              <Route key={path} path={path} element={<RideProbe />} />
            ))}
            {Object.values(pathVariants.rideGroup(':teamSlug', ':rideSlug', ':groupId')).map(
              (path) => (
                <Route key={path} path={path} element={<RideGroupPage />} />
              )
            )}
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

function renderPage(groupId = 'g1', suffix = '') {
  return render(pageTree(groupId, suffix))
}

describe('RideGroupPage (WEB-77)', () => {
  beforeEach(() => {
    state.team = member
    state.ride = ride()
    state.weather = okWeather
    state.routes = new Map()
    state.isAuthenticated = true
    state.join = vi.fn()
    state.leave = vi.fn()
    state.switchTo = vi.fn()
  })
  afterEach(cleanup)

  it('puts the ⋯ report menu in the header, reporting the ride, after « Partager » (D3, WEB-206)', () => {
    renderPage()
    const more = screen.getByTestId('more')
    expect(more.getAttribute('data-type')).toBe('RIDE')
    expect(more.getAttribute('data-id')).toBe((state.ride as RideDto).id)
    const actions = screen.getByTestId('detail-header-actions')
    expect(actions.contains(more)).toBe(true)
    // Share and ⋯ wrap together, in one group that closes the actions
    expect(actions.lastElementChild?.lastElementChild).toBe(more)
  })

  it('titles the group under its ride, with its places, stats and participants', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Rapide' })).toBeTruthy()
    const text = plain(document.body.textContent)
    expect(text).toContain('Sortie du samedi')
    expect(text).toContain('11/12 personnes')
    expect(text).toContain('1 place restante')
    expect(text).toContain('Départ 06:40')
    expect(text).toContain('Vitesse moyenne')
    expect(text).toContain('28 km/h')
    expect(text).toContain('Dénivelé positif')
    expect(screen.getByRole('link', { name: /Retour à la sortie/ })).toBeTruthy()
    expect(plain(screen.getByTestId('participant-list').textContent)).toBe('g1')
  })

  it('shows the practice badge of a group that has one, none otherwise (WEB-232)', () => {
    state.ride = ride({ groups: [group({ practice: 'GRAVEL' }), cool()] })
    renderPage()
    expect(screen.getByTestId('practice-badge').textContent).toBe('Gravel')
    cleanup()
    state.ride = ride({ groups: [group(), cool()] })
    renderPage()
    expect(screen.queryByTestId('practice-badge')).toBeNull()
  })

  it('leaves out a stat the group does not have', () => {
    state.ride = ride({
      groups: [
        group({ averageSpeed: undefined, elevationGain: undefined, maxParticipants: undefined }),
        cool(),
      ],
    })
    renderPage()
    const text = plain(document.body.textContent)
    expect(text).not.toContain('Vitesse moyenne')
    expect(text).not.toContain('Dénivelé positif')
    expect(text).toContain('Distance')
    expect(screen.queryByTestId('group-places')).toBeNull()
  })

  it('gives the group’s departure in its departure block, not the ride’s (WEB-135)', () => {
    state.ride = ride({ groups: [group({ startAt: '2026-10-08T07:10:00Z' }), cool()] })
    renderPage()
    const block = screen.getByRole('region', { name: 'Date et heure de départ' })
    const text = plain(block.textContent)
    expect(text).toContain('Départ 07:10')
    expect(text).not.toContain('après la sortie')
    // The tile would repeat it.
    expect(within(screen.getByTestId('group-stats')).queryByText('Départ')).toBeNull()
  })

  it('gives the ride’s departure in the block when the group leaves with it', () => {
    renderPage()
    const text = plain(screen.getByRole('region', { name: 'Date et heure de départ' }).textContent)
    expect(text).toContain('Départ 06:40')
    expect(text).not.toContain('la sortie de')
  })

  it('renders no leader when the group has none — never the ride creator', () => {
    state.ride = ride({
      createdBy: { id: 'u9', displayName: 'Créatrice de la sortie' },
    } as Partial<RideDto>)
    renderPage()
    expect(screen.queryByTestId('group-leader')).toBeNull()
    expect(screen.queryByText('Capitaine')).toBeNull()
    expect(screen.queryByText('Créatrice de la sortie')).toBeNull()
  })

  it('renders the designated leader', () => {
    state.ride = ride({
      groups: [
        group({ leader: { id: 'u1', displayName: 'Léa Meneuse' } as RideGroupDto['leader'] }),
        cool(),
      ],
    })
    renderPage()
    const leader = plain(screen.getByTestId('group-leader').textContent)
    expect(leader).toContain('Léa Meneuse')
    expect(leader).toContain('Capitaine')
  })

  it('offers a member « Rejoindre », the one filled button', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect(state.join).toHaveBeenCalledWith('g1')
    expect(screen.queryByRole('button', { name: 'Quitter' })).toBeNull()
  })

  // docs/LEDGER_*.md WEB-203: « GPS » in the header, right after « Rejoindre », no route card
  it('puts « GPS » in the header after « Rejoindre », the group’s route, else the ride’s', () => {
    renderPage()
    const gps = screen.getByTestId('gps-button')
    expect(gps.getAttribute('data-route')).toBe('boucle')
    const join = screen.getByRole('button', { name: 'Rejoindre' })
    expect(join.compareDocumentPosition(gps) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText('Voir le parcours')).toBeNull()
  })

  // R6 (docs/LEDGER_*.md WEB-167): a red link under « Personnes inscrites », not a button.
  it('offers « Quitter le groupe » to a rider of the group, under its participants', () => {
    state.ride = ride({
      registered: true,
      registeredGroupId: 'g1',
      groups: [group({ registered: true }), cool()],
    })
    renderPage()
    expect(screen.getByText("J'y vais")).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Quitter' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Quitter le groupe' }))
    expect(state.leave).toHaveBeenCalledWith('g1')
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
  })

  // KIT §9 (2026-11-12): the page keeps the link after the end, to correct who came; not when
  // the ride is cancelled. The cards drop it at the end (RideDetailPage.test).
  it('keeps « Quitter le groupe » after the end, never on a cancelled ride', () => {
    const mine = {
      registered: true,
      registeredGroupId: 'g1',
      groups: [group({ registered: true }), cool()],
    }
    state.ride = ride({ ...mine, finished: true })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Quitter le groupe' }))
    expect(state.leave).toHaveBeenCalledWith('g1')
    cleanup()
    state.ride = ride({ ...mine, status: Status.CANCELLED })
    renderPage()
    expect(screen.queryByRole('button', { name: 'Quitter le groupe' })).toBeNull()
    cleanup()
    state.ride = ride({ ...mine, status: Status.CANCELLED, finished: true })
    renderPage()
    expect(screen.queryByRole('button', { name: 'Quitter le groupe' })).toBeNull()
  })

  it('says « Complet » with a disabled button on a full group', () => {
    state.ride = ride({ groups: [group({ full: true, countParticipants: 12 }), cool()] })
    renderPage()
    expect(screen.getByRole('button', { name: 'Complet' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
    expect(plain(document.body.textContent)).toContain('Aucune place restante')
  })

  it('tells a rider of another group where they are, and offers no join (one group per ride)', () => {
    state.ride = ride({ registered: true, registeredGroupId: 'g2' })
    renderPage()
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
    const notice = screen.getByTestId('registered-elsewhere')
    expect(plain(notice.textContent)).toContain('Votre inscription est dans le groupe Cool.')
    expect(notice.querySelector('a')?.getAttribute('href')).toMatch(/\/(groupes|groups)\/g2$/)
  })

  it('offers a rider of another group « Changer pour », as the ride page does (WEB-188)', () => {
    state.ride = ride({ registered: true, registeredGroupId: 'g2' })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Changer pour Rapide' }))
    expect(state.switchTo).toHaveBeenCalledWith('g1')
  })

  it('gives a group without a route of its own the ride route’s figures (WEB-188)', () => {
    state.ride = ride({
      distance: 64_000,
      elevationGain: 700,
      groups: [group({ distance: undefined, elevationGain: undefined }), cool()],
    })
    renderPage()
    const stats = plain(screen.getByTestId('group-stats').textContent)
    expect(stats).toContain('64')
    expect(stats).toContain('700')
  })

  it('keeps them off when the ride has no route of its own: its figures may be another group’s', () => {
    state.ride = ride({
      routeSlug: undefined,
      distance: 64_000,
      elevationGain: 700,
      groups: [group({ distance: undefined, elevationGain: undefined }), cool()],
    })
    renderPage()
    const stats = plain(screen.getByTestId('group-stats').textContent)
    expect(stats).not.toContain('64')
    expect(stats).not.toContain('700')
  })

  it('invites a signed-out visitor to sign in, with no join', () => {
    state.isAuthenticated = false
    state.team = { ...member, role: undefined }
    state.ride = ride({ permissions: OUTSIDER })
    renderPage()
    expect(screen.getByText(/Connectez-vous pour rejoindre ce groupe/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
  })

  it('offers no join on a finished ride', () => {
    state.ride = ride({ finished: true })
    renderPage()
    expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull()
  })

  it("holds the group's whole weather under #meteo, and none on a cancelled ride", () => {
    const { container } = renderPage()
    const weather = container.querySelector('#meteo')
    expect(weather?.textContent).toContain('Météo du parcours')
    expect(weather?.querySelector('[aria-label="Le vent, tronçon par tronçon"]')).not.toBeNull()
    expect(weather?.textContent).toContain('Heure par heure, à votre passage')
    cleanup()
    state.ride = ride({ status: Status.CANCELLED })
    const { container: finished } = renderPage()
    expect(finished.querySelector('#meteo section')).toBeNull()
  })

  describe('the wind on the map (WEB-115)', () => {
    const boucle = {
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

    const weatherWith = (status: WeatherStatus): RideWeatherDto => ({
      ...okWeather,
      status,
      legs: [weatherLeg('g1', { status }), weatherLeg('g2')],
    })

    /** The map is lazy: under a loaded full run its stand-in can take more than the default second. */
    const findMap = () => screen.findByTestId('map', {}, { timeout: 5_000 })

    beforeEach(() => {
      state.routes = new Map([['boucle', boucle]])
    })

    it('offers « Météo » beside « Pente » when the group has a forecast', async () => {
      renderPage()
      expect((await findMap()).textContent).toBe('plain')
      fireEvent.click(screen.getByLabelText('Météo'))
      expect(screen.getByTestId('map').textContent).toBe('wind')
      expect(screen.getByTestId('wind-map-legend')).toBeTruthy()
    })

    it('offers it on an old forecast, flagged as such', async () => {
      state.weather = weatherWith(WeatherStatus.STALE)
      renderPage()
      await findMap()
      fireEvent.click(screen.getByLabelText('Météo'))
      expect(plain(screen.getByTestId('wind-map-legend').textContent)).toContain(
        'Prévision ancienne'
      )
    })

    it('offers nothing before the forecast opens', async () => {
      state.weather = weatherWith(WeatherStatus.NOT_YET_AVAILABLE)
      renderPage()
      await findMap()
      expect(screen.queryByLabelText('Météo')).toBeNull()
      expect(screen.queryByTestId('route-color-by')).toBeNull()
    })

    /** The « Heure par heure » table's columns, one button per point. */
    const columns = () =>
      within(screen.getByRole('group', { name: 'Prévisions à chaque passage' })).getAllByRole(
        'button'
      )

    it('opens its own fullscreen map, in the mode the line is in (WEB-117)', async () => {
      renderPage()
      await findMap()
      const map = paths.rideGroupMap('np', 'sortie', 'g1')
      expect(screen.getByTestId('map-fullscreen').textContent).toBe(map)
      fireEvent.click(screen.getByLabelText('Météo'))
      expect(screen.getByTestId('map-fullscreen').textContent).toBe(`${map}?color=wind`)
    })

    it("lights the table's row on the map in the Météo mode, never switching to it (WEB-117)", async () => {
      renderPage()
      await findMap()
      fireEvent.click(columns()[1])
      // Still on the grade: nothing switched by itself
      expect(screen.getByTestId('map').textContent).toBe('plain')
      expect(screen.queryByTestId('markers-open')).toBeNull()
      fireEvent.click(screen.getByLabelText('Météo'))
      expect((await screen.findByTestId('markers-open')).textContent).toBe('1')
      fireEvent.click(columns()[0])
      expect(screen.getByTestId('markers-open').textContent).toBe('0')
    })

    it("selects a badge's row in the table, and keeps it when its popup closes (WEB-117)", async () => {
      renderPage()
      await findMap()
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

    it('offers nothing on a cancelled ride', async () => {
      state.ride = ride({ status: Status.CANCELLED })
      renderPage()
      await findMap()
      expect(screen.queryByLabelText('Météo')).toBeNull()
    })
  })

  it('switches group by going to its page', () => {
    renderPage()
    expect(screen.getByText('Cool · 4/12')).toBeTruthy()
    fireEvent.click(screen.getByText('Cool · 4/12'))
    expect(screen.getByRole('heading', { level: 1, name: 'Cool' })).toBeTruthy()
  })

  it('says a group the ride no longer has is gone, with a way back to the ride', () => {
    renderPage('gone')
    expect(screen.getByText("Ce groupe n'existe plus")).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Retour à la sortie' })).toBeTruthy()
  })

  describe('a ride with at most one group has no group page (WEB-79)', () => {
    it("replaces a solo ride's group URL with the ride's, query string and #meteo kept", async () => {
      state.ride = ride({ groups: [group()] })
      renderPage('g1', '?q=a#meteo')
      const probe = await screen.findByTestId('ride-page')
      expect(probe.textContent).toBe(paths.ride('np', 'sortie') + '?q=a#meteo')
    })

    it('never shows the group page meanwhile', () => {
      state.ride = ride({ groups: [group()] })
      renderPage()
      expect(screen.queryByRole('heading', { level: 1, name: 'Rapide' })).toBeNull()
      expect(screen.queryByText("Ce groupe n'existe plus")).toBeNull()
    })

    it('leaves for the ride from a group a solo ride does not have, or a ride without groups', async () => {
      state.ride = ride({ groups: [group()] })
      renderPage('gone')
      expect((await screen.findByTestId('ride-page')).textContent).toBe(paths.ride('np', 'sortie'))
      cleanup()
      state.ride = ride({ groups: [] })
      renderPage('g1')
      expect((await screen.findByTestId('ride-page')).textContent).toBe(paths.ride('np', 'sortie'))
    })

    it('still leaves when the ride, first read with two groups, comes back with one', async () => {
      const { rerender } = renderPage()
      expect(screen.getByRole('heading', { level: 1, name: 'Rapide' })).toBeTruthy()
      state.ride = ride({ groups: [group()] })
      rerender(pageTree())
      expect((await screen.findByTestId('ride-page')).textContent).toBe(paths.ride('np', 'sortie'))
    })
  })
})
