import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RouteDetailDto, WeatherLegDto } from '@/api/dto'
import { MAP_PALETTE, MAP_STROKE } from '@/lib/mapColors.generated'
import { difficultyColor, multiTrackStroke } from '@/lib/mapPalette'
import { DIFFICULTY_EASY_AT, difficultyOf } from '@/lib/routeDifficulty'
import { rampColors } from '@/lib/traceLegend'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'
import type { ClimbRef } from '@/lib/climbSections'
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
  // WEB-310: what the chosen group's map is handed and does
  map: {} as Record<string, unknown>,
  mounts: 0,
  // The layers and sources taken off the map, by id (WEB-380)
  removed: [] as unknown[],
  // The points the km markers are measured on, one list per trace (WEB-81)
  kmCoords: [] as number[][][],
  fitted: [] as unknown[][],
  resets: 0,
  waypointLayer: {} as Record<string, unknown>,
  climbLayer: {} as Record<string, unknown>,
}))

vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: state.dark }) }))

// The map and its layers as plain DOM: what matters is what each trace is handed.
vi.mock('react-map-gl/maplibre', async () => {
  const { useEffect } = await import('react')
  const useRemoval = (id: unknown) =>
    useEffect(
      () => () => {
        state.removed.push(id)
      },
      [id]
    )
  return {
    useMap: () => ({ current: undefined }),
    Source: (props: Record<string, unknown> & { children?: React.ReactNode }) => {
      state.sources.push(props)
      useRemoval(props.id)
      return <>{props.children}</>
    },
    Layer: (props: Record<string, unknown>) => {
      state.layers.push(props)
      useRemoval(props.id)
      return null
    },
    FullscreenControl: () => null,
  }
})
vi.mock('./ElevationChart', async () => {
  const { useImperativeHandle } = await import('react')
  return {
    // Like the real one: a handle through `ref`, which the page calls to forget a zoomed interval
    ElevationChart: (props: Record<string, unknown>) => {
      state.profile = props
      useImperativeHandle(props.ref as React.Ref<unknown>, () => ({
        resetXRange: () => state.resets++,
      }))
      return null
    },
  }
})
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
vi.mock('../map/PedalonsMap', async () => {
  const { useEffect } = await import('react')
  return {
    PedalonsMap: ({
      children,
      ref,
      ...props
    }: {
      children?: React.ReactNode
      ref?: React.RefObject<unknown>
    }) => {
      state.map = props
      // The instance a chosen group's map keeps from « Tous » to every group (WEB-310)
      useEffect(() => {
        state.mounts++
      }, [])
      if (ref) {
        ref.current = {
          getMap: () => ({
            getLayer: () => true,
            moveLayer: (id: string) => state.moved.push(id),
          }),
          fitBounds: (...args: unknown[]) => state.fitted.push(args),
        }
      }
      return <div>{children}</div>
    },
  }
})
// The climbs' halos and badges are ClimbLayer's own test: here, what it is handed (WEB-340)
vi.mock('./climbs/ClimbLayer', () => ({
  ClimbLayer: (props: Record<string, unknown>) => {
    state.climbLayer = props
    return <span data-testid="climb-layer" />
  },
}))
vi.mock('../map/HideTrackControl', () => ({
  HideTrackControl: ({ onToggle }: { onToggle: () => void }) => {
    state.toggleTracks = onToggle
    return null
  },
}))
vi.mock('../map/WaypointLayer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../map/WaypointLayer')>()),
  WaypointLayer: (props: Record<string, unknown>) => {
    state.waypointLayer = props
    return <span data-testid="waypoint-layer" />
  },
}))
vi.mock('../map/MapControl', () => ({
  MapControlGroup: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  MapControlButton: ({ to }: { to: string }) => <a data-testid="fullscreen-link" href={to} />,
}))
vi.mock('../map/MapMarkers', () => ({
  StartMarker: () => null,
  EndMarker: () => null,
  HoverMarker: () => null,
  KmMarkersTracesLayer: ({ traces }: { traces: { id: string; coords: number[][] }[] }) => {
    state.kmCoords = traces.map((trace) => trace.coords)
    return <span data-testid="km-markers">{traces.map((trace) => trace.id).join(',')}</span>
  },
}))
vi.mock('@/components/weather/WeatherCheckpointMarkers', () => ({
  WeatherCheckpointMarkers: (props: Record<string, unknown>) => {
    state.markers.push(props)
    return <span data-testid="weather-markers">{props.timezone as string}</span>
  },
}))

