import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  ChartOptions,
  ChartData,
  ChartEvent,
  ActiveElement,
  TooltipItem,
  Plugin,
  ScriptableContext,
  ScriptableLineSegmentContext,
} from 'chart.js'
import { useTranslation } from 'react-i18next'
import { Box, Flex, Text, useMantineTheme } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { elevationsInWindow, getElevationAxisBounds } from '../map/mapUtils'
import { crosshairPlugin, type ChartWithCrosshair } from './chartCrosshair'
import { elevationAfterBuildTicks, fitElevationTitle } from './elevationAxis'
import { waypointAt, waypointMarkersPlugin } from './waypointMarkersPlugin'
import { sortWaypoints, waypointTypeOf, waypointsNear } from '@/lib/waypoints'
import type { WaypointDto } from '@/api/dto'
import { useUnits } from '../../hooks/useUnits'
import { getOverlayBg } from '@/lib/colors'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { slopeColor, useThemePalette } from '@/lib/mapPalette'
import { chainedCoordinates, windSectorOf, type PointWind } from '@/lib/weatherOnRoute'
import { difficultyOf, pointGrades } from '@/lib/routeDifficulty'
import type { MappableRoute } from './RouteMapView'
import { breaksGradient, colorBreaks, sampleProfile, sampledIndexOf } from './profileSampling'
import {
  WIND_BAND_LABEL_PADDING,
  windBandColors,
  windBandPlugin,
  windBandRuns,
  type ProfileWind,
} from './windBand'

// Register the shared Chart.js building blocks (line chart with fill + tooltip).
// chartjs-plugin-zoom is registered PER-INSTANCE (via the <Line plugins> prop) only when a
// consumer opts into zoom, so the embedded chart never pays for the zoom machinery.
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Filler)

/** Idle time after a zoom or pan before the profile is sampled for the new window. */
const SAMPLE_WINDOW_DEBOUNCE_MS = 250
/** Idle time after the last wheel notch or pinch step before a zoom gesture counts as complete. */
const ZOOM_COMPLETE_DEBOUNCE_MS = 250
/**
 * Share of the route from which the profile counts as whole: the range the map hands over runs
 * between two track points, hardly ever to the metre of the route's own distance.
 */
const WHOLE_PROFILE_SHARE = 0.99
/**
 * A finger sliding sideways belongs to the profile, up and down to the page. A chart with zoom gets
 * its own `pan-y` from chartjs-plugin-zoom, which takes the pinch too.
 */
const TOUCH_STYLE = { touchAction: 'pan-y pinch-zoom' } as const

/**
 * chartjs-plugin-zoom is loaded dynamically, client-side, only when a chart opts into zoom, so the
 * charts that never zoom (SSR, the embedded profile) never fetch it; the chart remounts once it
 * resolves (see the `key` on `<Line>`). Since 3.0 it no longer pulls hammerjs (native Pointer Events).
 */
function useZoomPlugin(enabled: boolean): Plugin<'line'> | null {
  const [plugin, setPlugin] = useState<Plugin<'line'> | null>(null)
  useEffect(() => {
    if (!enabled || plugin) return
    let cancelled = false
    void import('chartjs-plugin-zoom').then((module) => {
      if (!cancelled) setPlugin(() => module.default as Plugin<'line'>)
    })
    return () => {
      cancelled = true
    }
  }, [enabled, plugin])
  return plugin
}

/** Imperative controls for driving the chart x-range from a parent (used by the zoom-sync hook). */
export interface ElevationChartHandle {
  setXRange: (min: number, max: number) => void
  resetXRange: () => void
}

