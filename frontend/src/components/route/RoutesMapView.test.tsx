import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RouteDetailDto, WeatherLegDto } from '@/api/dto'
import { MAP_PALETTE, MAP_STROKE } from '@/lib/mapColors.generated'
import { difficultyColor, multiTrackStroke } from '@/lib/mapPalette'
import { DIFFICULTY_EASY_AT, difficultyOf } from '@/lib/routeDifficulty'
import { rampColors } from '@/lib/traceLegend'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'
import { weatherLeg, windCheckpoints } from '@/test/weatherFixtures'

const state = vi.hoisted(() => ({
  sources: [] as Record<string, unknown>[],
  layers: [] as Record<string, unknown>[],
  markers: [] as Record<string, unknown>[],
  toggleTrace: undefined as ((itemId: string) => void) | undefined,
  legend: {} as Record<string, unknown>,
  profile: {} as Record<string, unknown>,
  scale: {} as Record<string, unknown>,
  toggleTracks: undefined as (() => void) | undefined,
  moved: [] as string[],
  dark: false,
}))

vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: state.dark }) }))

// The map and its layers as plain DOM: what matters is what each trace is handed.
vi.mock('react-map-gl/maplibre', () => ({
  useMap: () => ({ current: undefined }),
  Source: (props: Record<string, unknown> & { children?: React.ReactNode }) => {
    state.sources.push(props)
    return <>{props.children}</>
  },
  Layer: (props: Record<string, unknown>) => {
    state.layers.push(props)
    return null
  },
  FullscreenControl: () => null,
}))
vi.mock('./ElevationChart', () => ({
  ElevationChart: (props: Record<string, unknown>) => {
    state.profile = props
    return null
  },
}))
vi.mock('./TraceScale', () => ({
  TraceScale: (props: Record<string, unknown>) => {
    state.scale = props
    return null
  },
}))
vi.mock('../map/TraceLegend', () => ({
  TraceLegendControl: (props: Record<string, unknown>) => {
    state.legend = props
    state.toggleTrace = props.onTraceToggle as (itemId: string) => void
    return null
  },
}))
vi.mock('../map/PedalonsMap', () => ({
  PedalonsMap: ({
    children,
    ref,
  }: {
    children?: React.ReactNode
    ref?: React.RefObject<unknown>
  }) => {
    if (ref) {
      ref.current = {
        getMap: () => ({
          getLayer: (id: string) => !id.startsWith('wind-arrows-'),
          moveLayer: (id: string) => state.moved.push(id),
        }),
      }
    }
    return <div>{children}</div>
  },
}))
vi.mock('../map/HideTrackControl', () => ({
  HideTrackControl: ({ onToggle }: { onToggle: () => void }) => {
    state.toggleTracks = onToggle
    return null
  },
}))
vi.mock('../map/MapMarkers', () => ({
  StartMarker: () => null,
  EndMarker: () => null,
  HoverMarker: () => null,
  KmMarkersTracesLayer: ({ traces }: { traces: { id: string }[] }) => (
    <span data-testid="km-markers">{traces.map((trace) => trace.id).join(',')}</span>
  ),
}))
vi.mock('@/components/weather/WeatherCheckpointMarkers', () => ({
  WeatherCheckpointMarkers: (props: Record<string, unknown>) => {
    state.markers.push(props)
    return <span data-testid="weather-markers">{props.timezone as string}</span>
  },
}))

const route = (slug: string, lon: number): RouteDetailDto =>
  ({
    slug,
    name: slug,
    distance: 20_000,
    elevationGain: 100,
    tracks: [
      {
        line: {
          type: 'LineString',
          coordinates: Array.from({ length: 21 }, (_, i) => [lon, 45 + i * 0.009, 100, i * 1000]),
        },
        climbs: [],
      },
    ],
    waypoints: [],
  }) as unknown as RouteDetailDto

const ROUTES = [route('aller', 5), route('retour', 6), route('fin', 7)]
vi.mock('@/hooks/useRoutesBulk', () => ({
  useRoutesBulk: () => ({ data: { routes: ROUTES }, isLoading: false }),
}))