const WAYPOINT = { name: 'Col', geometry: { type: 'Point', coordinates: [5, 45.05] } }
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
    waypoints: slug === 'aller' ? [WAYPOINT] : [],
  }) as unknown as RouteDetailDto

const ROUTES = [route('aller', 5), route('retour', 6), route('fin', 7)]
vi.mock('@/hooks/useRoutesBulk', () => ({
  useRoutesBulk: () => ({ data: { routes: ROUTES }, isLoading: false }),
}))

import { RoutesMapView, type ChosenTrace } from './RoutesMapView'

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

    it('measures the second track of a GPX after the first (WEB-81)', () => {
      const single = ROUTES[0]
      ROUTES[0] = { ...single, distance: 40_000, tracks: [single.tracks[0], single.tracks[0]] }
      try {
        shown(true)
        const distances = state.kmCoords[0].map((point) => point[3])
        expect([distances[20], distances[21], distances[41]]).toEqual([20_000, 20_000, 40_000])
      } finally {
        ROUTES[0] = single
      }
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

  it("draws each trace's chevrons on a source of their own", () => {
    show()
    expect(state.sources.some((s) => s.id === 'route-arrows-s1')).toBe(true)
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
      expect(state.layers.some((l) => l.id === 'arrows-s1')).toBe(true)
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

  // docs/LEDGER_*.md WEB-310: a group chosen on a ride's page, on the very map of « Tous »
  describe('a chosen group (WEB-310)', () => {
    const neutral = (tone: 'light' | 'dark' = 'light') => MAP_PALETTE[tone].slope.neutral
    const chosenOn = (itemId: string | null, extra: Partial<ChosenTrace> = {}): ChosenTrace => ({
      itemId,
      colorBy: 'grade',
      kmMarkers: true,
      ...extra,
    })
    const tree = (chosen?: ChosenTrace, props: { highlightedItemId?: string | null } = {}) => (
      <MantineProvider>
        <RoutesMapView items={ITEMS} teamSlug="np" chosen={chosen} forecasts={WINDS} {...props} />
      </MantineProvider>
    )
    const layerOf = (id: string) => state.layers.findLast((l) => l.id === id)
    const redLine: ChosenTrace['lineColorAt'] = () => '#123456'

    beforeEach(() => {
      state.mounts = 0
      state.fitted = []
      state.resets = 0
      state.map = {}
      state.waypointLayer = {}
    })

    it('draws the chosen trace in segments of its own colour, the others in the neutral one', () => {
      render(tree(chosenOn('s2', { lineColorAt: redLine })))
      expect(linePaint('s2')['line-color']).toEqual(['get', 'color'])
      expect(new Set(lineColors('s2'))).toEqual(new Set(['#123456']))
      for (const id of ['s1', 's3']) {
        expect(linePaint(id)['line-color']).toBe(neutral())
        expect(linePaint(id)['line-dasharray']).toBeUndefined()
        expect(layerOf(`line-${id}-dashed`)).toBeUndefined()
      }
      cleanup()
      state.dark = true
      render(tree(chosenOn('s2')))
      expect(linePaint('s1')['line-color']).toBe(neutral('dark'))
    })

    it('draws the chevrons of the chosen trace on a source of their own, as in the Météo mode', () => {
      render(tree(chosenOn('s2')))
      expect(state.sources.some((s) => s.id === 'route-arrows-s2')).toBe(true)
      expect(layerOf('arrows-s2')).toBeDefined()
      expect(layerOf('arrows-s1')).toBeDefined()
    })

    // A symbol layer removed from a source that stays, then added back, makes MapLibre throw
    it('never takes the chevrons off the map, from « Tous » to a group and back (WEB-380)', () => {
      const { rerender } = render(tree())
      state.removed = []
      for (const chosen of [chosenOn('s2'), chosenOn('s1'), undefined]) {
        rerender(chosen ? tree(chosen) : tree())
      }
      // The chosen trace's dashed layer does go: removals are seen here
      expect(state.removed).toContain('line-s2-dashed')
      expect(state.removed.filter((id) => String(id).includes('arrows'))).toEqual([])
    })

    it('dashes the stretches of an unknown surface on a layer that exists from the choice', () => {
      render(tree(chosenOn('s2')))
      expect(layerOf('line-s2-dashed')).toBeDefined()
      cleanup()
      const dashedAfter5 = Object.assign(() => '#123456', {
        dashedAt: (_track: number, point: number) => point >= 5,
      })
      render(tree(chosenOn('s2', { lineColorAt: dashedAfter5 })))
      const source = state.sources.findLast((s) => s.id === 'route-s2')!
      const features = (source.data as GeoJSON.FeatureCollection).features
      expect(features.map((f) => f.properties?.dashed)).toEqual([false, true])
      expect(layerOf('line-s2-dashed')?.filter).toEqual(['==', ['get', 'dashed'], true])
      expect(layerOf('line-s2')?.filter).toEqual(['!', ['==', ['get', 'dashed'], true]])
    })

    it("shows the chosen trace's profile, whatever is hovered or selected", () => {
      render(
        tree(chosenOn('s1', { forecastWinds: [undefined], colorBy: 'grade' }), {
          highlightedItemId: 's3',
        })
      )
      expect((state.profile.route as RouteDetailDto).slug).toBe('aller')
      expect(state.profile.forecastWinds).toEqual([undefined])
      expect(state.profile.colorBy).toBe('grade')
      // The waypoints stay on it, there is a layer for them
      expect((state.profile.route as RouteDetailDto).waypoints).toHaveLength(1)
      expect(linePaint('s3')['line-color']).toBe(neutral())
    })

    it('has no profile for a group without a route: every trace neutral', () => {
      const { container } = render(tree(chosenOn(null)))
      expect(container.querySelector('.routes-map-profile')).toBeNull()
      for (const id of ['s1', 's2', 's3']) expect(linePaint(id)['line-color']).toBe(neutral())
      expect(state.legend.content).toBeUndefined()
      expect(state.legend.traces).toHaveLength(3)
      expect(state.map.interactiveLayerIds).toEqual([])
    })

    it("says the mode in the legend and the scale: the grade, the surface, the caller's", () => {
      render(tree(chosenOn('s2')))
      expect(state.legend.content).toEqual({ mode: 'grade' })
      expect(state.scale.content).toEqual({ mode: 'grade' })
      cleanup()
      const windLegend = { mode: 'wind' as const, leg: tailAll }
      render(tree(chosenOn('s2', { windLegend })))
      expect(state.legend.content).toBe(windLegend)
      expect(state.scale.content).toBe(windLegend)
    })

    it('lists the other traces only, hidden at first, and cannot hide the chosen one', () => {
      render(tree(chosenOn('s2')))
      expect(state.legend.traces).toMatchObject([
        { id: 's1', swatch: neutral(), dashed: false, visible: false },
        { id: 's3', swatch: neutral(), visible: false },
      ])
      expect(layerOf('line-s1')?.layout).toMatchObject({ visibility: 'none' })
      act(() => state.toggleTrace!('s2'))
      expect(layerOf('line-s2')?.layout).toMatchObject({ visibility: 'visible' })
      act(() => state.toggleTrace!('s1'))
      expect(layerOf('line-s1')?.layout).toMatchObject({ visibility: 'visible' })
      expect(layerOf('line-s3')?.layout).toMatchObject({ visibility: 'none' })
    })

    it('hides the others again on another group, and shows every trace back on « Tous »', () => {
      const { rerender } = render(tree(chosenOn('s2')))
      act(() => state.toggleTrace!('s1'))
      expect(layerOf('line-s1')?.layout).toMatchObject({ visibility: 'visible' })
      rerender(tree(chosenOn('s3')))
      expect(layerOf('line-s1')?.layout).toMatchObject({ visibility: 'none' })
      expect(layerOf('line-s2')?.layout).toMatchObject({ visibility: 'none' })
      rerender(tree())
      for (const id of ['s1', 's2', 's3'])
        expect(layerOf(`line-${id}`)?.layout).toMatchObject({ visibility: 'visible' })
    })

    it('hides nothing for a group without route', () => {
      render(tree(chosenOn(null)))
      for (const id of ['s1', 's2', 's3'])
        expect(layerOf(`line-${id}`)?.layout).toMatchObject({ visibility: 'visible' })
    })

    it('names the chosen trace after its group, only beside others', () => {
      render(tree(chosenOn('s2', { label: 'Groupe B' })))
      expect(state.legend.subject).toMatchObject({ label: 'Groupe B' })
      cleanup()
      render(tree(undefined))
      expect(state.legend.subject).toBeUndefined()
    })

    it('lists no trace when it is the only one', () => {
      render(
        <MantineProvider>
          <RoutesMapView items={ITEMS.slice(0, 1)} teamSlug="np" chosen={chosenOn('s1')} />
        </MantineProvider>
      )
      expect(state.legend.traces).toBeUndefined()
    })

    it("counts the km of the chosen trace alone, only when asked, and says its forecast's credit", () => {
      render(tree(chosenOn('s2')))
      expect(screen.getByTestId('km-markers').textContent).toBe('s2')
      expect(state.sources.some((s) => s.id === 'routes-wind-credit')).toBe(false)
      cleanup()
      render(tree(chosenOn('s2', { kmMarkers: false, lineAttribution: '<a>Open-Meteo</a>' })))
      expect(screen.queryByTestId('km-markers')).toBeNull()
      expect(state.sources.findLast((s) => s.id === 'routes-wind-credit')?.attribution).toBe(
        '<a>Open-Meteo</a>'
      )
    })

    it("draws the group's own points above the markers", () => {
      render(tree(chosenOn('s2', { overlays: <span data-testid="overlay" /> })))
      expect(screen.getByTestId('overlay')).toBeTruthy()
    })

    it('makes only the waypoints pickable, and picks one on a click', () => {
      const picked = vi.fn()
      render(tree(chosenOn('s1', { onWaypointSelectionChange: picked })))
      expect(state.map.interactiveLayerIds).toEqual(['route-waypoints-hit'])
      expect(state.waypointLayer.waypoints).toEqual([WAYPOINT])
      const click = state.map.onClick as (event: unknown) => void
      click({ features: [{ id: 0 }] })
      expect(picked).toHaveBeenLastCalledWith({ waypoint: WAYPOINT, from: 'map' })
      click({ features: [] })
      expect(picked).toHaveBeenLastCalledWith(null)
      // A click on a trace picks nothing: the choice is the page's bar
      expect(state.map.onMouseEnter).toBeTypeOf('function')
    })

    describe('its climbs (WEB-340)', () => {
      const REF = {
        number: 1,
        trackIndex: 0,
        offset: 0,
        climb: { startDistance: 1000, endDistance: 3000 },
      } as unknown as ClimbRef
      const climbLayer = (): NonNullable<ChosenTrace['climbLayer']> => ({
        refs: [REF],
        visible: false,
        open: null,
        onOpen: vi.fn(),
        onToggle: vi.fn(),
      })
      const layersOption = () => (state.legend.layers as { id: string }[] | undefined)?.[0]?.id

      it('offers the layer in the legend of the chosen child, never on « Tous »', () => {
        render(tree(undefined))
        expect(state.legend.layers).toBeUndefined()
        cleanup()
        render(tree(chosenOn('s1', { climbLayer: climbLayer() })))
        expect(layersOption()).toBe('climbs')
        expect(screen.getByTestId('climb-layer')).toBeTruthy()
        expect(state.climbLayer.beforeId).toBe('line-s1-casing')
      })

      it('offers nothing for a child without route, or a route without climb', () => {
        render(tree(chosenOn(null, { climbLayer: climbLayer() })))
        expect(state.legend.layers).toBeUndefined()
        expect(screen.queryByTestId('climb-layer')).toBeNull()
        cleanup()
        render(tree(chosenOn('s1', { climbLayer: { ...climbLayer(), refs: [] } })))
        expect(state.legend.layers).toBeUndefined()
      })

      it('keeps the halos right under the chosen casing after a change of child', () => {
        const { rerender } = render(tree(chosenOn('s1', { climbLayer: climbLayer() })))
        state.moved = []
        rerender(tree(chosenOn('s2', { climbLayer: climbLayer() })))
        expect(state.climbLayer.beforeId).toBe('line-s2-casing')
        // The halos go up first, then the casing over them, then the line
        expect(state.moved.slice(0, 4)).toEqual([
          'route-climbs',
          'route-climbs-selected',
          'line-s2-casing',
          'line-s2',
        ])
      })

      it('queries no climb layer while the traces are hidden, nor for a route without climb', () => {
        render(tree(chosenOn('s1', { climbLayer: { ...climbLayer(), refs: [] } })))
        expect(state.map.interactiveLayerIds).toEqual(['route-waypoints-hit'])
        expect(screen.queryByTestId('climb-layer')).toBeNull()
      })

      it('makes the climbs pickable, a waypoint winning over a climb under it', () => {
        const layer = climbLayer()
        const picked = vi.fn()
        render(tree(chosenOn('s1', { climbLayer: layer, onWaypointSelectionChange: picked })))
        expect(state.map.interactiveLayerIds).toEqual([
          'route-waypoints-hit',
          'route-climbs',
          'route-climbs-selected',
        ])
        const click = state.map.onClick as (event: unknown) => void
        const climbFeature = { layer: { id: 'route-climbs' }, properties: { number: 1 } }
        click({ features: [climbFeature] })
        expect(layer.onOpen).toHaveBeenCalledWith(1)
        click({ features: [climbFeature, { id: 0, layer: { id: 'route-waypoints-hit' } }] })
        expect(picked).toHaveBeenLastCalledWith({ waypoint: WAYPOINT, from: 'map' })
        expect(layer.onOpen).toHaveBeenCalledTimes(1)
        click({ features: [] })
        expect(picked).toHaveBeenLastCalledWith(null)
      })
    })

    it('draws no waypoint without a chosen trace', () => {
      render(tree())
      expect(screen.queryByTestId('waypoint-layer')).toBeNull()
      expect(state.map.interactiveLayerIds).toEqual(['line-s1', 'line-s2', 'line-s3'])
    })

    it('lifts the waypoints with the trace it lights', () => {
      render(tree(chosenOn('s2')))
      expect(state.moved).toEqual([
        'line-s2-casing',
        'line-s2',
        'line-s2-dashed',
        'arrows-s2',
        'route-waypoints-hit',
        'route-waypoints',
        'route-waypoints-label',
        'route-waypoints-label-hover',
      ])
    })

    it('opens the full screen from the group, the map control being the fullscreen one otherwise', () => {
      render(tree(chosenOn('s2', { fullscreenPath: '/groupes/g1/carte?color=wind' })))
      expect(screen.getByTestId('fullscreen-link').getAttribute('href')).toBe(
        '/groupes/g1/carte?color=wind'
      )
      cleanup()
      render(tree(chosenOn('s2')))
      expect(screen.queryByTestId('fullscreen-link')).toBeNull()
    })

    it('hands the profile the zoom it shares with the map', () => {
      render(tree(chosenOn('s2')))
      expect(state.profile.zoom).toBeDefined()
      expect(state.map.onMoveEnd).toBeTypeOf('function')
      cleanup()
      render(tree())
      expect(state.profile.zoom).toBeUndefined()
      expect(state.map.onMoveEnd).toBeUndefined()
    })

    it('reframes on a change of route, not between two views of the same one, not on the mount', () => {
      const { rerender } = render(tree())
      expect(state.fitted).toHaveLength(0)
      rerender(tree(chosenOn('s1')))
      expect(state.fitted).toHaveLength(1)
      expect(state.fitted[0][1]).toMatchObject({ duration: 300 })
      // Another group on the same route: a new object, the same trace
      rerender(tree(chosenOn('s1', { lineColorAt: redLine })))
      expect(state.fitted).toHaveLength(1)
      rerender(tree(chosenOn('s3')))
      expect(state.fitted).toHaveLength(2)
      rerender(tree())
      expect(state.fitted).toHaveLength(3)
      // A group without a route: everything, as « Tous » — already framed
      rerender(tree(chosenOn(null)))
      expect(state.fitted).toHaveLength(3)
    })

    it('forgets the zoomed interval of the profile when « Tous » comes back', () => {
      const { rerender } = render(tree(chosenOn('s1')))
      const before = state.resets
      rerender(tree())
      expect(state.resets).toBeGreaterThan(before)
      expect(state.profile.ref).toBeDefined()
    })

    it('opens on the extent of the chosen trace, not of every trace', () => {
      render(tree())
      const all = (state.map.initialViewState as { bounds: unknown }).bounds
      cleanup()
      render(tree(chosenOn('s1')))
      const own = (state.map.initialViewState as { bounds: unknown }).bounds
      expect(own).toBeDefined()
      expect(own).not.toEqual(all)
    })

    it("hands the scale the chosen trace's winds, not those of the page", () => {
      const winds = [undefined, undefined]
      render(tree(chosenOn('s1', { forecastWinds: winds as never })))
      expect(state.scale.forecastWinds).toBe(winds)
    })

    it('mounts the map once, from « Tous » to a group, to another, and back', () => {
      const { rerender } = render(tree())
      rerender(tree(chosenOn('s1')))
      rerender(tree(chosenOn('s2')))
      rerender(tree(chosenOn(null)))
      rerender(tree())
      expect(state.mounts).toBe(1)
    })

    it('follows the traces of « Tous » exactly as before when none is chosen', () => {
      render(tree())
      expect(linePaint('s1')['line-color']).toBe(light(0))
      expect(layerOf('line-s1-dashed')).toBeUndefined()
      expect(state.legend.traces).toHaveLength(3)
    })
  })
})
