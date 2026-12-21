import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { MantineProvider } from '@mantine/core'
import { RelativeWind, type WaypointDto } from '@/api/dto'
import type { MappableRoute } from './RouteMapView'

const FLAT = '#neutral'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    // The wind's line shows what it was built from: « map.tooltip.wind|<sector>|<speed> »
    // and the equivalent grade's « map.tooltip.equivalent|<grade> »
    t: (key: string, options?: { wind?: string; speed?: string; grade?: string; name?: string }) =>
      options?.wind
        ? `${key}|${options.wind}|${options.speed}`
        : options?.grade
          ? `${key}|${options.grade}`
          : options?.name
            ? `${key}|${options.name}`
            : key,
    i18n: { language: 'fr' },
  }),
}))
vi.mock('chartjs-plugin-zoom', () => ({ default: { id: 'zoom' } }))

// react-chartjs-2 reads `plugins` once, when it creates the chart: record what each mount got.
const mounts: string[][] = []
const lastData = vi.hoisted(() => ({ value: null as null | Record<string, unknown> }))
const lastOptions = vi.hoisted(() => ({ value: null as null | Record<string, unknown> }))
vi.mock('react-chartjs-2', () => ({
  Line: function Line({
    plugins,
    data,
    options,
  }: {
    plugins?: { id: string }[]
    data?: Record<string, unknown>
    options?: Record<string, unknown>
  }) {
    lastData.value = data ?? null
    lastOptions.value = options ?? null
    useEffect(() => {
      mounts.push((plugins ?? []).map((p) => p.id))
      // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only, like react-chartjs-2
    }, [])
    return null
  },
}))

import { ElevationChart } from './ElevationChart'

const route = {
  tracks: [
    {
      line: {
        type: 'LineString',
        coordinates: [
          [0, 0, 10, 0],
          [0.01, 0, 20, 1000],
        ],
      },
      climbs: [],
    },
  ],
  waypoints: [],
  distance: 1000,
} as unknown as MappableRoute

function renderChart(zoom?: { onMoveStart: () => void; onMoveComplete: () => void }) {
  render(
    <MantineProvider>
      <ElevationChart route={route} hoveredPointIndex={-1} onHoverPoint={() => {}} zoom={zoom} />
    </MantineProvider>
  )
}

