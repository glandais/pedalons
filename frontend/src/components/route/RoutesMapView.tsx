import { Fragment, useEffect, useState, useCallback, useRef, useMemo } from 'react'
import type { LngLatBoundsLike } from 'maplibre-gl'
import { Source, Layer, MapLayerMouseEvent } from 'react-map-gl/maplibre'
import { useTranslation } from 'react-i18next'
import { IconArrowsMaximize } from '@tabler/icons-react'
import { Box, Center, Text, Paper } from '@mantine/core'
import { useMapHeight } from '@/hooks/useResponsive'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { useForecastWinds, useRouteWindColors, type WindColoring } from '@/hooks/useRouteWindColors'
import { useRouteSurfaceColors } from '@/hooks/useRouteSurfaceColors'
import { useMapChartZoomSync } from '@/hooks/useMapChartZoomSync'
import { useMapStyle } from '@/hooks/useMapStyle'
import type { RouteDetailDto, TrackDto, WaypointDto, WeatherAttributionDto } from '@/api/dto'
import type { WaypointSelection } from '@/lib/waypoints'
import { WeatherLegsMarkers } from '@/components/weather/WeatherLegsMarkers'
import { rampColors, type TraceLegendContent, type WindLegendContent } from '@/lib/traceLegend'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'
import { attributionHtml, chainedCoordinates } from '@/lib/weatherOnRoute'
import { DASHED_FILTER, windTraceLines } from './routesMapWind'
import type { RouteMapViewProps } from './RouteMapView'
import { StartMarker, EndMarker, HoverMarker, KmMarkersTracesLayer } from '../map/MapMarkers'
import {
  calculateBounds,
  createGradientLineFeatures,
  type LineColorAt,
  distance as haversineDistance,
  findNearestPoint,
  routeToGeoJSON,
} from '../map/mapUtils'
import { ElevationChart } from './ElevationChart'
import { TraceScale } from './TraceScale'
import { PedalonsMap } from '../map/PedalonsMap'
import { HideTrackControl } from '../map/HideTrackControl'
import { MapFullscreenControl } from '../map/MapFullscreenControl'
import { MapControlButton, MapControlGroup } from '../map/MapControl'
import { WAYPOINT_HIT_LAYER, WAYPOINT_LAYERS, WaypointLayer } from '../map/WaypointLayer'
import { routeArrowLayout } from '../map/routeArrowLayout'
import { useHideTrackKey } from '@/hooks/useHideTrackKey'
import { getOverlayBg } from '@/lib/colors'
import { multiTrackStroke, slopeColor, useMapPalette } from '@/lib/mapPalette'
import { TraceLegendControl, type TraceOption } from '../map/TraceLegend'
import { ClimbLayer } from './climbs/ClimbLayer'
import { CLIMB_LAYERS, isClimbFeature } from './climbs/climbLayers'
import { useClimbLegendLayers } from './climbs/useClimbLegendLayers'
import { TraceLayers } from '../map/TraceLayers'
// maplibre-gl CSS is provided by maplibre-theme in index.css

/**
 * The profile overlay is at most 200px at the bottom; the extra bottom padding keeps the traces clear of it.
 * At the bottom rather than the top: on a phone it spans the map's width, and at the top it covered
 * the control columns (zoom, basemaps, fullscreen) of a fine pointer.
 */
const ROUTES_FIT_PADDING = { top: 50, bottom: 220, left: 50, right: 50 } as const

const NO_TRACKS: TrackDto[] = []
/** What the zoom sync is given while no trace is chosen: nothing to follow. */
const NO_ROUTE = { tracks: NO_TRACKS, waypoints: [], distance: 0 }
const NO_WAYPOINTS: WaypointDto[] = []
/** No trace toggled in the legend yet, for the view on screen. */
const NO_TOGGLES: ReadonlySet<string> = new Set()
const EMPTY_FEATURES: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

/** The badge whose popup is open, among every trace's: one at a time over the whole map. */
interface OpenBadge {
  itemId: string
  index: number
}

// One item, one layer. The ride page passes one item per distinct route (`rideMapRoutes`), a trip
// page one per stage with a route (`tripMapStages`).
export interface MapRouteItem {
  id: string
  name: string
  routeSlug?: string
}

interface RouteData {
  itemId: string
  itemName: string
  color: string
  /** A loop of `multiTrack` out of two (the 8th to the 14th…): the trace and its samples are dashed. */
  dashed: boolean
  route: RouteDetailDto
  trackPoints: number[][]
  distance: number
  elevationGain: number
}

/**
 * The child chosen (a ride's group, a trip's stage; docs/LEDGER_*.md WEB-310, WEB-329): its trace in a colour mode, with its
 * profile, its waypoints and its way to full screen; the others turn neutral. These are the
 * `mapProps` of `useWindColorMode`, the page's map of one route being the same.
 */
export interface ChosenTrace extends Pick<
  RouteMapViewProps,
  | 'colorBy'
  | 'lineColorAt'
  | 'lineAttribution'
  | 'profileWind'
  | 'forecastWinds'
  | 'windLegend'
  | 'overlays'
  | 'climbLayer'
  | 'focus'
  | 'kmMarkers'
  | 'fullscreenPath'
  | 'waypointSelection'
  | 'onWaypointSelectionChange'
