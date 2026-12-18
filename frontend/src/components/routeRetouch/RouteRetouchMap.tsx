import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Layer, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import { Box, Paper, Skeleton, Text } from '@mantine/core'
import type { GeoPoint, RetouchedRouteDto } from '@/api/dto'
import { useDefaultMapView } from '@/hooks/useDefaultMapView'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { decode2 } from '@/lib/polyline'
import { useMapPalette } from '@/lib/mapPalette'
import { changedCoords, circleCoords, isTruncation } from '@/lib/routeRetouch'
import { EndMarker, StartMarker } from '../map/MapMarkers'
import { panelJustDismissed } from '../map/mapPanelState'
import { PedalonsMap } from '../map/PedalonsMap'
import { routeArrowLayout } from '../map/routeArrowLayout'
import { TraceLayers } from '../map/TraceLayers'
import { TraceLegendControl } from '../map/TraceLegend'

interface RouteRetouchMapProps {
  /** The original route, `[lng, lat]` pairs. */
  original: number[][]
  candidates: RetouchedRouteDto[]
  selected: number
  hovered: number | null
  /** The finish asked for (a tap, or a team place), with the range the engine searched. */
  end?: GeoPoint
  endSnapM?: number
  /** A tap on the map places the finish. */
  placing: boolean
  onPick: (point: GeoPoint) => void
  /** The map's height (any CSS length). */
  height: string
}

const FIT_PADDING = 40
const ROUND = 1e5
const round5 = (n: number) => Math.round(n * ROUND) / ROUND

function lineFeature(coordinates: number[][]): GeoJSON.Feature<GeoJSON.LineString> {
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }
}

/**
 * The preview of a retouch, in the palette of the basemap (ledger BRAND-12): the original dashed
 * behind (`trackMuted`), the proposals over it — the kept or hovered one in `track` and above the
 * others, which stay `trackMuted`; the kept one carries direction chevrons —, the stretch that
 * changed (`trackChanged`) on top of every trace, the asked finish with the
 * range searched round it. The « Légende » panel names the strokes (docs/LEDGER_*.md WEB-284). A tap
 * places the finish while `placing`.
 */
