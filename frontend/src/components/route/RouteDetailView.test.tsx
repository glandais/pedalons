import type { TraceLegendContent } from '@/lib/traceLegend'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { stubOnScreen } from '@/test/onScreen'
import type { RouteDetailDto } from '@/api/dto'
import { weatherLeg } from '@/test/weatherFixtures'
import { withMapColor } from '@/hooks/filters/mapColorFilters'
import type { ColorByOption } from './ColorByControl'

vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({ map: {} as Record<string, unknown> }))
vi.mock('./RouteMapView', async () => {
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
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('@/hooks/useGpsConnections', () => ({
  useGpsConnections: () => ({ connectedServices: [], uploadRoute: () => {}, isUploading: false }),
}))

vi.mock('@/api/endpoints/routes/routes', () => ({
  useGetRoutesBulk: () => ({ data: undefined, isLoading: false }),
}))

import { RouteDetailView } from './RouteDetailView'

// The map mounts once on screen (`DeferredMap`, WEB-96)
beforeEach(stubOnScreen)

const ROUTE = {
  slug: 'aller',
  name: 'Aller',
  distance: 50_000,
  elevationGain: 300,
  elevationLoss: 300,
  visibility: 'PUBLIC',
  createdAt: '2026-10-01T00:00:00Z',
  media: { markdown: '', assets: {} },
  tags: [],
  waypoints: [],
  tracks: [
    {
      line: {
        type: 'LineString',
        coordinates: [
          [5, 45, 100, 0],
          [5, 45.45, 100, 50_000],
        ],
      },
      climbs: [],
    },
  ],
} as unknown as RouteDetailDto

const stageMap = (colorBy: ColorByOption) =>
  withMapColor('/equipes/np/voyages/v/etapes/e/carte', colorBy)

/** Rendered with its map, whose chunk is lazy (WEB-96). */
async function show(props: Partial<Parameters<typeof RouteDetailView>[0]> = {}) {
  const view = render(
    <MantineProvider>
      <MemoryRouter>
        <RouteDetailView route={ROUTE} showInfo={false} fullscreenPath={stageMap} {...props} />
      </MemoryRouter>
    </MantineProvider>
  )
  await screen.findByTestId('route-map')
  return view
}

describe('RouteDetailView — what a page sets above the climbs (WEB-143)', () => {
  afterEach(cleanup)

  it('stands under the map and just before the climbs', async () => {
    const climb = {
      startDistance: 0,
      endDistance: 1000,
      elevationGain: 80,
      averageGradient: 8,
      maxGradient: 10,
    }
    await show({
      route: { ...ROUTE, tracks: [{ ...ROUTE.tracks[0], climbs: [climb] }] } as RouteDetailDto,
      beforeClimbs: <div data-testid="forecast" />,
    })
    const forecast = screen.getByTestId('forecast')
    const climbs = screen.getByRole('heading', { level: 2 })
    const follows = (a: Element, b: Element) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(screen.getByTestId('route-map'), forecast)).toBe(true)
    expect(follows(forecast, climbs)).toBe(true)
  })
})

describe('RouteDetailView — a stage’s Météo mode (WEB-118)', () => {
  beforeEach(() => {
    state.map = {}
  })
  afterEach(cleanup)

  it('offers no mode switch without a forecast nor a surface, its map plain', async () => {
    await show()
    expect(screen.queryByTestId('route-color-by')).toBeNull()
    expect(state.map.fullscreenPath).toBe(stageMap('grade'))
    expect(state.map.lineColorAt).toBeUndefined()
    expect(state.map.kmMarkers).toBe(true)
  })

  it('keeps a plain fullscreen path as is (the route sheet)', async () => {
    await show({ fullscreenPath: '/carte' })
    expect(state.map.fullscreenPath).toBe('/carte')
  })

  it('offers « Pente | Météo » with a forecast, the grade by default', async () => {
    await show({ windLeg: weatherLeg(undefined), timezone: 'Europe/Lisbon' })
    expect(screen.getByLabelText('Météo')).toBeTruthy()
    expect(state.map.colorBy).toBe('grade')
    expect(state.map.overlays).toBeUndefined()
  })

  it('colours the line by the wind, puts the badges, and opens its fullscreen map in that mode', async () => {
    await show({
      windLeg: weatherLeg(undefined),
      windAttribution: { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' },
      timezone: 'Europe/Lisbon',
    })
    fireEvent.click(screen.getByLabelText('Météo'))
    expect(state.map.lineColorAt).toBeTypeOf('function')
    // The profile stays on the grade
    expect(state.map.colorBy).toBe('grade')
    expect(state.map.kmMarkers).toBe(false)
    expect(state.map.overlays).toBeTruthy()
    expect(state.map.lineAttribution).toContain('Open-Meteo.com')
    expect(state.map.fullscreenPath).toBe(stageMap('wind'))
    const legend = screen.getByTestId('trace-legend').textContent ?? ''
    // The stage's own wording of the default speed
    expect(legend).toContain("l'étape n'en indique pas")
  })

  it('falls back on the grade when the forecast goes', async () => {
    const { rerender } = await show({ windLeg: weatherLeg(undefined) })
    fireEvent.click(screen.getByLabelText('Météo'))
    rerender(
      <MantineProvider>
        <MemoryRouter>
          <RouteDetailView route={ROUTE} showInfo={false} fullscreenPath={stageMap} />
        </MemoryRouter>
      </MantineProvider>
    )
    expect(state.map.lineColorAt).toBeUndefined()
    expect(state.map.fullscreenPath).toBe(stageMap('grade'))
    expect(screen.queryByTestId('trace-legend')).toBeNull()
  })
})

describe('RouteDetailView — the climbs (WEB-339)', () => {
  const climb = (startDistance: number, endDistance: number, name?: string) => ({
    startDistance,
    endDistance,
    elevationGain: 300,
    averageGradient: 6,
    maxGradient: 9,
    category: 'CAT2',
    name,
    parts: [{ startDistance, endDistance, grade: 6, elevationGain: 300 }],
  })
  const WITH_CLIMBS = {
    ...ROUTE,
    tracks: [
      {
        line: {
          type: 'LineString',
          coordinates: Array.from({ length: 11 }, (_, i) => [
            5,
            45 + i / 100,
            100 + i * 20,
            i * 5000,
          ]),
        },
        climbs: [climb(5_000, 10_000, 'Col A'), climb(25_000, 30_000)],
      },
    ],
  } as unknown as RouteDetailDto

  /** A window wide enough for the column, or a phone. */
  const wide = (on: boolean) =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: on && query.includes('min-width: 62em'),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    )

  const Search = () => <span data-testid="search">{useLocation().search}</span>
  async function showAt(url: string) {
    render(
      <MantineProvider>
        <MemoryRouter initialEntries={[url]}>
          <RouteDetailView route={WITH_CLIMBS} fullscreenPath="/carte" />
          <Search />
        </MemoryRouter>
      </MantineProvider>
    )
    await screen.findByTestId('route-map')
  }

  beforeEach(() => {
    state.map = {}
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  const layer = () =>
    state.map.climbLayer as {
      refs: unknown[]
      visible: boolean
      open: number | null
      onOpen: (n: number) => void
      onToggle: (v: boolean) => void
    }

  it('keeps the layer off by default, and the list opening nothing', async () => {
    wide(true)
    await showAt('/')
    expect(layer().visible).toBe(false)
    expect(layer().open).toBeNull()
    expect(screen.getAllByTestId('route-climb-row')).toHaveLength(2)
    expect(screen.queryByTestId('climb-panel')).toBeNull()
  })

  it('opens the detail in a column on a computer from a row, in the URL, zooming on the climb', async () => {
    wide(true)
    await showAt('/')
    fireEvent.click(screen.getAllByTestId('route-climb-row')[0])
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    expect(screen.getByTestId('search').textContent).toBe('?montee=1')
    expect(layer().open).toBe(1)
    // 5 % of the climb (5 to 10 km), at least 300 m, on each side of it
    expect(state.map.focus).toEqual({ min: 4_700, max: 10_300, trackIndex: 0 })
    fireEvent.click(screen.getAllByTestId('route-climb-row')[1])
    expect(screen.getByTestId('search').textContent).toBe('?montee=2')
  })

  it('goes back to the list: the parameter and the zoom gone, the row focused', async () => {
    wide(true)
    await showAt('/?color=grade')
    fireEvent.click(screen.getAllByTestId('route-climb-row')[0])
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    fireEvent.click(screen.getByTestId('climb-back'))
    expect(screen.queryByTestId('climb-detail')).toBeNull()
    expect(screen.getByTestId('search').textContent).not.toContain('montee')
    expect(state.map.focus).toBeNull()
    // The row is looked for on the next frame, the list being mounted again by then
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getAllByTestId('route-climb-row')[0])
    )
  })

  it('leaves the focus on the row it is on when the detail came from the map', async () => {
    wide(true)
    await showAt('/')
    const row = screen.getAllByTestId('route-climb-row')[0]
    row.focus()
    act(() => layer().onOpen(1))
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    fireEvent.click(screen.getByTestId('climb-back'))
    expect(screen.queryByTestId('climb-detail')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(row))
  })

  it('opens on the climb the address names, and ignores a number the route has not', async () => {
    wide(true)
    await showAt('/?montee=2')
    expect(layer().open).toBe(2)
    expect(screen.getByTestId('climb-detail')).toBeTruthy()
    cleanup()
    await showAt('/?montee=9')
    expect(layer().open).toBeNull()
    expect(screen.queryByTestId('climb-detail')).toBeNull()
  })

  it('opens the detail from the map, and switches the layer from its legend', async () => {
    wide(true)
    await showAt('/')
    act(() => layer().onToggle(true))
    expect(layer().visible).toBe(true)
    act(() => layer().onOpen(2))
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    expect(screen.getByTestId('search').textContent).toBe('?montee=2')
  })

  it('opens a sheet over the page on a phone, the map left whole', async () => {
    wide(false)
    await showAt('/')
    fireEvent.click(screen.getAllByTestId('route-climb-row')[0])
    expect(await screen.findByTestId('climb-detail')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(state.map.focus).toBeNull()
  })
})