> {
  /** Its map item; null when the group has no route: every trace neutral, no profile. */
  itemId: string | null
  /** The group's title, which names the trace in the legend: the item's name lists every group on it. */
  label?: string
}

export interface RoutesMapViewProps {
  items: MapRouteItem[]
  teamSlug: string
  highlightedItemId?: string | null
  onItemHover?: (itemId: string | null) => void
  /**
   * The clicked (selected) trace, when the page holds it — the ride page shares it with the group
   * cards. Left undefined, the map keeps its own.
   */
  selectedItemId?: string | null
  /** A trace was clicked or tapped: it selects it (highlight and profile), it never navigates. */
  onItemSelect?: (itemId: string) => void
  /** Map size variant: 'compact' for cards, 'standard' for detail pages, 'full' for full-screen,
   *  'sticky' for a sticky column filling the visible height (see `useMapHeight`) */
  variant?: 'compact' | 'standard' | 'full' | 'sticky'
  /**
   * The Météo mode, when set (a trip's overview, ledger WEB-118): each trace coloured by the wind of
   * its own leg (by item id) and every leg's badges, each read in its own zone; a trace without one
   * takes the line's default colour. The page decides which items have a forecast
   * (`tripMapWinds`); left out, each trace keeps its own colour.
   */
  winds?: ReadonlyMap<string, MapItemWind>
  /**
   * What `winds` colours the traces by: the wind alone (Météo), or the grade and the wind together
   * (Difficulté, ledger WEB-247). Without `winds`, nothing.
   */
  windColoring?: WindColoring
  /** The forecast's credit, owed while the wind colours the traces. */
  windAttribution?: WeatherAttributionDto
  /** The wind's legend in the Météo mode, every trace with a forecast taken together. */
  windLegend?: WindLegendContent
  /** The forecasts whatever the mode, by item id: the profile's tooltip says the wind (WEB-281). */
  forecasts?: ReadonlyMap<string, MapItemWind>
  /**
   * The km markers of every shown trace, each counted from its own start (ledgers WEB-145,
   * WEB-146). The page decides: not on a ride's several routes, not in the Météo mode.
   */
  kmMarkers?: boolean
  /**
   * A child is chosen (a ride's group, a trip's stage; WEB-310, WEB-329): its trace is lit and unmasked, drawn in its
   * colour mode with its profile, waypoints and full screen, the others hidden until ticked in the
   * legend, then neutral — the map of the one
   * group, on the very same instance as « Tous ». Never with `winds`. A new object each render is
   * fine: only its fields count.
   */
  chosen?: ChosenTrace
}