export function RouteRetouchMap({
  original,
  candidates,
  selected,
  hovered,
  end,
  endSnapM,
  placing,
  onPick,
  height,
}: RouteRetouchMapProps) {
  const { t } = useTranslation()
  const colorScheme = useResolvedColorScheme()
  const palette = useMapPalette()
  const defaultView = useDefaultMapView()
  const mapRef = useRef<MapRef>(null)

  const decoded = useMemo(() => candidates.map((c) => decode2(c.polyline)), [candidates])
  const originalLine = useMemo(() => lineFeature(original), [original])
  const lines = useMemo(() => decoded.map(lineFeature), [decoded])
  const current = candidates[selected] as RetouchedRouteDto | undefined
  const changedLine = useMemo(() => {
    if (!current || isTruncation(current)) return undefined
    const coords = changedCoords(
      decoded[selected] ?? [],
      current.changed.startIndex,
      current.changed.endIndex
    )
    return coords.length >= 2 ? lineFeature(coords) : undefined
  }, [current, decoded, selected])
  const cutPoint =
    current && isTruncation(current) ? decoded[selected]?.[decoded[selected].length - 1] : undefined

  const rangeFeature = useMemo<GeoJSON.Feature<GeoJSON.Polygon> | undefined>(
    () =>
      end && endSnapM
        ? {
            type: 'Feature',
            properties: {},
            geometry: { type: 'Polygon', coordinates: [circleCoords(end, endSnapM)] },
          }
        : undefined,
    [end, endSnapM]
  )

  // The original and every proposal (new proposals replace the previous seed's)
  const bounds = useMemo<[[number, number], [number, number]] | undefined>(() => {
    if (original.length === 0) return undefined
    let minLon = Infinity
    let minLat = Infinity
    let maxLon = -Infinity
    let maxLat = -Infinity
    for (const [lng, lat] of original) {
      minLon = Math.min(minLon, lng)
      maxLon = Math.max(maxLon, lng)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    }
    for (const { bounds: b } of candidates) {
      minLon = Math.min(minLon, b.minLon)
      minLat = Math.min(minLat, b.minLat)
      maxLon = Math.max(maxLon, b.maxLon)
      maxLat = Math.max(maxLat, b.maxLat)
    }
    return [
      [minLon, minLat],
      [maxLon, maxLat],
    ]
  }, [original, candidates])

  // The first frame is `initialViewState`: the map does not exist yet when this first runs
  // (docs/LEDGER_*.md WEB-231)
  useEffect(() => {
    if (bounds) mapRef.current?.fitBounds(bounds, { padding: FIT_PADDING, duration: 0 })
  }, [bounds])

  // A finish picked from the list may lie off screen: bring it into view
  useEffect(() => {
    const map = mapRef.current
    if (!map || !end) return
    if (!map.getBounds().contains([end.lng, end.lat])) map.easeTo({ center: [end.lng, end.lat] })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on a moved point, not a new object
  }, [end?.lat, end?.lng])

  // The kept and the hovered proposals above the others, the changed stretch above all. MapLibre
  // stacks layers in the order they were added and react-maplibre only moves a layer when its
  // `beforeId` changes, so the order of the JSX holds for the first mount only: the move is done
  // here, and again on every `styledata` (a change of basemap reloads the style) when the top of the
  // stack is not already right (a move fires `styledata` itself).
  const lineCount = lines.length
  const hasChanged = !!changedLine
  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!map) return
    const of = (i: number) => [
      `retouch-line-${i}-casing`,
      `retouch-line-${i}`,
      `retouch-arrows-${i}`,
    ]
    const wanted = [
      ...(hovered !== null && hovered !== selected ? of(hovered) : []),
      ...of(selected),
      ...(hasChanged ? ['retouch-changed-line-casing', 'retouch-changed-line'] : []),
    ]
    const raise = () => {
      const ids = wanted.filter((id) => map.getLayer(id))
      if (ids.length === 0) return
      const top = map.getLayersOrder().slice(-ids.length)
      if (top.join() === ids.join()) return
      for (const id of ids) map.moveLayer(id)
    }
    raise()
    map.on('styledata', raise)
    return () => {
      map.off('styledata', raise)
    }
  }, [selected, hovered, lineCount, hasChanged])

  const first = original[0]
  const initialViewState = bounds
    ? { bounds, fitBoundsOptions: { padding: FIT_PADDING } }
    : (defaultView ?? undefined)

  const handleClick = (event: MapLayerMouseEvent) => {
    // The press that closes a panel is not a finish: placing one drops the proposals
    if (placing && !panelJustDismissed())
      onPick({ lat: round5(event.lngLat.lat), lng: round5(event.lngLat.lng) })
  }

  return (
    <Box
      pos="relative"
      w="100%"
      h={height}
      className={colorScheme === 'dark' ? 'dark' : undefined}
      style={{
        zIndex: 0,
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-sm)',
        overflow: 'hidden',
      }}
      data-testid="route-retouch-map"
    >
      {!initialViewState ? (
        <Skeleton h="100%" w="100%" radius={0} />
      ) : (
        <PedalonsMap
          ref={mapRef}
          initialViewState={initialViewState}
          cursor={placing ? 'crosshair' : 'grab'}
          onClick={handleClick}
        >
          <TraceLegendControl
            content={{
              mode: 'retouch',
              kept: !!current,
              changed: !!changedLine,
              others: candidates.length > 1,
            }}
          />
          <Source id="retouch-original" type="geojson" data={originalLine}>
            <TraceLayers
              id="retouch-original-line"
              stroke="trackMuted"
              color={palette.roles.trackMuted}
            />
          </Source>
          {rangeFeature && (
            <Source id="retouch-range" type="geojson" data={rangeFeature}>
              <Layer
                id="retouch-range-fill"
                type="fill"
                paint={{ 'fill-color': palette.roles.trackChanged, 'fill-opacity': 0.12 }}
              />
            </Source>
          )}
          {/* The kept and the hovered proposals are drawn after the others, over them. */}
          {lines
            .map((line, i) => ({ line, i, active: i === selected || i === hovered }))
            .sort((a, b) => Number(a.active) - Number(b.active) || a.i - b.i)
            .map(({ line, i, active }) => (
              <Source key={i} id={`retouch-${i}`} type="geojson" data={line}>
                <TraceLayers
                  id={`retouch-line-${i}`}
                  stroke={active ? 'track' : 'trackMuted'}
                  color={active ? palette.roles.track : palette.roles.trackMuted}
                />
                <Layer
                  id={`retouch-arrows-${i}`}
                  type="symbol"
                  layout={{ ...routeArrowLayout, visibility: i === selected ? 'visible' : 'none' }}
                />
              </Source>
            ))}
          {/* The last trace layer of the map: nothing is drawn over the stretch that changed. */}
          {changedLine && (
            <Source id="retouch-changed" type="geojson" data={changedLine}>
              <TraceLayers
                id="retouch-changed-line"
                stroke="trackChanged"
                color={palette.roles.trackChanged}
              />
            </Source>
          )}
          {first && <StartMarker longitude={first[0]} latitude={first[1]} />}
          {end && <EndMarker longitude={end.lng} latitude={end.lat} />}
          {cutPoint && <EndMarker longitude={cutPoint[0]} latitude={cutPoint[1]} />}
        </PedalonsMap>
      )}

      {/* Until a finish is placed: the form's help already says another tap moves it (WEB-201) */}
      {placing && !end && (
        <Paper
          shadow="md"
          withBorder
          px="sm"
          py={6}
          pos="absolute"
          top={8}
          left="50%"
          style={{ transform: 'translateX(-50%)', zIndex: 5 }}
          role="status"
        >
          <Text size="sm">{t('routeRetouch.moveEnd.clickHint')}</Text>
        </Paper>
      )}
    </Box>
  )
}