describe('ElevationChart', () => {
  afterEach(() => {
    cleanup()
    mounts.length = 0
  })

  it('creates the chart with the zoom plugin once it has loaded', async () => {
    renderChart({ onMoveStart: vi.fn(), onMoveComplete: vi.fn() })
    await waitFor(() =>
      expect(mounts.at(-1)).toEqual(['crosshair', 'waypointMarkers', 'windBand', 'zoom'])
    )
  })

  it('never loads the zoom plugin for a chart without zoom', async () => {
    renderChart()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(mounts).toEqual([['crosshair', 'waypointMarkers', 'windBand']])
  })

  // docs/LEDGER_*.md WEB-294: a drag pans a zoomed profile, and moves the cursor of a whole one
  it('leaves a drag to the cursor while the profile is whole, and pans once zoomed', () => {
    const onMoveStart = vi.fn()
    renderChart({ onMoveStart, onMoveComplete: vi.fn() })
    const { onPanStart } = (
      lastOptions.value as {
        plugins: { zoom: { pan: { onPanStart: (context: object) => boolean | undefined } } }
      }
    ).plugins.zoom.pan
    const at = (min: number, max: number) => ({ chart: { scales: { x: { min, max } } } })

    expect(onPanStart(at(0, 1000))).toBe(false)
    // The range synced from the map stops at the track's points, a little short of the distance
    expect(onPanStart(at(2, 998))).toBe(false)
    expect(onMoveStart).not.toHaveBeenCalled()

    expect(onPanStart(at(200, 800))).not.toBe(false)
    expect(onMoveStart).toHaveBeenCalledOnce()
  })

  it('lays the tracks of a multi-track GPX end to end on the distance axis (WEB-81)', async () => {
    const two = {
      ...route,
      tracks: [
        route.tracks[0],
        {
          line: {
            type: 'LineString',
            coordinates: [
              [0.5, 0, 10, 0],
              [0.51, 0, 20, 800],
            ],
          },
          climbs: [],
        },
      ],
      distance: 1800,
    } as unknown as MappableRoute
    render(
      <MantineProvider>
        <ElevationChart route={two} hoveredPointIndex={-1} onHoverPoint={() => {}} />
      </MantineProvider>
    )
    await waitFor(() => expect(lastData.value).not.toBeNull())
    const datasets = lastData.value?.datasets as { data: { x: number }[] }[]
    const data = datasets[0].data
    expect(data.map((p) => p.x)).toEqual([0, 1000, 1000, 1800])
  })

  it('colours the segments by surface when asked, and by grade otherwise', async () => {
    const surfaceAt = (i: number) => (i === 0 ? '#aa0000' : '#00aa00')
    const segmentColor = () => {
      // Before the first layout there is no axis to build the gradient on: the first colour.
      const datasets = lastData.value?.datasets as {
        borderColor: (ctx: { chart: Record<string, unknown> }) => string
      }[]
      return datasets[0].borderColor({ chart: {} })
    }
    render(
      <MantineProvider>
        <ElevationChart
          route={route}
          hoveredPointIndex={-1}
          onHoverPoint={() => {}}
          colorBy="surface"
          surfaceAt={surfaceAt}
        />
      </MantineProvider>
    )
    await waitFor(() => expect(lastData.value).not.toBeNull())
    expect(segmentColor()).toBe('#aa0000')
    cleanup()
    lastData.value = null
    render(
      <MantineProvider>
        <ElevationChart
          route={route}
          hoveredPointIndex={-1}
          onHoverPoint={() => {}}
          surfaceAt={surfaceAt}
        />
      </MantineProvider>
    )
    await waitFor(() => expect(lastData.value).not.toBeNull())
    expect(segmentColor()).not.toBe('#aa0000')
  })

  describe('the tooltip (WEB-281)', () => {
    type Callbacks = {
      title: (items: { dataIndex: number; parsed: { y: number } }[]) => string
      label: (item: { dataIndex: number }) => string[]
    }
    const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')
    async function callbacks(props: Partial<Parameters<typeof ElevationChart>[0]> = {}) {
      lastOptions.value = null
      render(
        <MantineProvider>
          <ElevationChart route={route} hoveredPointIndex={-1} onHoverPoint={() => {}} {...props} />
        </MantineProvider>
      )
      await waitFor(() => expect(lastOptions.value).not.toBeNull())
      return (lastOptions.value as unknown as { plugins: { tooltip: { callbacks: Callbacks } } })
        .plugins.tooltip.callbacks
    }

    it('says the distance, the altitude and the grade on one line, outside a climb too', async () => {
      const { title } = await callbacks()
      expect(plain(title([{ dataIndex: 0, parsed: { y: 10 } }]))).toBe('0,0 km · 10 m · 1,0 %')
    })

    it('leaves the grade out without an altitude', async () => {
      const flat = {
        ...route,
        tracks: [
          {
            climbs: [],
            line: {
              type: 'LineString',
              coordinates: [
                [0, 0, null, 0],
                [0.01, 0, null, 1000],
              ],
            },
          },
        ],
      } as unknown as MappableRoute
      const { title } = await callbacks({ route: flat })
      expect(title([{ dataIndex: 0, parsed: { y: 10 } }])).not.toContain('%')
    })

    it('names the surface in every mode, and nothing else without a forecast', async () => {
      for (const colorBy of ['grade', 'surface'] as const) {
        const { label } = await callbacks({
          colorBy,
          surfaceAt: () => '#aa0000',
          surfaceLabelAt: (i) => (i === 0 ? 'Terre' : 'Asphalte'),
        })
        expect(label({ dataIndex: 0 })).toEqual(['Terre'])
        cleanup()
      }
    })

    it('says the forecast wind and the equivalent grade outside the Météo mode too', async () => {
      const { label } = await callbacks({
        forecastWinds: [{ alignment: -1, speed: 30 }, undefined],
      })
      const [wind, equivalent, ...rest] = label({ dataIndex: 0 }).map(plain)
      expect(wind).toMatch(/windSector\.HEAD\|30 /)
      // 1 % with 30 km/h in the face rides harder than 1 %
      expect(Number(equivalent.match(/\|([\d,]+) %$/)![1].replace(',', '.'))).toBeGreaterThan(3)
      expect(rest).toEqual([])
      // No wind known there, and no mode drawing it: nothing to explain
      expect(label({ dataIndex: 1 })).toEqual([])
    })

    it('ends with the waypoint about there', async () => {
      const cafe = {
        name: 'Café du Port',
        type: 'FOOD',
        origin: 'AUTHOR',
        distance: 0,
        geometry: { type: 'Point', coordinates: [0, 0] },
      } as unknown as WaypointDto
      const { label } = await callbacks({
        route: { ...route, waypoints: [cafe] } as MappableRoute,
        surfaceLabelAt: () => 'Asphalte',
      })
      expect(label({ dataIndex: 0 })).toEqual([
        'Asphalte',
        'routes.waypoints.tooltipNamed|Café du Port',
      ])
      expect(label({ dataIndex: 1 })).toEqual(['Asphalte'])
    })
  })

  it('puts only the waypoints on the track on the profile', async () => {
    const wp = (name: string, distance?: number) =>
      ({
        name,
        type: 'WATER',
        origin: 'AUTHOR',
        distance,
        geometry: { type: 'Point', coordinates: [0, 0] },
      }) as unknown as WaypointDto
    const withWaypoints = {
      ...route,
      waypoints: [wp('Fontaine', 500), wp('Loin'), wp('Début', 0)],
    } as MappableRoute
    render(
      <MantineProvider>
        <ElevationChart route={withWaypoints} hoveredPointIndex={-1} onHoverPoint={() => {}} />
      </MantineProvider>
    )
    await waitFor(() => expect(lastOptions.value).not.toBeNull())
    const plugins = lastOptions.value?.plugins as {
      waypointMarkers: { markers: WaypointDto[] }
    }
    expect(plugins.waypointMarkers.markers.map((w) => w.name)).toEqual(['Début', 'Fontaine'])
  })

  describe('the wind band (WEB-129)', () => {
    const HEAD_FULL = { alignment: -1, speed: 30 }
    const TAIL_FULL = { alignment: 1, speed: 30 }
    const colors = {
      [RelativeWind.TAIL]: '#00ff00',
      [RelativeWind.CROSS]: '#808080',
      [RelativeWind.HEAD]: '#ff0000',
    }
    // Two tracks whose own distance restarts at 0 (ledger WEB-81): 0 → 1 km, then 0 → 1 km
    const twoTracks = {
      tracks: [
        {
          line: {
            type: 'LineString',
            coordinates: [
              [0, 0, 10, 0],
              [0.005, 0, 15, 500],
              [0.01, 0, 20, 1000],
            ],
          },
          climbs: [],
        },
        {
          line: {
            type: 'LineString',
            coordinates: [
              [0.02, 0, 20, 0],
              [0.03, 0, 30, 1000],
            ],
          },
          climbs: [],
        },
      ],
      waypoints: [],
      distance: 2000,
    } as unknown as MappableRoute

    type Options = {
      plugins: {
        windBand: { runs: { from: number; to: number; color: string }[] }
        tooltip: {
          callbacks: { label: (item: { dataIndex: number }) => string[] }
        }
      }
      scales: { x: { ticks: { padding?: number }; grid: { drawTicks?: boolean } } }
    }
    const options = () => lastOptions.value as unknown as Options

    function renderWind(wind?: Parameters<typeof ElevationChart>[0]['wind']) {
      render(
        <MantineProvider>
          <ElevationChart
            route={twoTracks}
            hoveredPointIndex={-1}
            onHoverPoint={() => {}}
            wind={wind}
          />
        </MantineProvider>
      )
    }

    it('lays the band on the points of each track, never across two, the unknown in the neutral blue', async () => {
      renderWind({
        // Flat, as the profile indexes them: head, then unknown, on the first track; tail on the second
        winds: [HEAD_FULL, undefined, undefined, TAIL_FULL, TAIL_FULL],
        colors,
        neutral: FLAT,
      })
      await waitFor(() => expect(lastOptions.value).not.toBeNull())
      expect(options().plugins.windBand.runs).toEqual([
        { from: 0, to: 500, color: '#ff0000' },
        { from: 500, to: 1000, color: FLAT },
        // The second track after the first, where the profile draws its points (WEB-81)
        { from: 1000, to: 2000, color: '#00ff00' },
      ])
      // Room for it between the plot and the axis labels
      expect(options().scales.x.ticks.padding).toBeGreaterThan(0)
      expect(options().scales.x.grid.drawTicks).toBe(false)
    })

    it("says the point's wind sector and speed in the tooltip, « Vent inconnu » where none is known", async () => {
      const quarter = Math.cos(Math.PI / 4)
      renderWind({
        winds: [HEAD_FULL, undefined, { alignment: -quarter, speed: 12 }, TAIL_FULL, TAIL_FULL],
        colors,
        neutral: FLAT,
      })
      await waitFor(() => expect(lastOptions.value).not.toBeNull())
      const label = options().plugins.tooltip.callbacks.label
      expect(label({ dataIndex: 0 })).toEqual([
        expect.stringMatching(/^map\.tooltip\.wind\|rides\.weather\.windSector\.HEAD\|30\D/),
        expect.stringMatching(/^map\.tooltip\.equivalent\|/),
      ])
      expect(label({ dataIndex: 1 })).toEqual(['rides.weather.relativeWindUnknown'])
      // A light wind keeps its sector: the strength is said beside it
      expect(label({ dataIndex: 2 })).toEqual([
        expect.stringMatching(
          /^map\.tooltip\.wind\|rides\.weather\.windSector\.QUARTER_HEAD\|12\D/
        ),
        expect.stringMatching(/^map\.tooltip\.equivalent\|/),
      ])
      expect(label({ dataIndex: 3 })).toEqual([
        expect.stringMatching(/windSector\.TAIL\|30\D/),
        expect.stringMatching(/^map\.tooltip\.equivalent\|/),
      ])
    })

    it('draws no band in the Difficulté mode, whose colours the profile itself takes (WEB-247)', async () => {
      renderWind({
        winds: [HEAD_FULL, undefined, undefined, TAIL_FULL, TAIL_FULL],
        pointColors: ['#111111', '#222222', '#222222', '#333333', '#333333'],
        colors,
        neutral: FLAT,
      })
      await waitFor(() => expect(lastOptions.value).not.toBeNull())
      expect(options().plugins.windBand.runs).toEqual([])
      expect(options().scales.x.ticks.padding).toBeUndefined()
      // The tooltip still says the wind
      expect(options().plugins.tooltip.callbacks.label({ dataIndex: 0 })).toEqual([
        expect.stringMatching(/windSector\.HEAD\|30\D/),
        expect.stringMatching(/^map\.tooltip\.equivalent\|/),
      ])
    })

    it('draws no band and says no wind outside the Météo mode', async () => {
      renderWind()
      await waitFor(() => expect(lastOptions.value).not.toBeNull())
      expect(options().plugins.windBand.runs).toEqual([])
      expect(options().plugins.tooltip.callbacks.label({ dataIndex: 0 })).toEqual([])
      expect(options().scales.x.ticks.padding).toBeUndefined()
    })
  })
})