export function RoutesMapView({
  items,
  teamSlug,
  highlightedItemId,
  onItemHover,
  selectedItemId,
  onItemSelect,
  variant = 'full',
  winds,
  windColoring = 'wind',
  windAttribution,
  windLegend,
  forecasts,
  kmMarkers = false,
  chosen,
}: RoutesMapViewProps) {
  const { t } = useTranslation()
  const mapHeight = useMapHeight(variant)
  const colorScheme = useResolvedColorScheme()
  const palette = useMapPalette()
  const { darkBasemap } = useMapStyle()
  const hasChosen = !!chosen
  const chosenItemId = chosen?.itemId ?? null

  const [ownSelectedRouteId, setSelectedRouteId] = useState<string | null>(null)
  const selectedRouteId = selectedItemId !== undefined ? selectedItemId : ownSelectedRouteId
  // The traces the visitor ticked or unticked in the legend, for the view they were toggled in. On
  // « Tous » every trace shows and a toggle hides it; with a trace chosen the others start hidden and
  // a toggle shows it. Another view starts afresh: picking a group hides the others again, « Tous »
  // shows them all. Hidden layers stay mounted, hidden through `visibility`, so the click handler's
  // layer list never names a layer that is gone.
  const [legendToggles, setLegendToggles] = useState<{
    view: string | null
    ids: ReadonlySet<string>
  }>(() => ({ view: chosenItemId, ids: NO_TOGGLES }))
  const toggledItemIds = legendToggles.view === chosenItemId ? legendToggles.ids : NO_TOGGLES
  const toggleTrace = useCallback(
    (itemId: string) => {
      setLegendToggles((previous) => {
        const next = new Set(previous.view === chosenItemId ? previous.ids : NO_TOGGLES)
        if (next.has(itemId)) next.delete(itemId)
        else next.add(itemId)
        return { view: chosenItemId, ids: next }
      })
    },
    [chosenItemId]
  )
  const [cursor, setCursor] = useState<string>('grab')
  // The waypoint under the pointer, with a chosen trace
  const [hoveredWaypoint, setHoveredWaypoint] = useState<number | null>(null)
  // A climb's halo or badge under the pointer, with a chosen trace
  const [overClimb, setOverClimb] = useState(false)

  // Press "h" (or the map control) to hide the traces and their markers, revealing the basemap
  const [tracksHidden, toggleTracksHidden] = useHideTrackKey()

  // Position cursor shared by the map and the profile, as an index into the *highlighted* route's
  // points. -1 = nothing hovered.
  const [hoveredPointIndex, setHoveredPointIndex] = useState(-1)

  // One bulk request for every distinct route slug on the screen, instead of one `getRoute`
  // per item (several ride groups, or every stage of a trip, often share the same route).
  // Slugs are deduped and the array is memoized on their sorted, joined value so the query
  // key — and so the request — stays stable across renders that don't actually change the set.
  const itemsWithRoutes = useMemo(() => items.filter((item) => item.routeSlug), [items])
  const dedupedSlugsKey = useMemo(
    () =>
      Array.from(new Set(itemsWithRoutes.map((item) => item.routeSlug!)))
        .sort()
        .join(','),
    [itemsWithRoutes]
  )
  const dedupedSlugs = useMemo(
    () => (dedupedSlugsKey ? dedupedSlugsKey.split(',') : []),
    [dedupedSlugsKey]
  )

  const { data: bulkData, isLoading } = useRoutesBulk(teamSlug, {
    slug: dedupedSlugs,
  })

  const routesBySlug = useMemo(() => {
    const map = new Map<string, RouteDetailDto>()
    for (const route of bulkData?.routes ?? []) {
      map.set(route.slug, route)
    }
    return map
  }, [bulkData])

  const routesData = useMemo<RouteData[]>(
    () =>
      itemsWithRoutes.flatMap((item, i) => {
        const { color, dashed } = multiTrackStroke(palette, i)
        const routeDetail = routesBySlug.get(item.routeSlug!)
        if (!routeDetail) return []
        // The tracks of a multi-track GPX end to end, for the km markers (WEB-81)
        const trackPoints = chainedCoordinates(routeDetail.tracks ?? []).flat()
        if (trackPoints.length === 0) return []
        return [
          {
            itemId: item.id,
            itemName: item.name,
            color,
            dashed,
            route: routeDetail,
            trackPoints,
            distance: routeDetail.distance,
            elevationGain: routeDetail.elevationGain,
          },
        ]
      }),
    [itemsWithRoutes, routesBySlug, palette]
  )

  // A chosen trace is never hidden: it is the one the profile and the modes are about. A group
  // without route (`chosen` without item) isolates nothing: every trace shows, as on « Tous ».
  const hiddenItemIds = useMemo<ReadonlySet<string>>(() => {
    if (!chosenItemId) return toggledItemIds
    return new Set(
      routesData
        .filter((r) => r.itemId !== chosenItemId && !toggledItemIds.has(r.itemId))
        .map((r) => r.itemId)
    )
  }, [chosenItemId, routesData, toggledItemIds])

  // The extent to open on. Prefer the server-computed `extent` (built from the same decimated
  // geometry actually returned) over recomputing it client-side from `routesData`. Available on the
  // very first render that has routes — `useRoutesBulk` reports `isLoading` until every chunk has
  // landed — so the map is framed by `initialViewState` and never has to snap afterwards.
  const routesBounds = useMemo<LngLatBoundsLike | null>(() => {
    if (routesData.length === 0) return null
    return bulkData?.extent
      ? ([
          [bulkData.extent.minLon, bulkData.extent.minLat],
          [bulkData.extent.maxLon, bulkData.extent.maxLat],
        ] satisfies LngLatBoundsLike)
      : calculateBounds(routesData.flatMap((r) => r.trackPoints))
  }, [routesData, bulkData])

  // The trace chosen on the page, when it has a route on screen.
  const chosenRoute = useMemo(
    () => (hasChosen ? (routesData.find((r) => r.itemId === chosenItemId) ?? null) : null),
    [hasChosen, routesData, chosenItemId]
  )
  // Its waypoints, which only a chosen trace shows
  const chosenWaypoints = useMemo(() => chosenRoute?.route.waypoints ?? NO_WAYPOINTS, [chosenRoute])
  const onWaypointSelect = chosen?.onWaypointSelectionChange
  // What the camera frames: the chosen trace, else every trace. The identity of the frame says when
  // to move it — a chosen group on the same route as the previous one keeps the camera.
  const frameId = chosenRoute ? chosenRoute.itemId : `all:${dedupedSlugsKey}`
  const chosenPoints = chosenRoute?.trackPoints
  const frameBounds = useMemo<LngLatBoundsLike | null>(
    () => (chosenPoints ? calculateBounds(chosenPoints) : routesBounds),
    [chosenPoints, routesBounds]
  )

  // Zoom and pan shared with the profile, with a chosen trace (the page's map of one route does as much)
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
  } = useMapChartZoomSync(chosenRoute?.route ?? NO_ROUTE, ROUTES_FIT_PADDING)
  // « Tous » must not keep the interval the previous group's profile was zoomed on. The profile
  // carries `chartRef` in both branches, so the handle is still there when the chosen trace goes away;
  // a move cut short by the change would leave its flag up, with `onMapMoveEnd` unplugged in « Tous ».
  useEffect(() => {
    mapMoving.current = false
    chartMoving.current = false
    chartRef.current?.resetXRange()
  }, [chosenItemId, chartRef, mapMoving, chartMoving])

  // Frame the map when the frame changes, never on the first one: that is `initialViewState`'s doing
  // (the mount), and after that the camera belongs to the visitor — hovering or clicking a trace
  // re-renders this component, and re-running fitBounds there would snap their zoom back mid-inspection.
  // `keepPreviousData` keeps the map mounted across a change of route set. An elevation refined in
  // the background changes the points, not the frame.
  const framedIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (!frameBounds) return
    const firstFrame = framedIdRef.current === null
    if (framedIdRef.current === frameId) return
    framedIdRef.current = frameId
    if (!firstFrame) {
      mapRef.current?.fitBounds(frameBounds, { padding: ROUTES_FIT_PADDING, duration: 300 })
    }
  }, [frameId, frameBounds, mapRef])

  // The climbs of the chosen child's route (WEB-340): a layer in the legend, and the zoom on the open
  // one. None on « Tous », for a child without route or for a route without climb.
  const climbLayer = chosenRoute ? chosen?.climbLayer : undefined
  const climbLayerOptions = useClimbLegendLayers(climbLayer)
  // Mounted (layers and hits) only for a route that has climbs
  const hasClimbLayer = !!climbLayer && climbLayer.refs.length > 0
  const climbFocus = chosenRoute ? chosen?.focus : undefined
  // Declared after the framing and the profile's reset, which a change of child plays first. The map
  // is created asynchronously: a climb open from the start (`?montee=2`) waits for `onLoad`.
  const [mapReady, setMapReady] = useState(false)
  // The loading branch unmounts the map: a map created afterwards has not loaded
  useEffect(() => {
    if (isLoading) setMapReady(false)
  }, [isLoading])
  const zoom = useRef({ focusRange, resetRange })
  zoom.current = { focusRange, resetRange }
  const focusedFor = useRef<string | null>(null)
  const focusMin = climbFocus?.min
  const focusMax = climbFocus?.max
  const focusTrack = climbFocus?.trackIndex
  useEffect(() => {
    if (!mapReady) return
    if (focusMin === undefined || focusMax === undefined) {
      // The child changed: the framing has already redone the camera, no second fit
      const reset = focusedFor.current !== null && focusedFor.current === chosenItemId
      focusedFor.current = null
      if (!reset) return
      const frame = requestAnimationFrame(() => zoom.current.resetRange())
      return () => cancelAnimationFrame(frame)
    }
    focusedFor.current = chosenItemId
    const frame = requestAnimationFrame(() =>
      zoom.current.focusRange(focusMin, focusMax, focusTrack)
    )
    return () => cancelAnimationFrame(frame)
  }, [mapReady, chosenItemId, focusMin, focusMax, focusTrack])

  const visibleRoutes = useMemo(
    () => routesData.filter((r) => !hiddenItemIds.has(r.itemId)),
    [routesData, hiddenItemIds]
  )

  // Once nothing is hovered the map stays on the last route that was, rather than jumping back to
  // the first: crossing the gap between two cards must not light a third route.
  const targetId = hasChosen ? chosenItemId : (highlightedItemId ?? selectedRouteId)
  const [lastTargetId, setLastTargetId] = useState<string | null>(null)
  if (targetId && targetId !== lastTargetId) setLastTargetId(targetId)
  // Without a parent holding the choice, a hover elsewhere replaces the trace clicked here too.
  if (highlightedItemId && ownSelectedRouteId && highlightedItemId !== ownSelectedRouteId) {
    setSelectedRouteId(null)
  }

  // Derive highlighted route among the traces on screen. Priority: prop > selected > last > first
  // With a chosen trace: that one, never a fallback on the first.
  const highlightedRoute = useMemo(() => {
    if (hasChosen) return chosenRoute
    const id = targetId ?? lastTargetId
    return visibleRoutes.find((r) => r.itemId === id) ?? visibleRoutes[0] ?? null
  }, [hasChosen, chosenRoute, targetId, lastTargetId, visibleRoutes])

  // One checkbox per trace in the legend, once there is more than one to choose from. In the Météo
  // and Difficulté modes its sample follows the line: the mode's ramp, or the neutral colour without a forecast.
  const traceOptions = useMemo<TraceOption[] | undefined>(() => {
    // With a chosen trace the list is the others', each in the neutral colour they are drawn in
    if (hasChosen) {
      const others = routesData.filter((r) => r.itemId !== chosenItemId)
      if (others.length === 0) return undefined
      return others.map((r) => ({
        id: r.itemId,
        label: r.itemName,
        distance: r.distance,
        swatch: palette.slope.neutral,
        dashed: false,
        visible: !hiddenItemIds.has(r.itemId),
      }))
    }
    if (routesData.length < 2) return undefined
    const windRamp = `linear-gradient(90deg, ${rampColors(windColoring, palette).join(', ')})`
    return routesData.map((r) => ({
      id: r.itemId,
      label: r.itemName,
      distance: r.distance,
      swatch: !winds ? r.color : winds.get(r.itemId) ? windRamp : palette.slope.neutral,
      dashed: r.dashed && !winds,
      visible: !hiddenItemIds.has(r.itemId),
    }))
  }, [hasChosen, chosenItemId, routesData, hiddenItemIds, winds, windColoring, palette])

  const handlePolylineClick = useCallback(
    (itemId: string) => {
      setSelectedRouteId(itemId)
      onItemSelect?.(itemId)
      if (onItemHover) {
        onItemHover(itemId)
      }
    },
    [onItemHover, onItemSelect]
  )

  // Handle click on route layers
  const handleClick = useCallback(
    (event: MapLayerMouseEvent) => {
      // With a chosen trace a click picks a waypoint or nothing: the choice is made in the page's bar
      if (hasChosen) {
        // A waypoint wins over a climb under it
        const id = event.features?.find((f) => !isClimbFeature(f))?.id
        const waypoint = typeof id === 'number' ? chosenWaypoints[id] : undefined
        if (waypoint) {
          onWaypointSelect?.({ waypoint, from: 'map' })
          return
        }
        const number = event.features?.find(isClimbFeature)?.properties?.number
        if (climbLayer && typeof number === 'number') {
          climbLayer.onOpen(number)
          return
        }
        onWaypointSelect?.(null)
        return
      }
      if (!mapRef.current) return

      const layerIds = routesData.map((r) => `line-${r.itemId}`)
      const features = mapRef.current.queryRenderedFeatures(event.point, { layers: layerIds })

      if (features.length > 0) {
        const clickedId = features[0].layer.id.replace('line-', '')
        handlePolylineClick(clickedId)
      }
    },
    [
      hasChosen,
      chosenWaypoints,
      onWaypointSelect,
      climbLayer,
      routesData,
      handlePolylineClick,
      mapRef,
    ]
  )

  // Handle mouse enter on route layers
  const handleMouseEnter = useCallback(() => {
    if (!hasChosen) setCursor('pointer')
  }, [hasChosen])

  // Handle mouse leave. Falls back to the *clicked* route rather than to nothing: a click is a
  // deliberate selection, and this map keeps rendering it highlighted, so clearing the parent's
  // highlight here would leave the trace lit on the map and the matching card dimmed beside it.
  const handleMouseLeave = useCallback(() => {
    if (hasChosen) {
      setHoveredWaypoint(null)
      setOverClimb(false)
      return
    }
    setCursor('grab')
    if (onItemHover) {
      onItemHover(selectedRouteId)
    }
  }, [hasChosen, onItemHover, selectedRouteId])

  // Move the position cursor along the highlighted route, within a tolerance proportional to the
  // viewport (same rule as the single-route map) so it snaps only when the pointer is near it.
  const handleMapMouseMove = useCallback(
    (event: MapLayerMouseEvent) => {
      if (hasChosen) {
        const featureId = event.features?.find((f) => !isClimbFeature(f))?.id
        const hovered = typeof featureId === 'number' ? featureId : null
        setHoveredWaypoint((previous) => (previous === hovered ? previous : hovered))
        setOverClimb(!!event.features?.some(isClimbFeature))
      }
      // A zoom or pan the other view drives (the profile's gesture, its induced move) is no hover
      if (mapMoving.current || chartMoving.current) return
      const points = highlightedRoute?.trackPoints
      if (!mapRef.current || !points || points.length === 0 || tracksHidden) return

      const bounds = mapRef.current.getBounds()
      const sw = bounds.getSouthWest()
      const ne = bounds.getNorthEast()
      const mapViewSize = haversineDistance(sw.lng, sw.lat, ne.lng, ne.lat)

      const nearestIndex = findNearestPoint(
        points,
        event.lngLat.lat,
        event.lngLat.lng,
        mapViewSize / 20.0
      )
      setHoveredPointIndex(nearestIndex)
    },
    [hasChosen, highlightedRoute, tracksHidden, mapRef, mapMoving, chartMoving]
  )

  const clearHoveredPoint = useCallback(() => setHoveredPointIndex(-1), [])

  // A cursor held on the previous route's geometry would land anywhere on the new one
  useEffect(() => {
    setHoveredPointIndex(-1)
  }, [highlightedRoute?.itemId])

  // The lit trace goes above the others: traces that share a road would otherwise cover it (mounted
  // last in the JSX for the layers still to create — the first ones, or after a basemap change —,
  // moved here for those that exist). This is
  // also what repaints it under the 3D terrain, where lines are cached in textures that only a change
  // of tiles, zoom or layer order invalidates, never a paint property — the width and opacity alone
  // leave the previous trace lit on the map while the profile beside it follows (docs/LEDGER_*.md
  // WEB-130).
  const highlightedItemIdOnMap = highlightedRoute?.itemId
  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!map || !highlightedItemIdOnMap) return
    // The casing first, so the trace is drawn over it, then the chevrons over both.
    // With a chosen trace the waypoints' symbol layers go up with it, or it would cover them.
    for (const layerId of [
      // The chosen child's climb halos go first, so they stay right under its casing: Layer's
      // `beforeId` is applied during render, while the trace is still where the previous child left it
      ...(hasChosen && hasClimbLayer ? CLIMB_LAYERS : []),
      `line-${highlightedItemIdOnMap}-casing`,
      `line-${highlightedItemIdOnMap}`,
      // The dashed layer exists for the chosen trace only
      ...(hasChosen ? [`line-${highlightedItemIdOnMap}-dashed`] : []),
      `arrows-${highlightedItemIdOnMap}`,
      `wind-arrows-${highlightedItemIdOnMap}`,
      ...(hasChosen ? WAYPOINT_LAYERS : []),
    ]) {
      if (map.getLayer(layerId)) map.moveLayer(layerId)
    }
  }, [highlightedItemIdOnMap, hasChosen, hasClimbLayer, mapRef])

  // The lit trace's profile, as every profile of the site (docs/LEDGER_*.md WEB-283): coloured by
  // the grade in the theme's tone — never by the trace's colour, which is the basemap's —, with the
  // wind under it in the Météo mode, or by the difficulty in the Difficulté one. No waypoints on a
  // map of several traces (it draws none); a chosen trace has its own.
  const profileRoute = useMemo(
    () =>
      highlightedRoute
        ? hasChosen
          ? highlightedRoute.route
          : { ...highlightedRoute.route, waypoints: [] }
        : null,
    [highlightedRoute, hasChosen]
  )
  const profileTracks = profileRoute?.tracks ?? NO_TRACKS
  const litItemId = highlightedRoute?.itemId
  const litWind = litItemId ? winds?.get(litItemId) : undefined
  const { profileWind } = useRouteWindColors(profileTracks, litWind?.leg, windColoring)
  const forecastWinds = useForecastWinds(
    profileTracks,
    (litWind ?? (litItemId ? forecasts?.get(litItemId) : undefined))?.leg
  )
  // The chosen trace's surface, when it is what colours it (Revêtement)
  const surface = useRouteSurfaceColors(profileTracks, chosen?.colorBy ?? 'grade')
  const chosenLineColorAt: LineColorAt | undefined = chosen?.lineColorAt ?? surface.lineColorAt

  // Create GeoJSON data for each route: its whole tracks (and its chevrons), plus, in the Météo
  // and Difficulté modes, or for a chosen trace, its stretches of one colour
  const windColors = palette.wind
  const litRank = useCallback(
    (route: { itemId: string }) => (route.itemId === litItemId ? 1 : 0),
    [litItemId]
  )
  const routeGeoJSONs = useMemo(() => {
    return routesData.map((route) => {
      const isChosen = hasChosen && route.itemId === chosenItemId
      const lines = hasChosen
        ? isChosen
          ? createGradientLineFeatures(route.route.tracks, chosenLineColorAt, {
              slopeColor: (grade) => slopeColor(palette, grade),
              dashedAt: chosenLineColorAt?.dashedAt,
            })
          : undefined
        : winds
          ? windTraceLines(
              route.route.tracks,
              winds.get(route.itemId),
              windColors,
              palette.slope.neutral,
              windColoring,
              palette.slope
            )
          : undefined
      return {
        itemId: route.itemId,
        // The others of a chosen trace are one neutral colour, solid
        color: hasChosen && !isChosen ? palette.slope.neutral : route.color,
        dashed: hasChosen ? false : route.dashed,
        chosen: isChosen,
        geojson: routeToGeoJSON(route.route, { id: route.itemId }),
        lines,
      }
    })
  }, [
    routesData,
    hasChosen,
    chosenItemId,
    chosenLineColorAt,
    winds,
    windColoring,
    windColors,
    palette,
  ])
  const routesLitLast = useMemo(
    // Not toSorted: Chrome < 110 and Safari < 16 lack it (docs/LEDGER_*.md WEB-182).
    () => [...routeGeoJSONs].sort((a, b) => litRank(a) - litRank(b)),
    [routeGeoJSONs, litRank]
  )
  const chosenKmMarkers = chosen?.kmMarkers
  const kmTraces = useMemo(
    () =>
      hasChosen
        ? chosenKmMarkers && chosenRoute
          ? [
              {
                id: chosenRoute.itemId,
                coords: chosenRoute.trackPoints,
                totalDistanceM: chosenRoute.distance,
              },
            ]
          : []
        : kmMarkers
          ? routesData
              .filter((route) => !hiddenItemIds.has(route.itemId))
              .map((route) => ({
                id: route.itemId,
                coords: route.trackPoints,
                totalDistanceM: route.distance,
              }))
          : [],
    [hasChosen, chosenKmMarkers, chosenRoute, kmMarkers, routesData, hiddenItemIds]
  )
  // The badge open among every trace's, one at a time (WEB-118)
  const [openBadge, setOpenBadge] = useState<OpenBadge | null>(null)
  // Its markers gone — the Météo mode left, its trace or every trace hidden, its forecast dropped —,
  // the badge closes for good: back on screen, its popup never reopens without a gesture, as the
  // uncontrolled markers of a group's or a stage's map restart closed.
  if (
    openBadge &&
    (tracksHidden || hiddenItemIds.has(openBadge.itemId) || !winds?.get(openBadge.itemId))
  ) {
    setOpenBadge(null)
  }

  const weatherLegs = useMemo(
    () =>
      winds
        ? visibleRoutes.flatMap((route) => {
            const wind = winds.get(route.itemId)
            return wind
              ? [
                  {
                    id: route.itemId,
                    name: route.itemName,
                    tracks: route.route.tracks,
                    leg: wind.leg,
                    timezone: wind.timezone,
                  },
                ]
              : []
          })
        : [],
    [winds, visibleRoutes]
  )

  // Interactive layer IDs for hover detection
  const interactiveLayerIds = useMemo(() => {
    // A chosen trace is not picked on the map: only its waypoints are
    if (hasChosen)
      return chosenRoute && !tracksHidden
        ? [WAYPOINT_HIT_LAYER, ...(hasClimbLayer ? CLIMB_LAYERS : [])]
        : []
    return routesData.map((r) => `line-${r.itemId}`)
  }, [hasChosen, chosenRoute, hasClimbLayer, tracksHidden, routesData])

  if (isLoading) {
    return (
      <Center
        w="100%"
        h={mapHeight}
        bg="var(--mantine-color-default-hover)"
        style={{ borderRadius: 'var(--mantine-radius-sm)' }}
      >
        <Text c="dimmed">{t('loading')}</Text>
      </Center>
    )
  }

  if (routesData.length === 0) {
    return (
      <Center
        w="100%"
        h={mapHeight}
        bg="var(--mantine-color-default-hover)"
        style={{ borderRadius: 'var(--mantine-radius-sm)' }}
      >
        <Text c="dimmed">{t(`map.noRoutes`)}</Text>
      </Center>
    )
  }

  // Ignore the profile's hover while a zoom or pan drives the counterpart view (RouteMapView's rule)
  const handleChartHover = (index: number) => {
    if (mapMoving.current || chartMoving.current) return
    setHoveredPointIndex(index)
  }

  const hoveredPoint =
    hoveredPointIndex >= 0 ? (highlightedRoute?.trackPoints[hoveredPointIndex] ?? null) : null

  // Start and end markers: the first shown route's first point, the last shown route's last point
  const firstRoute = visibleRoutes[0]
  const lastRoute = visibleRoutes[visibleRoutes.length - 1]
  const startRoute = chosenRoute ?? firstRoute
  const endRoute = chosenRoute ?? lastRoute
  const startPoint = startRoute?.trackPoints[0]
  const endPoint = endRoute?.trackPoints[endRoute.trackPoints.length - 1]

  // What the legend and the scale say: a chosen trace's mode, else the Météo mode of a trip's map
  const chosenLegend: TraceLegendContent | undefined = chosenRoute
    ? (chosen?.windLegend ??
      (surface.surfaceAt ? { mode: 'surface', tracks: profileTracks } : { mode: 'grade' }))
    : undefined
  // The forecast's credit, owed while the wind colours a trace
  const creditHtml = hasChosen
    ? chosen?.lineAttribution
    : winds && windAttribution
      ? attributionHtml(windAttribution)
      : undefined

  return (
    <Box
      style={{
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-sm)',
        overflow: 'hidden',
      }}
    >
      {/* Map container */}
      <Box
        pos="relative"
        w="100%"
        h={mapHeight}
        // `routes-map--profile` sizes the elevation overlay and lifts the map's bottom line above
        // it (index.css): only while the overlay is there
        className={[
          'map-stack',
          colorScheme === 'dark' && 'dark',
          profileRoute && 'routes-map--profile',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{ zIndex: 0 }}
      >
        <PedalonsMap
          ref={mapRef}
          initialViewState={{
            bounds: frameBounds ?? undefined,
            fitBoundsOptions: { padding: ROUTES_FIT_PADDING },
          }}
          cursor={
            hasChosen ? (hoveredWaypoint !== null || overClimb ? 'pointer' : undefined) : cursor
          }
          onLoad={() => setMapReady(true)}
          // The camera and the profile follow one another with a chosen trace
          onMoveStart={chosenRoute ? onMapMoveStart : undefined}
          onMoveEnd={chosenRoute ? onMapMoveEnd : undefined}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onMouseMove={handleMapMouseMove}
          onMouseOut={clearHoveredPoint}
          interactiveLayerIds={tracksHidden ? [] : interactiveLayerIds}
        >
          <TraceLegendControl
            content={hasChosen ? chosenLegend : winds ? windLegend : undefined}
            traces={traceOptions}
            onTraceToggle={toggleTrace}
            layers={climbLayerOptions}
            focused={!!climbFocus}
            subject={
              chosen?.label && chosenRoute && traceOptions
                ? { label: chosen.label, distance: chosenRoute.distance }
                : undefined
            }
          />
          <HideTrackControl hidden={tracksHidden} onToggle={toggleTracksHidden} />

          {/* Room to tell a dozen overlaid traces apart. Fullscreens the map container only, so the
              elevation overlay — a sibling of the map, not a child — stays out of it. */}
          {chosen?.fullscreenPath ? (
            <MapControlGroup zone="camera" slot="fullscreen">
              <MapControlButton
                label={t('map.fullscreen.open')}
                icon={<IconArrowsMaximize size={20} />}
                to={chosen.fullscreenPath}
              />
            </MapControlGroup>
          ) : (
            <MapFullscreenControl />
          )}

          {tracksHidden ? null : (
            <>
              {/* Render all routes */}
              {routesLitLast.map((route) => {
                const isHighlighted = highlightedRoute?.itemId === route.itemId
                const visibility = hiddenItemIds.has(route.itemId) ? 'none' : 'visible'

                // Which way the route runs: chevrons along its whole tracks, in the order of its
                // points. In the Météo mode they take a source of their own — on the wind's short
                // stretches they would restart at each one —; otherwise they share the line's, so
                // MapLibre's worker cuts each trace once. One layer id per source: a layer moving
                // to the other source is a new one, never the old one found still in the style.
                const arrows = (
                  <Layer
                    id={`${route.lines ? 'wind-arrows' : 'arrows'}-${route.itemId}`}
                    type="symbol"
                    layout={{ ...routeArrowLayout, visibility }}
                  />
                )
                return (
                  <Fragment key={`source-${route.itemId}`}>
                    <Source
                      id={`route-${route.itemId}`}
                      type="geojson"
                      data={route.lines ?? route.geojson}
                    >
                      {/* A casing under the trace; the lit one is wider, only when there is
                          another to tell it from. No fade: under the 3D terrain the texture
                          would freeze it halfway through, drawn only once when the lit trace
                          moves above the others. */}
                      <TraceLayers
                        id={`line-${route.itemId}`}
                        stroke="track"
                        // In the Météo mode, the colour of each stretch, every trace as legible
                        color={route.lines ? ['get', 'color'] : route.color}
                        selected={isHighlighted && routesData.length > 1}
                        // The chosen trace's dashed layer exists from the choice, whatever the mode
                        dashed={route.chosen ? DASHED_FILTER : route.dashed && !route.lines}
                        visibility={visibility}
                        noTransition
                      />
                      {!route.lines && arrows}
                    </Source>
                    {route.lines && (
                      <Source
                        id={`route-arrows-${route.itemId}`}
                        type="geojson"
                        data={route.geojson}
                      >
                        {arrows}
                      </Source>
                    )}
                  </Fragment>
                )
              })}

              {/* The chosen child's climbs, their halos under the chosen trace's casing */}
              {chosenRoute && climbLayer && hasClimbLayer && (
                <ClimbLayer
                  tracks={chosenRoute.route.tracks}
                  {...climbLayer}
                  beforeId={`line-${chosenRoute.itemId}-casing`}
                />
              )}

              {/* The credit of what colours the traces, on a source of its own (as RouteTrackMap) */}
              {creditHtml && (
                <Source
                  key={creditHtml}
                  id="routes-wind-credit"
                  type="geojson"
                  data={EMPTY_FEATURES}
                  attribution={creditHtml}
                >
                  <Layer id="routes-wind-credit" type="line" paint={{ 'line-opacity': 0 }} />
                </Source>
              )}

              {/* The chosen trace's waypoints, under the markers (as RouteTrackMap) */}
              {chosenRoute && (
                <WaypointLayer
                  waypoints={chosenWaypoints}
                  selection={chosen?.waypointSelection ?? null}
                  onSelect={(selection: WaypointSelection | null) => onWaypointSelect?.(selection)}
                  hoveredIndex={hoveredWaypoint}
                  darkBasemap={darkBasemap}
                />
              )}

              {kmTraces.length > 0 && <KmMarkersTracesLayer traces={kmTraces} />}

              {startPoint && <StartMarker longitude={startPoint[0]} latitude={startPoint[1]} />}
              {endPoint && <EndMarker longitude={endPoint[0]} latitude={endPoint[1]} />}

              {/* Position cursor, shared with the elevation profile */}
              {hoveredPoint && (
                <HoverMarker longitude={hoveredPoint[0]} latitude={hoveredPoint[1]} />
              )}

              {/* A chosen trace's own points (its forecast's badges), above the markers */}
              {chosen?.overlays}

              {/* Every shown trace's forecast points, each in its own zone (WEB-118) */}
              {weatherLegs.length > 0 && (
                <WeatherLegsMarkers
                  legs={weatherLegs}
                  open={openBadge && { id: openBadge.itemId, index: openBadge.index }}
                  onOpenChange={(id, index) =>
                    setOpenBadge((current) =>
                      index !== null
                        ? { itemId: id, index }
                        : current?.itemId === id
                          ? null
                          : current
                    )
                  }
                />
              )}
            </>
          )}
        </PedalonsMap>

        {/* Elevation chart overlay, bottom-left. Its width and height per breakpoint live in
            index.css (`routes-map--profile`), with the insets that lift the map's bottom line —
            the scale bar always, the bottom-right corner below `sm` only — above it.
            docs/LEDGER_*.md WEB-157. */}
        {profileRoute && (
          <Paper
            className="routes-map-profile"
            pos="absolute"
            bottom={0}
            left={0}
            shadow="lg"
            onMouseLeave={clearHoveredPoint}
            style={{
              zIndex: 1000,
              display: 'flex',
              flexDirection: 'column',
              pointerEvents: 'auto',
              backgroundColor: getOverlayBg(colorScheme, true),
            }}
          >
            {/* The mode's scale where the lit trace has a forecast; the grade's otherwise */}
            <TraceScale
              content={
                chosenLegend ??
                (litWind ? { mode: windColoring, leg: litWind.leg } : { mode: 'grade' })
              }
              tracks={profileTracks}
              forecastWinds={chosen ? chosen.forecastWinds : forecastWinds}
              hoveredPointIndex={hoveredPointIndex}
            />
            <Box style={{ flex: 1, minHeight: 0 }}>
              {chosen ? (
                <ElevationChart
                  ref={chartRef}
                  route={profileRoute}
                  hoveredPointIndex={hoveredPointIndex}
                  onHoverPoint={handleChartHover}
                  zoom={{ onMoveStart: onChartMoveStart, onMoveComplete: onChartMoveComplete }}
                  colorBy={surface.surfaceAt ? 'surface' : 'grade'}
                  surfaceAt={surface.surfaceAt}
                  surfaceLabelAt={surface.surfaceLabelAt}
                  wind={chosen.profileWind}
                  forecastWinds={chosen.forecastWinds}
                  selectedWaypoint={chosen.waypointSelection?.waypoint ?? null}
                  onSelectWaypoint={(waypoint) => onWaypointSelect?.({ waypoint, from: 'profile' })}
                />
              ) : (
                <ElevationChart
                  ref={chartRef}
                  route={profileRoute}
                  hoveredPointIndex={hoveredPointIndex}
                  onHoverPoint={setHoveredPointIndex}
                  surfaceLabelAt={surface.surfaceLabelAt}
                  wind={profileWind}
                  forecastWinds={forecastWinds}
                />
              )}
            </Box>
          </Paper>
        )}
      </Box>
    </Box>
  )
}