export interface ElevationChartProps {
  route: MappableRoute
  hoveredPointIndex: number
  onHoverPoint: (index: number) => void
  /** Fill each segment with its gradient color (prendslaroue look). Defaults to true. */
  filled?: boolean
  /** Draws the segment starting at this data index dashed (a straight line of the route planner). */
  dashedSegment?: (p0Index: number) => boolean
  /**
   * What colours the profile: the grade (default) or, with `surfaceAt`, the surface of each
   * segment (route planner, WEB-100 C1a). The fill follows the line.
   */
  colorBy?: 'grade' | 'surface'
  /** The colour of the segment starting at this data index, when `colorBy` is `surface`. */
  surfaceAt?: (p0Index: number) => string
  /**
   * The name of the surface of the segment starting at this data index, said in the tooltip
   * whatever colours the profile.
   */
  surfaceLabelAt?: (p0Index: number) => string
  /**
   * The Météo mode (ledger WEB-129): a band under the profile, tail / cross / head in the map's
   * colours, and the point's wind in the tooltip. The profile itself keeps `colorBy`.
   */
  wind?: ProfileWind
  /**
   * How the forecast wind meets every point of the profile: said in the tooltip, with the equivalent
   * grade, in every mode (docs/LEDGER_*.md WEB-281).
   */
  forecastWinds?: readonly (PointWind | undefined)[]
  /** The waypoint to highlight on the profile, if it is one of the route's. */
  selectedWaypoint?: WaypointDto | null
  /** A click on a waypoint marker of the profile. */
  onSelectWaypoint?: (waypoint: WaypointDto) => void
  /**
   * When provided, registers chartjs-plugin-zoom on this chart instance (wheel/pinch/pan, x-axis
   * only) and reports gesture boundaries so a parent can keep a map viewport in sync.
   */
  zoom?: {
    onMoveStart: () => void
    onMoveComplete: (min: number, max: number) => void
  }
}

