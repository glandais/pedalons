import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconArrowsMaximize } from '@tabler/icons-react'
import { Box, Center, Paper, Text } from '@mantine/core'
import { useUncontrolled } from '@mantine/hooks'
import type { WaypointSelection } from '@/lib/waypoints'
import { MapControlButton, MapControlGroup } from '@/components/map/MapControl'
import type { RouteDetailDto } from '@/api/dto'
import type { PlannerColorBy } from '@/lib/plannerSurface'
import { useMapHeight, type MapHeightVariant } from '@/hooks/useResponsive'
import { TraceLegendControl, type MapLayerOption } from '@/components/map/TraceLegend'
import type { TraceLegendContent, WindLegendContent } from '@/lib/traceLegend'
import { TraceScale } from './TraceScale'
import { BELOW_PROFILE_HEIGHT } from './routeMapLayout'
import { getOverlayBg } from '@/lib/colors'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { useRouteSurfaceColors } from '@/hooks/useRouteSurfaceColors'
import { useMapChartZoomSync } from '@/hooks/useMapChartZoomSync'
import { RouteTrackMap, type ClimbLayerProps } from './RouteTrackMap'
import { ElevationChart, type ElevationChartProps } from './ElevationChart'
import type { ProfileWind } from './windBand'

/**
 * The subset of a route these views actually render. Satisfied by both `RouteDetailDto` and
 * `GpxPreviewDto`, which is what lets the GPX tools reuse the map and elevation chart as-is.
 */
export type MappableRoute = Pick<RouteDetailDto, 'tracks' | 'waypoints' | 'distance'>

// Stable fit paddings, module-level so re-renders don't retrigger fit-to-bounds. Over the map, the
// profile needs room at the bottom so the whole track stays visible; below it, nothing to clear.
const OVERLAY_FIT_PADDING = { top: 50, bottom: 220, left: 50, right: 50 }
const BELOW_FIT_PADDING = 50
/**
 * Height of the profile laid over the map, its scale included (WEB-282): proportional to the (viewport-bounded) map so it never
 * dominates a short map, while staying readable on tall ones. Also the map's bottom inset, which
 * lifts the scale bar and the attribution above it (docs/LEDGER_*.md WEB-157) — one expression,
 * resolved against the same box by both.
 */
const OVERLAY_PROFILE_HEIGHT = 'clamp(140px, 38%, 200px)'

/**
 * Where the profile sits: under the map (default, as in the fullscreen view and the planner), or
 * laid over its bottom — kept on a ride's pages, where the map sits among the groups' content.
 */
export type ProfilePlacement = 'below' | 'overlay'

/** The route's climbs on the map and in its legend's « Couches » (ledger WEB-339). */
export interface RouteClimbLayer extends ClimbLayerProps {
  /** The legend's checkbox. */
  onToggle: (visible: boolean) => void
}

export interface RouteMapViewProps {
  route: MappableRoute
  /** When set, shows a fullscreen action linking to this path (built by the caller via paths.xxx). */
  fullscreenPath?: string
  /**
   * What colours the profile and the line: the grade (default) or, once the route has its surface
   * (WEB-100 C1b), the surface; without it, the grade whatever is asked.
   */
  colorBy?: PlannerColorBy
  /**
   * The line's colour from the caller (the wind of a group's leg, WEB-115), ahead of the surface;
   * the profile keeps `colorBy`. Same contract as `RouteTrackMap`'s — keep its identity stable.
   */
  lineColorAt?: (trackIndex: number, pointIndex: number) => string | undefined
  /** The credit that colouring owes, for the map's attribution control (HTML). */
  lineAttribution?: string
  /** The wind band under the profile and the wind in its tooltip, in the Météo mode (WEB-129). */
  profileWind?: ProfileWind
  /** The wind said in the profile's tooltip whatever the mode (WEB-281). */
  forecastWinds?: ElevationChartProps['forecastWinds']
  /** The legend of the Météo and Difficulté modes; the grade's or the surface's without it. */
  windLegend?: WindLegendContent
  /** Markers drawn on the track, inside the map (`RouteTrackMap`'s). */
  overlays?: React.ReactNode
  /** Whether the km markers show (default). */
  kmMarkers?: boolean
  /** The waypoint picked on the map, the profile or the page's list (internal state when omitted). */
  waypointSelection?: WaypointSelection | null
  onWaypointSelectionChange?: (selection: WaypointSelection | null) => void
  /** Where the profile sits (`below` by default). */
  profilePlacement?: ProfilePlacement
  /** The map's height (`full` by default); `sticky` on a ride's sticky map column (WEB-134). */
  heightVariant?: MapHeightVariant
  /** The route's climbs: a layer of the map, switched in its legend, and their detail's opening. */
  climbLayer?: RouteClimbLayer
  /**
   * The stretch of the route (m) the map and the profile are zoomed on, e.g. an open climb's; null
   * or absent for the whole route. The map is resized first: its box may have just changed.
   */
  focus?: { min: number; max: number; trackIndex?: number } | null
}

