import { SURFACE_DASH } from '@/lib/mapColors.generated'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Source,
  Layer,
  MapRef,
  MapLayerMouseEvent,
  ViewStateChangeEvent,
} from 'react-map-gl/maplibre'
import type { PaddingOptions } from 'maplibre-gl'
import { Box } from '@mantine/core'
import { useUncontrolled } from '@mantine/hooks'
import { StartMarker, EndMarker, HoverMarker, KmMarkersLayer } from '../map/MapMarkers'
import {
  calculateBounds,
  distance,
  nearestPointFinder,
  createGradientLineFeatures,
  type LineColorAt,
} from '../map/mapUtils'
import { TraceLayers } from '../map/TraceLayers'
import { PedalonsMap } from '../map/PedalonsMap'
import { routeArrowLayout } from '../map/routeArrowLayout'
import { HideTrackControl } from '../map/HideTrackControl'
import { WAYPOINT_HIT_LAYER, WaypointLayer } from '../map/WaypointLayer'
import { ClimbLayer } from './climbs/ClimbLayer'
import { CLIMB_LAYERS, isClimbFeature } from './climbs/climbLayers'
import type { ClimbRef } from '@/lib/climbSections'
import { useMapStyle } from '@/hooks/useMapStyle'
import { slopeColor, useMapPalette } from '@/lib/mapPalette'
import type { WaypointSelection } from '@/lib/waypoints'
import { chainedCoordinates } from '@/lib/weatherOnRoute'
import { useHideTrackKey } from '@/hooks/useHideTrackKey'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import type { MappableRoute } from './RouteMapView'
import { DASHED_FILTER } from './routesMapWind'
// maplibre-gl CSS is provided by maplibre-theme in index.css

const EMPTY_FEATURES: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

/** The route's climbs as a layer of the map (WEB-339). */
export interface ClimbLayerProps {
  refs: readonly ClimbRef[]
  /** The layer is on. */
  visible: boolean
  /** The climb whose detail is open, 1-based; it is drawn even with the layer off. */
  open: number | null
  onOpen: (number: number) => void
}

interface RouteTrackMapProps {
  route: MappableRoute
  mapRef: React.RefObject<MapRef | null>
  hoveredPointIndex: number
  onHoverPoint: (index: number) => void
  /** Padding used when fitting the track to the viewport. Defaults to 50px on every side. */
  fitPadding?: number | PaddingOptions
  onMoveStart?: () => void
  /**
   * The colour of the segment starting at a point (track index, point index in the track), instead
   * of the climb's grade (surface of a saved route, WEB-100 C1b; wind of a group's leg, WEB-115).
   * Undefined for a point keeps the grade there. Keep its identity stable. Its `dashedAt`, if it
   * has one, marks the segments drawn dashed (an unknown surface).
   */
  lineColorAt?: LineColorAt
  /**
   * A credit the line's data owes (HTML, as MapLibre's attribution control takes it): the forecast
   * of the wind colouring. Shown by the map's attribution control while set.
   */
  lineAttribution?: string
  /** Gets the MapLibre event, whose `eventData` tells a programmatic move from the user's. */
  onMoveEnd?: (event: ViewStateChangeEvent) => void
  /** The map exists and its style is loaded: `mapRef` is set (it is created asynchronously). */
  onLoad?: () => void
  /**
   * Map controls (`MapControlGroup`). Rendered *inside* the map, where `useControl` can reach the
   * map context — unlike `children`, which sits outside it.
   */
  controls?: React.ReactNode
  /** The waypoint picked on the map, the profile or the list (uncontrolled when omitted). */
  waypointSelection?: WaypointSelection | null
  onWaypointSelect?: (selection: WaypointSelection | null) => void
  /**
   * Layers or markers drawn on the track, inside the map (the forecast's points of a group's leg,
   * WEB-116). Hidden with the track.
   */
  overlays?: React.ReactNode
  /** Whether the km markers show (default). Off where `overlays` places its own points. */
  kmMarkers?: boolean
  /** Overlays (the elevation chart) absolutely positioned on top of the map. */
  children?: React.ReactNode
  /**
   * The height an overlay covers at the bottom of the map (any CSS length — a percentage is of the
   * map's height): the scale bar and the attribution — on a finger the whole control column —
   * sit above it rather than under it (index.css, docs/LEDGER_*.md WEB-157).
   */
  bottomInset?: string
  /** The route's climbs: halos under the line and badges at the summits, a press opens one. */
  climbLayer?: ClimbLayerProps
}