export const ElevationChart = forwardRef<ElevationChartHandle, ElevationChartProps>(
  function ElevationChart(
    {
      route,
      hoveredPointIndex,
      onHoverPoint,
      filled = true,
      dashedSegment,
      colorBy = 'grade',
      surfaceAt,
      surfaceLabelAt,
      wind,
      forecastWinds,
      selectedWaypoint = null,
      onSelectWaypoint,
      zoom,
    },
    ref
  ) {
    const { t } = useTranslation()
    const colorScheme = useResolvedColorScheme()
    const theme = useMantineTheme()
    // The profile is laid on the page: the palette of the theme's tone, not of the basemap
    const palette = useThemePalette()
    const neutral = palette.slope.neutral
    const {
      config,
      distance: distanceFormat,
      elevation,
      formatDistance,
      formatElevation,
      grade,
      speed: speedFormat,
    } = useUnits()
    const chartRef = useRef<ChartJS<'line'>>(null)

    // Callbacks are read through refs inside chart event handlers so their (often per-render)
    // identities never invalidate the chart options/plugins — rebuilding the chart mid-gesture
    // swallows wheel/pan events and breaks zoom compounding.
    const zoomEnabled = !!zoom
    const onHoverPointRef = useRef(onHoverPoint)
    const zoomRef = useRef(zoom)
    const onSelectWaypointRef = useRef(onSelectWaypoint)
    useEffect(() => {
      onHoverPointRef.current = onHoverPoint
      onSelectWaypointRef.current = onSelectWaypoint
      zoomRef.current = zoom
    })

    // Chart colors based on color scheme
    const chartColors = useMemo(
      () => ({
        text: colorScheme === 'dark' ? theme.colors.dark[0] : theme.colors.dark[7],
        grid: colorScheme === 'dark' ? theme.colors.dark[4] : theme.colors.gray[3],
        background: getOverlayBg(colorScheme, true),
        crosshair: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.3)',
      }),
      [colorScheme, theme.colors.dark, theme.colors.gray]
    )

    // Flatten all track points and grades from multiple tracks
    const trackPoints = useMemo(
      () => route.tracks.flatMap((track) => track.line.coordinates) || [],
      [route.tracks]
    )
    const grades = useMemo(() => pointGrades(route.tracks).flat(), [route.tracks])
    // The tracks of a multi-track GPX end to end on one axis, as the API measures (WEB-81)
    const xs = useMemo(
      () => Float64Array.from(chainedCoordinates(route.tracks).flat(), (p) => p[3]),
      [route.tracks]
    )
    const ys = useMemo(() => Float64Array.from(trackPoints, (p) => p[2]), [trackPoints])

    // Waypoints on the track only: one that is off it (no distance) has no place on the profile.
    const markers = useMemo(
      () => sortWaypoints(route.waypoints ?? []).filter((w) => w.distance != null),
      [route.waypoints]
    )

    // Displayed x-range, null = full route extent. Held in state (not just mutated on the chart
    // instance) so re-renders that reapply the options — hover updates, theme changes — keep the
    // current zoom instead of silently resetting it.
    const [xRange, setXRangeState] = useState<{ min: number; max: number } | null>(null)
    // The range the chart shows right now: moved at every wheel notch and pan frame, where the
    // state above only follows once the gesture completes. The x options read it through getters,
    // at each chart.update, so a re-render committed mid-gesture never puts a stale range back.
    const liveRange = useRef<{ min: number; max: number } | null>(null)
    const followChart = (chart: ChartJS) => {
      liveRange.current = { min: chart.scales.x.min, max: chart.scales.x.max }
    }
    const completeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const clearCompleteTimer = () => {
      if (completeTimer.current !== null) clearTimeout(completeTimer.current)
      completeTimer.current = null
    }
    // Once per gesture: records the range in state (sampling, y-axis) and hands it to the parent.
    const completeMove = (chart: ChartJS) => {
      clearCompleteTimer()
      followChart(chart)
      const { min, max } = chart.scales.x
      setXRangeState({ min, max })
      zoomRef.current?.onMoveComplete(min, max)
    }
    useEffect(() => clearCompleteTimer, [])

    // Imperative x-range control for zoom sync
    useImperativeHandle(
      ref,
      () => ({
        setXRange: (min: number, max: number) => {
          liveRange.current = { min, max }
          setXRangeState({ min, max })
        },
        resetXRange: () => {
          liveRange.current = null
          setXRangeState(null)
        },
      }),
      []
    )

    // The colour (and dash) of the segment starting at each point, worked out once: the scriptable
    // options below run per segment on every draw.
    const bySurface = colorBy === 'surface' && surfaceAt !== undefined
    // The difficulty (WEB-247) colours the profile itself, as it colours the line: no band then
    const pointColors = wind?.pointColors
    const colors = useMemo(
      () =>
        trackPoints.map((_, i) =>
          pointColors
            ? (pointColors[i] ?? neutral)
            : bySurface
              ? surfaceAt(i)
              : slopeColor(palette, grades[i])
        ),
      [trackPoints, grades, bySurface, surfaceAt, palette, pointColors, neutral]
    )
    const dashed = useMemo(
      () => (dashedSegment ? trackPoints.map((_, i) => dashedSegment(i)) : null),
      [trackPoints, dashedSegment]
    )
    const styles = useMemo(
      () => (dashed ? colors.map((c, i) => (dashed[i] ? `${c} dashed` : c)) : colors),
      [colors, dashed]
    )

    // The points drawn, as indices into `trackPoints`: a long route is thinned to the resolution
    // of the strip, sampled again for the zoom window (profileSampling.ts). Every index the chart
    // hands back (data, tooltip, hover) goes through it.
    // Sampled again once the gesture settles, not at every wheel notch: the window's margin covers
    // the moves in between.
    const [sampleWindow] = useDebouncedValue(xRange, SAMPLE_WINDOW_DEBOUNCE_MS)

    // Fitted to what the zoom window shows, so a zoomed-in climb fills the strip — but on the
    // debounced window, once the gesture settles: an axis that rescales at every wheel notch or
    // pan frame makes the profile look like it's breathing.
    const yBounds = useMemo(
      () => getElevationAxisBounds(elevationsInWindow(xs, ys, sampleWindow)),
      [xs, ys, sampleWindow]
    )
    const sources = useMemo(
      () => sampleProfile(xs, ys, styles, sampleWindow),
      [xs, ys, styles, sampleWindow]
    )

    // Prepare chart data with per-segment gradient coloring on a linear (distance-in-meters)
    // x-axis, which is what makes zoom sync against the map possible. The colours are a canvas
    // gradient with hard stops, built again only when the axis moves: one path to stroke and fill.
    // Dashes need per-segment styles; only the route planner draws them, on short routes.
    const breaks = useMemo(() => colorBreaks(xs, colors), [xs, colors])

    // The wind band, from the full-resolution points (never the thinned ones): each stretch starts
    // and ends at the distance of the very points the map colours, track by track.
    const trackSizes = useMemo(
      () => route.tracks.map((track) => track.line.coordinates.length),
      [route.tracks]
    )
    const windRuns = useMemo(
      () =>
        wind && !wind.pointColors
          ? windBandRuns(xs, windBandColors(wind, xs.length), trackSizes)
          : null,
      [wind, xs, trackSizes]
    )
    const chartData: ChartData<'line'> = useMemo(() => {
      let cached: { key: string; gradient: CanvasGradient } | null = null
      const gradient = (context: ScriptableContext<'line'>) => {
        const { chart } = context
        const area = chart.chartArea
        const x = chart.scales?.x
        if (!area || !x) return colors[0] ?? neutral
        const key = `${area.left} ${area.right} ${x.min} ${x.max}`
        if (cached?.key !== key) {
          cached = {
            key,
            gradient: breaksGradient(chart.ctx, breaks, area.left, area.right, (v) =>
              x.getPixelForValue(v)
            ),
          }
        }
        return cached.gradient
      }
      return {
        datasets: [
          {
            label: 'Elevation',
            data: sources.map((i) => ({ x: xs[i], y: ys[i] })),
            fill: filled,
            borderColor: gradient,
            backgroundColor: filled ? gradient : undefined,
            borderWidth: 2,
            pointRadius: 0,
            // Static, so Chart.js shares one options object across the (invisible) points instead
            // of resolving the scriptable gradient for each; the tooltip reads `colors` itself.
            pointBorderColor: neutral,
            pointBackgroundColor: neutral,
            segment: dashed
              ? {
                  borderDash: (ctx: ScriptableLineSegmentContext) =>
                    dashed[sources[ctx.p0DataIndex]] ? [6, 4] : undefined,
                }
              : undefined,
          },
        ],
      }
    }, [sources, xs, ys, colors, breaks, dashed, filled, neutral])

    const chartOptions: ChartOptions<'line'> = useMemo(
      () => ({
        responsive: true,
        maintainAspectRatio: false,
        // The points are already { x, y }, sorted by distance: no parsing, no sort check.
        parsing: false,
        normalized: true,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          waypointMarkers: { markers, selected: selectedWaypoint },
          windBand: { runs: windRuns ?? [] },
          tooltip: {
            enabled: true,
            backgroundColor: chartColors.background,
            titleColor: chartColors.text,
            bodyColor: chartColors.text,
            borderColor: chartColors.grid,
            borderWidth: 1,
            // Every line is in words: no swatch beside them
            displayColors: false,
            // The same lines as the app's, in every mode (docs/LEDGER_*.md WEB-281):
            //   26,4 km · 392 m · 13 %
            //   Asphalte
            //   Vent dans le dos, 25 km/h
            //   Équivalent 12,5 %
            //   Ravitaillement : Café du Port
            // A line with nothing to say is left out.
            callbacks: {
              title: (items: TooltipItem<'line'>[]) => {
                if (items.length === 0) return ''
                const source = sources[items[0].dataIndex]
                const slope = grades[source]
                return [
                  distanceFormat(xs[source]),
                  elevation(items[0].parsed.y ?? 0),
                  ...(slope === undefined ? [] : [grade(slope)]),
                ].join(' · ')
              },
              label: (item: TooltipItem<'line'>) => {
                const source = sources[item.dataIndex]
                const lines: string[] = []
                if (surfaceLabelAt) lines.push(surfaceLabelAt(source))
                // « Vent de 3/4 face, 18 km/h »: the sector by the angle alone, the strength beside
                // it. In the Météo and Difficulté modes a point without a known wind says so rather
                // than leave the neutral blue unexplained.
                const point = forecastWinds?.[source] ?? wind?.winds[source]
                const slope = grades[source]
                if (point) {
                  lines.push(
                    t('map.tooltip.wind', {
                      wind: t(
                        `rides.weather.windSector.${windSectorOf(point.alignment) satisfies 'TAIL' | 'QUARTER_TAIL' | 'CROSS' | 'QUARTER_HEAD' | 'HEAD'}`
                      ),
                      speed: speedFormat(point.speed),
                    })
                  )
                  if (slope !== undefined) {
                    lines.push(
                      t('map.tooltip.equivalent', {
                        grade: grade(difficultyOf(slope / 100, point)),
                      })
                    )
                  }
                } else if (wind) {
                  lines.push(t('rides.weather.relativeWindUnknown'))
                }
                // The waypoints about there: « Ravitaillement : Café du Port »
                const x = xRange ?? { min: 0, max: route.distance }
                const tolerance = Math.max(50, (x.max - x.min) / 150)
                for (const w of waypointsNear(markers, xs[source], tolerance)) {
                  const type = t(`routes.waypoints.type.${waypointTypeOf(w.type)}`)
                  lines.push(
                    w.name ? t('routes.waypoints.tooltipNamed', { type, name: w.name }) : type
                  )
                }
                return lines
              },
            },
          },
          ...(zoomEnabled
            ? {
                zoom: {
                  zoom: {
                    wheel: { enabled: true },
                    pinch: { enabled: true },
                    mode: 'x' as const,
                    onZoomStart: () => void zoomRef.current?.onMoveStart(),
                    // Not the plugin's onZoomComplete: its debounce is rebuilt at every chart
                    // update, so it fires once per wheel notch instead of once per gesture.
                    onZoom: ({ chart }: { chart: ChartJS }) => {
                      followChart(chart)
                      clearCompleteTimer()
                      completeTimer.current = setTimeout(
                        () => completeMove(chart),
                        ZOOM_COMPLETE_DEBOUNCE_MS
                      )
                    },
                  },
                  pan: {
                    enabled: true,
                    mode: 'x' as const,
                    // A whole profile has nowhere to pan to: refusing the gesture leaves the drag to
                    // Chart.js, whose cursor then follows the finger (docs/LEDGER_*.md WEB-294).
                    onPanStart: ({ chart }: { chart: ChartJS }) => {
                      const { min, max } = chart.scales.x
                      if (max - min >= route.distance * WHOLE_PROFILE_SHARE) return false
                      zoomRef.current?.onMoveStart()
                    },
                    onPan: ({ chart }: { chart: ChartJS }) => followChart(chart),
                    onPanComplete: ({ chart }: { chart: ChartJS }) => completeMove(chart),
                  },
                  limits: {
                    x: { min: 0, max: route.distance, minRange: 1000 },
                  },
                },
              }
            : {}),
        },
        scales: {
          x: {
            type: 'linear',
            display: true,
            // Pin the axis to the route extent (or the synced zoom window) so the profile always
            // fills the strip instead of the axis auto-rounding past the last point.
            get min() {
              return liveRange.current?.min ?? 0
            },
            get max() {
              return liveRange.current?.max ?? route.distance
            },
            title: {
              display: true,
              text: t('map.profile.distanceAxis', { unit: config.distanceUnit }),
              color: chartColors.text,
            },
            ticks: {
              maxTicksLimit: 10,
              color: chartColors.text,
              callback: (value: string | number) => formatDistance(Number(value)),
              // Room for the wind band between the plot and the labels, the tick marks off
              ...(windRuns ? { padding: WIND_BAND_LABEL_PADDING } : {}),
            },
            grid: {
              color: chartColors.grid,
              ...(windRuns ? { drawTicks: false } : {}),
            },
          },
          y: {
            display: true,
            min: yBounds?.min,
            max: yBounds?.max,
            // Round ticks in feet too, labelled in the reader's unit and format (WEB-187)
            afterBuildTicks: elevationAfterBuildTicks(config.elevationMultiplier),
            beforeFit: fitElevationTitle(
              t('map.profile.elevationAxis', { unit: config.elevationUnit }),
              config.elevationUnit
            ),
            title: {
              display: true,
              text: t('map.profile.elevationAxis', { unit: config.elevationUnit }),
              color: chartColors.text,
            },
            ticks: {
              color: chartColors.text,
              callback: (value: string | number) => formatElevation(Number(value)),
              // The bounds are the route's raw min/max (-0.5 m…), never round numbers — let
              // Chart.js label only the round ticks it picks inside the range.
              includeBounds: false,
            },
            grid: {
              color: chartColors.grid,
            },
          },
        },
        onClick: (event: ChartEvent, _elements: ActiveElement[], chart: ChartJS) => {
          if (event.x == null) return
          const waypoint = waypointAt(markers, chart.scales.x, event.x)
          if (waypoint) onSelectWaypointRef.current?.(waypoint)
        },
        onHover: (event: ChartEvent, activeElements: ActiveElement[], chart: ChartJS) => {
          if (event.native && chart.canvas) {
            chart.canvas.style.cursor =
              event.x != null && waypointAt(markers, chart.scales.x, event.x) ? 'pointer' : ''
          }
          if (activeElements.length > 0) {
            const index = activeElements[0].index
            onHoverPointRef.current(sources[index])

            // Update crosshair position
            if (chartRef.current) {
              const chart = chartRef.current as ChartWithCrosshair
              const meta = chart.getDatasetMeta(0)
              const point = meta.data[index]
              if (point) {
                chart.crosshair = { x: point.x, color: chartColors.crosshair }
                chart.draw()
              }
            }
          }
        },
        // false, not a zero duration: with a duration Chart.js still builds an animation per
        // property of every point on each update — 10× the cost of the update itself.
        animation: false,
      }),
      [
        xs,
        sources,
        grades,
        chartColors,
        config,
        distanceFormat,
        elevation,
        formatDistance,
        formatElevation,
        grade,
        zoomEnabled,
        route.distance,
        xRange,
        yBounds,
        t,
        markers,
        selectedWaypoint,
        wind,
        forecastWinds,
        windRuns,
        speedFormat,
        surfaceLabelAt,
      ]
    )

    // Update chart crosshair when hovering over the map (bidirectional cursor sync). A redraw, never
    // an update: the tooltip lays itself out in setActiveElements, and an update re-lays the whole
    // dataset out — on every mouse move.
    useEffect(() => {
      const chart = chartRef.current as ChartWithCrosshair | null
      if (!chart) return
      const index = sampledIndexOf(sources, xs, hoveredPointIndex)
      const point = index >= 0 ? chart.getDatasetMeta(0).data[index] : undefined
      if (point) {
        // At the hovered point's own distance, which the thinned profile may not carry.
        chart.crosshair = {
          x: chart.scales.x.getPixelForValue(xs[hoveredPointIndex]),
          color: chartColors.crosshair,
        }
        chart.tooltip?.setActiveElements([{ datasetIndex: 0, index }], { x: point.x, y: point.y })
      } else {
        chart.crosshair = null
        chart.tooltip?.setActiveElements([], { x: 0, y: 0 })
      }
      chart.draw()
    }, [hoveredPointIndex, chartColors.crosshair, sources, xs])

    const zoomPlugin = useZoomPlugin(zoomEnabled)
    const plugins = useMemo(
      () =>
        zoomEnabled && zoomPlugin
          ? [crosshairPlugin, waypointMarkersPlugin, windBandPlugin, zoomPlugin]
          : [crosshairPlugin, waypointMarkersPlugin, windBandPlugin],
      [zoomEnabled, zoomPlugin]
    )

    // docs/LEDGER_*.md WEB-80: react-chartjs-2 hands `plugins` to Chart.js only when it creates the chart, and the zoom
    // plugin resolves after the mount: without the remount the instance never carries it and the
    // wheel, pinch and pan do nothing. The x-range lives in this component's state, so the remount
    // keeps it. The empty-track guard lives in the parent; rendering with 0 points is harmless.
    // docs/LEDGER_*.md LEGAL-18: the elevations come from IGN's LiDAR HD (Licence Ouverte Etalab
    // 2.0, which requires naming the source) and Mapterhorn with its sources, the structures and the
    // surface from OpenStreetMap (ODbL), all through osm-route-details (API-150); the credit sits
    // on the profile it covers.
    // The credit above the canvas, not over it: at 390 px it runs onto two lines, which covered
    // the axis's top label and the curve's summit (WEB-187).
    return (
      <Flex direction="column" h="100%" w="100%">
        <Text c="dimmed" fz={10} ta="right" px={8} lh={1.3}>
          {t('map.elevationCredit')}
        </Text>
        <Box pos="relative" style={{ flex: 1, minHeight: 0 }}>
          <Line
            key={zoomPlugin ? 'zoom' : 'static'}
            ref={chartRef}
            data={chartData}
            options={chartOptions}
            plugins={plugins}
            style={zoomEnabled ? undefined : TOUCH_STYLE}
          />
        </Box>
      </Flex>
    )
  }
)