export function RouteMapView({
  route,
  fullscreenPath,
  colorBy = 'grade',
  lineColorAt: externalLineColorAt,
  lineAttribution,
  profileWind,
  forecastWinds,
  windLegend,
  overlays,
  kmMarkers,
  waypointSelection,
  onWaypointSelectionChange,
  profilePlacement = 'below',
  heightVariant = 'full',
  climbLayer,
  focus,
}: RouteMapViewProps) {
  const { t } = useTranslation()
  const colorScheme = useResolvedColorScheme()
  const mapHeight = useMapHeight(heightVariant)
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number>(-1)
  const overlay = profilePlacement === 'overlay'
  const fitPadding = overlay ? OVERLAY_FIT_PADDING : BELOW_FIT_PADDING
  // Zoom/pan sync map ↔ profile, as in the fullscreen view; the fit a profile gesture induces
  // keeps the track clear of the profile when it lies over the map
  const {
    mapRef,
    chartRef,
    mapMoving,
    chartMoving,
    onMapMoveStart,
    onMapMoveEnd,
    onChartMoveStart,
    onChartMoveComplete,
    focusRange,
    resetRange,
  } = useMapChartZoomSync(route, fitPadding)
  // Zoom on the open climb, and back to the whole route when it closes. The page may have just
  // resized the map's box (the detail's column): resize, then move on the next frame. The map is
  // created asynchronously, so a climb open from the start (`?montee=2`) waits for `onLoad`; and
  // the effect is keyed on the climb alone, the zoom callbacks read through a ref, so that a
  // refetch of the route never refits a view the person has moved.
  const [mapReady, setMapReady] = useState(false)
  const zoom = useRef({ focusRange, resetRange })
  zoom.current = { focusRange, resetRange }
  const focused = useRef(false)
  const focusMin = focus?.min
  const focusMax = focus?.max
  const focusTrack = focus?.trackIndex
  useEffect(() => {
    if (!mapReady) return
    if (focusMin === undefined || focusMax === undefined) {
      if (!focused.current) return
      focused.current = false
      mapRef.current?.resize()
      const frame = requestAnimationFrame(() => zoom.current.resetRange())
      return () => cancelAnimationFrame(frame)
    }
    focused.current = true
    mapRef.current?.resize()
    const frame = requestAnimationFrame(() =>
      zoom.current.focusRange(focusMin, focusMax, focusTrack)
    )
    return () => cancelAnimationFrame(frame)
  }, [mapReady, focusMin, focusMax, focusTrack, mapRef])
  // Ignore hover while a zoom/pan gesture is driving the counterpart view (RouteFullscreenView's)
  const handleHoverPoint = (index: number) => {
    if (mapMoving.current || chartMoving.current) return
    setHoveredPointIndex(index)
  }
  const [selection, setSelection] = useUncontrolled<WaypointSelection | null>({
    value: waypointSelection,
    defaultValue: null,
    finalValue: null,
    onChange: onWaypointSelectionChange,
  })

  const trackPoints = route.tracks.flatMap((track) => track.line.coordinates)

  const { surfaceAt, surfaceLabelAt, lineColorAt } = useRouteSurfaceColors(route.tracks, colorBy)

  if (trackPoints.length === 0) {
    return (
      <Center
        h={mapHeight}
        bg="var(--mantine-color-default-hover)"
        style={{ borderRadius: 'var(--mantine-radius-default)' }}
      >
        <Text c="dimmed">{t('map.noTrackData')}</Text>
      </Center>
    )
  }

  const layers: MapLayerOption[] | undefined =
    climbLayer && climbLayer.refs.length > 0
      ? [
          {
            id: 'climbs',
            label: t('routes.climbLayer.label', { n: climbLayer.refs.length }),
            checked: climbLayer.visible,
            onChange: climbLayer.onToggle,
          },
        ]
      : undefined
  const overlayBg = getOverlayBg(colorScheme, true)
  const legend: TraceLegendContent =
    windLegend ?? (surfaceAt ? { mode: 'surface', tracks: route.tracks } : { mode: 'grade' })

  const scale = (
    <TraceScale
      content={legend}
      tracks={route.tracks}
      forecastWinds={forecastWinds}
      hoveredPointIndex={hoveredPointIndex}
    />
  )
  const chart = (
    <ElevationChart
      ref={chartRef}
      route={route}
      hoveredPointIndex={hoveredPointIndex}
      onHoverPoint={handleHoverPoint}
      zoom={{
        onMoveStart: onChartMoveStart,
        onMoveComplete: onChartMoveComplete,
      }}
      colorBy={surfaceAt ? 'surface' : 'grade'}
      surfaceAt={surfaceAt}
      surfaceLabelAt={surfaceLabelAt}
      wind={profileWind}
      forecastWinds={forecastWinds}
      selectedWaypoint={selection?.waypoint ?? null}
      onSelectWaypoint={(waypoint) => setSelection({ waypoint, from: 'profile' })}
    />
  )

  return (
    <Paper withBorder style={{ overflow: 'hidden' }}>
      <Box w="100%" h={mapHeight}>
        <RouteTrackMap
          route={route}
          mapRef={mapRef}
          hoveredPointIndex={hoveredPointIndex}
          onHoverPoint={handleHoverPoint}
          onMoveStart={onMapMoveStart}
          onMoveEnd={onMapMoveEnd}
          onLoad={() => setMapReady(true)}
          fitPadding={fitPadding}
          lineColorAt={externalLineColorAt ?? lineColorAt}
          lineAttribution={lineAttribution}
          overlays={overlays}
          kmMarkers={kmMarkers}
          waypointSelection={selection}
          onWaypointSelect={setSelection}
          bottomInset={overlay ? OVERLAY_PROFILE_HEIGHT : undefined}
          climbLayer={climbLayer}
          // The legend in the display column; the fullscreen action in the camera's, under the zoom
          controls={
            <>
              <TraceLegendControl content={legend} layers={layers} />
              {fullscreenPath && (
                <MapControlGroup zone="camera" slot="fullscreen">
                  <MapControlButton
                    label={t('map.fullscreen.open')}
                    icon={<IconArrowsMaximize size={20} />}
                    to={fullscreenPath}
                  />
                </MapControlGroup>
              )}
            </>
          }
        >
          {/* Elevation chart overlay */}
          {overlay && (
            <Box
              pos="absolute"
              bottom={0}
              left={0}
              right={0}
              h={OVERLAY_PROFILE_HEIGHT}
              style={{
                zIndex: 1000,
                display: 'flex',
                flexDirection: 'column',
                pointerEvents: 'auto',
                boxShadow: 'var(--mantine-shadow-lg)',
                backgroundColor: overlayBg,
              }}
            >
              {scale}
              <Box style={{ flex: 1, minHeight: 0 }}>{chart}</Box>
            </Box>
          )}
        </RouteTrackMap>
      </Box>
      {/* Fixed elevation strip below the map (no overlap), as in the fullscreen view */}
      {!overlay && (
        <Box
          style={{
            borderTop: '1px solid var(--mantine-color-default-border)',
            backgroundColor: overlayBg,
          }}
        >
          {scale}
          <Box h={BELOW_PROFILE_HEIGHT}>{chart}</Box>
        </Box>
      )}
    </Paper>
  )
}