import { RoutesMapView } from './RoutesMapView'

const ITEMS = [
  { id: 's1', name: 'Aller', routeSlug: 'aller' },
  { id: 's2', name: 'Retour', routeSlug: 'retour' },
  { id: 's3', name: 'Fin', routeSlug: 'fin' },
]

// Northbound traces: the wind from the north in the face, from the south behind
const headAll = weatherLeg(undefined, {
  checkpoints: windCheckpoints([
    [0, 0],
    [20_000, 0],
  ]),
})
const tailAll = weatherLeg(undefined, {
  checkpoints: windCheckpoints([
    [0, 180],
    [20_000, 180],
  ]),
})

const WINDS = new Map<string, MapItemWind>([
  ['s1', { leg: headAll, timezone: 'Europe/Paris' }],
  ['s2', { leg: tailAll, timezone: 'Europe/Lisbon' }],
])

function show(winds?: ReadonlyMap<string, MapItemWind>) {
  return render(view(winds))
}

function view(winds?: ReadonlyMap<string, MapItemWind>) {
  return (
    <MantineProvider>
      <RoutesMapView
        items={ITEMS}
        teamSlug="np"
        winds={winds}
        windAttribution={
          winds ? { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' } : undefined
        }
      />
    </MantineProvider>
  )
}

/** The colours of the line source of item `id`, as the last render handed them. */
function lineColors(id: string): unknown[] {
  const source = state.sources.findLast((s) => s.id === `route-${id}`)
  const data = source?.data as GeoJSON.FeatureCollection
  return data.features.map((f) => f.properties?.color)
}
const light = (index: number) => multiTrackStroke(MAP_PALETTE.light, index).color
const linePaint = (id: string) =>
  state.layers.findLast((l) => l.id === `line-${id}`)?.paint as Record<string, unknown>

describe('RoutesMapView', () => {
  describe('km markers (WEB-145, WEB-146)', () => {
    const shown = (kmMarkers?: boolean) => {
      render(
        <MantineProvider>
          <RoutesMapView items={ITEMS} teamSlug="np" kmMarkers={kmMarkers} />
        </MantineProvider>
      )
      return screen.queryByTestId('km-markers')?.textContent ?? null
    }

    it('shows those of every trace when asked', () => {
      expect(shown(true)).toBe('s1,s2,s3')
    })

    it('not unless asked', () => {
      expect(shown()).toBeNull()
    })

    it('drops the trace ticked off in the legend', () => {
      shown(true)
      act(() => state.toggleTrace!('s2'))
      expect(screen.getByTestId('km-markers').textContent).toBe('s1,s3')
    })
  })

  beforeEach(() => {
    state.sources = []
    state.layers = []
    state.moved = []
    state.markers = []
    state.dark = false
  })
  afterEach(cleanup)

  it('draws each trace in its own colour, no forecast point, without the Météo mode', () => {
    show()
    expect(linePaint('s1')['line-color']).toBe(light(0))
    expect(linePaint('s2')['line-color']).toBe(light(1))
    expect(screen.queryAllByTestId('weather-markers')).toHaveLength(0)
    expect(state.sources.some((s) => s.id === 'routes-wind-credit')).toBe(false)
  })

  it('takes the palette of the basemap on screen, a satellite or a dark map having its own tone', () => {
    state.dark = true
    show()
    expect(linePaint('s1')['line-color']).toBe(multiTrackStroke(MAP_PALETTE.dark, 0).color)
    expect(state.layers.find((l) => l.id === 'line-s1-casing')?.paint).toMatchObject({
      'line-color': MAP_PALETTE.dark.casing,
    })
  })

  it('dashes the traces past the seventh, in the colour of the first', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({
      id: `m${i}`,
      name: `M${i}`,
      routeSlug: 'aller',
    }))
    render(
      <MantineProvider>
        <RoutesMapView items={many} teamSlug="np" />
      </MantineProvider>
    )
    expect(linePaint('m7')['line-color']).toBe(light(0))
    expect(linePaint('m7')['line-dasharray']).toBeDefined()
    expect(linePaint('m0')['line-dasharray']).toBeUndefined()
  })

  it('draws on a browser without Array.prototype.toSorted (WEB-182)', () => {
    const toSorted = Object.getOwnPropertyDescriptor(Array.prototype, 'toSorted')!
    // @ts-expect-error -- simulates Chrome < 110, where the method does not exist
    delete Array.prototype.toSorted
    try {
      show()
      expect(linePaint('s1')['line-color']).toBe(light(0))
    } finally {
      Object.defineProperty(Array.prototype, 'toSorted', toSorted)
    }
  })

  it("draws each trace's chevrons on its line's own source, cut once", () => {
    show()
    expect(state.sources.some((s) => String(s.id).startsWith('route-arrows-'))).toBe(false)
    expect(state.layers.some((l) => l.id === 'arrows-s1')).toBe(true)
  })

  // WEB-130: under the 3D terrain a paint change alone never reaches the screen
  it('moves the lit trace above the others, which also repaints it under the terrain', () => {
    const lit = (highlightedItemId: string) => (
      <MantineProvider>
        <RoutesMapView items={ITEMS} teamSlug="np" highlightedItemId={highlightedItemId} />
      </MantineProvider>
    )
    const { rerender } = render(lit('s2'))
    expect(state.moved).toEqual(['line-s2-casing', 'line-s2', 'arrows-s2'])

    state.moved = []
    rerender(lit('s3'))
    expect(state.moved).toEqual(['line-s3-casing', 'line-s3', 'arrows-s3'])

    state.moved = []
    rerender(lit('s3'))
    expect(state.moved).toEqual([])
  })

  // WEB-130: the first trace is lit from the start, so hovering it changes nothing afterwards
  it('mounts the lit trace last, so it starts above the others', () => {
    show()
    expect(
      state.layers
        .filter((l) => String(l.id).startsWith('line-') && !String(l.id).endsWith('-casing'))
        .map((l) => l.id)
    ).toEqual(['line-s2', 'line-s3', 'line-s1'])
  })

  it('stays on the last hovered trace once nothing is hovered', () => {
    const lit = (highlightedItemId: string | null) => (
      <MantineProvider>
        <RoutesMapView items={ITEMS} teamSlug="np" highlightedItemId={highlightedItemId} />
      </MantineProvider>
    )
    const { rerender } = render(lit('s2'))
    rerender(lit(null))
    expect(linePaint('s2')['line-width']).toBe(MAP_STROKE.trackSelected.width)
    expect(linePaint('s1')['line-width']).toBe(MAP_STROKE.track.width)
  })

  it('goes back to the first trace when the last hovered one is unticked', () => {
    const lit = (highlightedItemId: string | null) => (
      <MantineProvider>
        <RoutesMapView items={ITEMS} teamSlug="np" highlightedItemId={highlightedItemId} />
      </MantineProvider>
    )
    const { rerender } = render(lit('s2'))
    rerender(lit(null))
    act(() => state.toggleTrace!('s2'))
    expect(linePaint('s1')['line-width']).toBe(MAP_STROKE.trackSelected.width)
  })

  // WEB-130: the texture is drawn once, so a fade would stay frozen at its first frames
  it('does not fade the highlight', () => {
    show()
    expect(linePaint('s1')).toMatchObject({
      'line-width-transition': { duration: 0 },
      'line-opacity-transition': { duration: 0 },
    })
  })

  describe('in the Météo mode (a trip overview, WEB-118)', () => {
    it('colours every stage by its own wind, a stage without a forecast in the default colour', () => {
      show(WINDS)
      expect(linePaint('s1')['line-color']).toEqual(['get', 'color'])
      const [head] = lineColors('s1')
      const [tail] = lineColors('s2')
      expect(head).not.toBe(tail)
      expect(lineColors('s1').every((c) => c === head)).toBe(true)
      expect(lineColors('s3')).toEqual([MAP_PALETTE.light.slope.neutral])
      // The chevrons keep the whole tracks, on a source of their own
      expect(state.sources.findLast((s) => s.id === 'route-arrows-s1')?.data).toBeDefined()
      expect(state.layers.some((l) => l.id === 'wind-arrows-s1')).toBe(true)
    })

    it("puts the badges of every stage with a forecast, each in its stage's zone", () => {
      show(WINDS)
      const badges = screen.getAllByTestId('weather-markers')
      expect(badges.map((b) => b.textContent)).toEqual(['Europe/Paris', 'Europe/Lisbon'])
      expect(state.markers.map((m) => m.leg as WeatherLegDto)).toEqual([headAll, tailAll])
      // Each on its own stage's tracks
      expect(state.markers[0].tracks).toBe(ROUTES[0].tracks)
      expect(state.markers[1].tracks).toBe(ROUTES[1].tracks)
    })

    it('keeps one popup open over the whole map', () => {
      show(WINDS)
      const last = () => state.markers.slice(-2)
      expect(last().map((m) => m.openIndex)).toEqual([null, null])
      act(() => (last()[0].onOpenChange as (i: number | null) => void)(1))
      expect(last().map((m) => m.openIndex)).toEqual([1, null])
      act(() => (last()[1].onOpenChange as (i: number | null) => void)(0))
      expect(last().map((m) => m.openIndex)).toEqual([null, 0])
      // A stage's popup closing never closes another's
      act(() => (last()[0].onOpenChange as (i: number | null) => void)(null))
      expect(last().map((m) => m.openIndex)).toEqual([null, 0])
    })

    it("names each stage on its badges, a multi-day trip's stages told apart", () => {
      show(WINDS)
      expect(state.markers.slice(-2).map((m) => m.context)).toEqual(['Aller', 'Retour'])
    })

    it('never reopens a popup by itself once the Météo mode was left', () => {
      const { rerender } = show(WINDS)
      const last = () => state.markers.slice(-2)
      act(() => (last()[0].onOpenChange as (i: number | null) => void)(1))
      expect(last().map((m) => m.openIndex)).toEqual([1, null])
      rerender(view())
      rerender(view(WINDS))
      expect(last().map((m) => m.openIndex)).toEqual([null, null])
    })

    it('never reopens a popup by itself once its trace, or every trace, was hidden', () => {
      show(WINDS)
      const last = () => state.markers.slice(-2)
      const open = () => act(() => (last()[0].onOpenChange as (i: number | null) => void)(1))
      open()
      act(() => state.toggleTrace!('s1'))
      expect(state.markers.at(-1)?.leg).toBe(tailAll)
      act(() => state.toggleTrace!('s1'))
      expect(last().map((m) => m.openIndex)).toEqual([null, null])
      open()
      act(() => state.toggleTracks!())
      act(() => state.toggleTracks!())
      expect(last().map((m) => m.openIndex)).toEqual([null, null])
    })

    it("owes the forecast's credit on the map", () => {
      show(WINDS)
      const credit = state.sources.findLast((s) => s.id === 'routes-wind-credit')
      expect(credit?.attribution).toContain('Open-Meteo.com')
    })
  })

  describe('legend and profile (WEB-283)', () => {
    const swatches = () => (state.legend.traces as { swatch: string }[]).map((o) => o.swatch)
    const windLegend = { mode: 'wind' as const, leg: headAll }
    const lit = (
      id: string,
      winds?: ReadonlyMap<string, MapItemWind>,
      windColoring?: 'wind' | 'difficulty'
    ) =>
      render(
        <MantineProvider>
          <RoutesMapView
            items={ITEMS}
            teamSlug="np"
            highlightedItemId={id}
            winds={winds}
            windColoring={windColoring}
            windLegend={windLegend}
            forecasts={WINDS}
          />
        </MantineProvider>
      )

    it('names every trace with its length, in its colour, and no ramp', () => {
      lit('s1')
      expect(state.legend.traces).toMatchObject([
        { id: 's1', label: 'Aller', distance: 20_000, swatch: light(0), visible: true },
        { id: 's2', label: 'Retour', swatch: light(1) },
        { id: 's3', label: 'Fin', swatch: light(2) },
      ])
      expect(state.legend.content).toBeUndefined()
    })

    it("follows the lines in the Météo mode: the wind's ramp, or the neutral colour", () => {
      lit('s1', WINDS)
      expect(swatches()[0]).toContain('linear-gradient')
      expect(swatches()[1]).toBe(swatches()[0])
      expect(swatches()[2]).toBe(MAP_PALETTE.light.slope.neutral)
      expect(state.legend.content).toBe(windLegend)
    })

    it('lists nothing for a single trace', () => {
      render(
        <MantineProvider>
          <RoutesMapView items={ITEMS.slice(0, 1)} teamSlug="np" />
        </MantineProvider>
      )
      expect(state.legend.traces).toBeUndefined()
    })

    it('colours the profile by the grade, the forecast only said in its tooltip', () => {
      lit('s1')
      expect(state.profile.colorBy).toBeUndefined()
      expect(state.profile.wind).toBeUndefined()
      expect(state.profile.forecastWinds).toHaveLength(21)
      expect(state.scale.content).toEqual({ mode: 'grade' })
    })

    it('adds the wind under it in the Météo mode, on a trace that has a forecast', () => {
      lit('s2', WINDS)
      expect(state.profile.wind).toBeDefined()
      expect(state.scale.content).toEqual({ mode: 'wind', leg: tailAll })
      cleanup()
      lit('s3', WINDS)
      expect(state.profile.wind).toBeUndefined()
      expect(state.scale.content).toEqual({ mode: 'grade' })
    })

    it('follows the lines in the Difficulté mode, profile and scale included (WEB-247)', () => {
      const color = (alignment: number) =>
        difficultyColor(
          MAP_PALETTE.light,
          difficultyOf(0, { alignment, speed: 30 }),
          DIFFICULTY_EASY_AT
        )
      lit('s2', WINDS, 'difficulty')
      // Flat traces: into the wind, then with it behind
      expect(new Set(lineColors('s1'))).toEqual(new Set([color(-1)]))
      expect(new Set(lineColors('s2'))).toEqual(new Set([color(1)]))
      expect(lineColors('s3')).toEqual([MAP_PALETTE.light.slope.neutral])
      const ramp = `linear-gradient(90deg, ${rampColors('difficulty', MAP_PALETTE.light).join(', ')})`
      expect(swatches()).toEqual([ramp, ramp, MAP_PALETTE.light.slope.neutral])
      // The profile wears the difficulty, every point of the lit trace
      const wind = state.profile.wind as { pointColors?: string[] }
      expect(wind.pointColors).toEqual(Array.from({ length: 21 }, () => color(1)))
      expect(state.scale.content).toEqual({ mode: 'difficulty', leg: tailAll })
      cleanup()
      lit('s3', WINDS, 'difficulty')
      expect(state.profile.wind).toBeUndefined()
      expect(state.scale.content).toEqual({ mode: 'grade' })
    })
  })

  // docs/LEDGER_*.md WEB-157: the class that sizes the profile and lifts the bottom line
  describe('bottom inset under the profile (WEB-157)', () => {
    const wrapper = (container: HTMLElement) => container.querySelector('.map-stack')!

    it('is set on the map wrapper while the profile is drawn', () => {
      const { container } = show()
      expect(wrapper(container).classList.contains('routes-map--profile')).toBe(true)
      expect(container.querySelector('.routes-map-profile')).not.toBeNull()
    })

    it('goes with the profile, once every trace is unticked', () => {
      const { container } = show()
      act(() => ITEMS.forEach((item) => state.toggleTrace!(item.id)))
      expect(container.querySelector('.routes-map-profile')).toBeNull()
      expect(wrapper(container).classList.contains('routes-map--profile')).toBe(false)
    })
  })
})