/**
 * The gradient-colored track map extracted from RouteMapView: MapLibre map + colored line,
 * start/end/waypoint markers, km markers, hover marker, and nearest-point hover handling.
 * Fills its parent (100% width/height); the parent decides the actual size.
 */
export function RouteTrackMap({
  route,
  mapRef,
  hoveredPointIndex,
  onHoverPoint,
  fitPadding = 50,
  lineColorAt,
  lineAttribution,
  onMoveStart,
  onMoveEnd,
  onLoad,
  controls,
  waypointSelection,
  onWaypointSelect,
  overlays,
  kmMarkers = true,
  children,
  bottomInset,
  climbLayer,
}: RouteTrackMapProps) {
  const colorScheme = useResolvedColorScheme()
  const { darkBasemap } = useMapStyle()
  // The traces take the palette of the basemap on screen, not of the theme (ledger BRAND-12)
  const palette = useMapPalette()
  const [selection, setSelection] = useUncontrolled<WaypointSelection | null>({
    value: waypointSelection,
    defaultValue: null,
    finalValue: null,
    onChange: onWaypointSelect,
  })
  const [hoveredWaypoint, setHoveredWaypoint] = useState<number | null>(null)
  const [overClimb, setOverClimb] = useState(false)

  // Press "h" to hide the trace and its markers, revealing the basemap underneath
  const [trackHidden, toggleTrackHidden] = useHideTrackKey()

  // Flatten all track points from multiple tracks
  const trackPoints = useMemo(
    () => route.tracks.flatMap((track) => track.line.coordinates) || [],
    [route.tracks]
  )
  // The km markers read the route's own measure: the tracks of a multi-track GPX end to end (WEB-81)
  const kmCoords = useMemo(() => chainedCoordinates(route.tracks).flat(), [route.tracks])
  const waypoints = useMemo(() => route.waypoints ?? [], [route.waypoints])
  const findNearest = useMemo(() => nearestPointFinder(trackPoints), [trackPoints])

  // Create gradient line GeoJSON
  const dashedAt = lineColorAt?.dashedAt
  const lineFeatures = useMemo(
    () =>
      createGradientLineFeatures(route.tracks, lineColorAt, {
        slopeColor: (grade) => slopeColor(palette, grade),
        dashedAt,
      }),
    [route.tracks, lineColorAt, dashedAt, palette]
  )

  // The direction chevrons follow whole tracks: placed on the gradient's short segments, they
  // would restart (or vanish) at every colour change.
  const directionLines = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: route.tracks.map((track) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: track.line,
      })),
    }),
    [route.tracks]
  )

  // The track is already in hand on the first render — the parent doesn't mount this without one —
  // so the map opens on it via `initialViewState` instead of snapping to it after `onLoad`.
  const computedBounds = useMemo(
    () => (trackPoints.length > 0 ? calculateBounds(trackPoints) : null),
    [trackPoints]
  )
  // The background swap of a fast profile for the precise one (ledger `WEB-102`) hands over new
  // points with the same extent: keep the previous bounds object (extent rounded to ~100 m) so the
  // re-centre effect below does not throw away the viewer's zoom and pan.
  const boundsRef = useRef<{ key: string; bounds: typeof computedBounds }>({
    key: '',
    bounds: null,
  })
  const boundsKey = computedBounds
    ? JSON.stringify(computedBounds, (_, v) => (typeof v === 'number' ? Math.round(v * 1e3) : v))
    : ''
  if (boundsRef.current.key !== boundsKey) {
    boundsRef.current = { key: boundsKey, bounds: computedBounds }
  }
  const bounds = boundsRef.current.bounds

  // Re-center when the route changes (e.g. switching trip stages), which keeps the map mounted so
  // `initialViewState` no longer applies. Skipped on mount, where it would fight the initial frame.
  const framedRef = useRef(false)
  useEffect(() => {
    if (!bounds) return
    if (!framedRef.current) {
      framedRef.current = true
      return
    }
    mapRef.current?.fitBounds(bounds, { padding: fitPadding, duration: 300 })
  }, [bounds, fitPadding, mapRef])

  // Handle mouse move for nearest point detection
  const handleMouseMove = useCallback(
    (event: MapLayerMouseEvent) => {
      const featureId = event.features?.find((f) => !isClimbFeature(f))?.id
      const hovered = typeof featureId === 'number' ? featureId : null
      setHoveredWaypoint((previous) => (previous === hovered ? previous : hovered))
      setOverClimb(!!event.features?.some(isClimbFeature))

      if (!mapRef.current || trackPoints.length === 0) return

      const bounds = mapRef.current.getBounds()
      const sw = bounds.getSouthWest()
      const ne = bounds.getNorthEast()
      const mapViewSize = distance(sw.lng, sw.lat, ne.lng, ne.lat)

      const nearestIndex = findNearest(event.lngLat.lat, event.lngLat.lng, mapViewSize / 20.0)

      if (nearestIndex >= 0) {
        onHoverPoint(nearestIndex)
      }
    },
    [trackPoints, findNearest, mapRef, onHoverPoint]
  )

  const handleMouseLeave = useCallback(() => {
    setHoveredWaypoint(null)
    setOverClimb(false)
    onHoverPoint(-1)
  }, [onHoverPoint])

  const handleClick = useCallback(
    (event: MapLayerMouseEvent) => {
      // A waypoint wins over a climb under it; the climb layers are the interactive ones' last
      const id = event.features?.find((f) => !isClimbFeature(f))?.id
      const waypoint = typeof id === 'number' ? waypoints[id] : undefined
      if (waypoint) {
        setSelection({ waypoint, from: 'map' })
        return
      }
      const number = event.features?.find(isClimbFeature)?.properties?.number
      if (climbLayer && typeof number === 'number') {
        climbLayer.onOpen(number)
        return
      }
      setSelection(null)
    },
    [waypoints, setSelection, climbLayer]
  )

  const hoveredPoint = hoveredPointIndex >= 0 ? trackPoints[hoveredPointIndex] : null

  return (
    <Box
      pos="relative"
      w="100%"
      h="100%"
      className={colorScheme === 'dark' ? 'dark' : undefined}
      style={{
        zIndex: 0,
        '--map-inset-bottom-left': bottomInset,
        '--map-inset-bottom-right': bottomInset,
      }}
    >
      <PedalonsMap
        ref={mapRef}
        initialViewState={{
          bounds: bounds ?? undefined,
          fitBoundsOptions: { padding: fitPadding },
        }}
        interactiveLayerIds={
          trackHidden
            ? []
            : climbLayer
              ? [WAYPOINT_HIT_LAYER, ...CLIMB_LAYERS]
              : [WAYPOINT_HIT_LAYER]
        }
        cursor={hoveredWaypoint !== null || overClimb ? 'pointer' : undefined}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onMoveStart={onMoveStart}
        onMoveEnd={onMoveEnd}
        onLoad={onLoad}
      >
        <HideTrackControl hidden={trackHidden} onToggle={toggleTrackHidden} />
        {controls}

        {!trackHidden && (
          <>
            {/* Gradient-colored route line */}
            <Source id="route-segments" type="geojson" data={lineFeatures}>
              <TraceLayers
                id="route-line"
                stroke="track"
                color={['get', 'color']}
                dashed={DASHED_FILTER}
                dash={SURFACE_DASH}
              />
            </Source>
            {/* The credit of what colours the line. On a source of its own, remounted when it
            changes: a GeoJSON <Source> only ever updates its data. Its empty layer marks the
            source as used, which is what the attribution control reads. */}
            {lineAttribution && (
              <Source
                key={lineAttribution}
                id="route-line-credit"
                type="geojson"
                data={EMPTY_FEATURES}
                attribution={lineAttribution}
              >
                <Layer id="route-line-credit" type="line" paint={{ 'line-opacity': 0 }} />
              </Source>
            )}
            <Source id="route-direction" type="geojson" data={directionLines}>
              <Layer id="route-direction-arrows" type="symbol" layout={routeArrowLayout} />
            </Source>

            {/* The climbs' halos, under the line's casing, and their summit badges */}
            {climbLayer && <ClimbLayer tracks={route.tracks} {...climbLayer} />}

            {/* Author's waypoints: a symbol layer, under the DOM markers below */}
            <WaypointLayer
              waypoints={waypoints}
              selection={selection}
              onSelect={setSelection}
              hoveredIndex={hoveredWaypoint}
              darkBasemap={darkBasemap}
            />

            {/* Start marker */}
            <StartMarker longitude={trackPoints[0][0]} latitude={trackPoints[0][1]} />

            {/* End marker */}
            <EndMarker
              longitude={trackPoints[trackPoints.length - 1][0]}
              latitude={trackPoints[trackPoints.length - 1][1]}
            />

            {/* Km markers */}
            {kmMarkers && <KmMarkersLayer coords={kmCoords} totalDistanceM={route.distance} />}

            {/* Hover marker */}
            {hoveredPoint && <HoverMarker longitude={hoveredPoint[0]} latitude={hoveredPoint[1]} />}

            {/* The caller's points, above every other marker */}
            {overlays}
          </>
        )}
      </PedalonsMap>

      {children}
    </Box>
  )
}
