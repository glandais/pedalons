import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Layer, Popup, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent } from 'react-map-gl/maplibre'
import { Anchor, Box, Group, Skeleton, Stack, Text } from '@mantine/core'
import type { BoundsDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { useMapHeight } from '@/hooks/useResponsive'
import { useUnits } from '@/hooks/useUnits'
import { useDefaultMapView } from '@/hooks/useDefaultMapView'
import { useMapViewParam } from '@/hooks/useMapViewParam'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { PedalonsMap } from '../map/PedalonsMap'
import { MapSearchControl } from '../map/MapSearchControl'
import { LocateControl } from '../map/LocateControl'
import { routeArrowLayout } from '../map/routeArrowLayout'
import { TraceLayers } from '../map/TraceLayers'
import { useMapPalette } from '@/lib/mapPalette'
import { ROUTES_FIT_OPTIONS, ROUTES_SOURCE_LAYER } from '../map/mapConstants'

const SOURCE_ID = 'routes-tiles'
const LINES_LAYER = 'routes-lines'
/** The hovered route, redrawn above the mass. */
const HOVER_LAYER = 'routes-hover'
/** Wide transparent copy of the lines: thin tracks are near impossible to click otherwise. */
const HIT_LAYER = 'routes-hit'

/** Feature properties encoded in the tile by ST_AsMVT (see `route_mvt_row`). */
interface RouteFeature {
  slug: string
  name: string
  team_slug: string
  distance: number | null
  elevation_gain: number | null
}

interface SelectedRoute extends RouteFeature {
  longitude: number
  latitude: number
}

const featureOf = (event: MapLayerMouseEvent): RouteFeature | null => {
  const properties = event.features?.[0]?.properties
  return properties ? (properties as unknown as RouteFeature) : null
}

export interface RoutesTileMapProps {
  tilesUrl: string
  /**
   * Extent to open on, once {@link boundsPending} is false — unless the URL names a camera
   * (`?map=`, {@link useMapViewParam}), which wins and doesn't wait for it. Read at mount only: refraiming under
   * the fingers of someone who is narrowing the filters would be disorienting.
   */
  bounds?: BoundsDto
  /**
   * True while the extent query is in flight. The map is held back until then — an absent `bounds`
   * otherwise can't be told apart from one that hasn't arrived, and opening on a guess is exactly
   * the flash this avoids.
   */
  boundsPending: boolean
}

export function RoutesTileMap({ tilesUrl, bounds, boundsPending }: RoutesTileMapProps) {
  const { distance, elevation } = useUnits()
  const colorScheme = useResolvedColorScheme()
  const palette = useMapPalette()
  // A dedicated map page can afford more room than the maps embedded in detail pages.
  const mapHeight = useMapHeight('fullscreen')
  const defaultView = useDefaultMapView()
  // `?map=z/lat/lon`: where a shared link, a reload or a Back left the map, ahead of the extent.
  const { initialView: urlView, onMoveEnd } = useMapViewParam()

  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null)
  const [selected, setSelected] = useState<SelectedRoute | null>(null)

  const tiles = useMemo(() => [tilesUrl], [tilesUrl])

  const handleMouseMove = useCallback((event: MapLayerMouseEvent) => {
    setHoveredSlug(featureOf(event)?.slug ?? null)
  }, [])

  const handleMouseLeave = useCallback(() => setHoveredSlug(null), [])

  const handleClick = useCallback((event: MapLayerMouseEvent) => {
    const feature = featureOf(event)
    setSelected(
      feature ? { ...feature, longitude: event.lngLat.lng, latitude: event.lngLat.lat } : null
    )
  }, [])

  // Read once, at mount: the map isn't rendered at all before this resolves.
  const initialViewState = useMemo(() => {
    // Still held until /api/config lands (`defaultView`): without it the map has no style yet.
    if (urlView) return defaultView ? urlView : undefined
    if (bounds) {
      return {
        bounds: [
          [bounds.minLon, bounds.minLat],
          [bounds.maxLon, bounds.maxLat],
        ] as [[number, number], [number, number]],
        fitBoundsOptions: ROUTES_FIT_OPTIONS,
      }
    }
    return defaultView ?? undefined
  }, [urlView, bounds, defaultView])

  const container = (children: ReactNode) => (
    <Box
      pos="relative"
      w="100%"
      h={mapHeight}
      className={colorScheme === 'dark' ? 'dark' : undefined}
      style={{
        zIndex: 0,
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-sm)',
        overflow: 'hidden',
      }}
    >
      {children}
    </Box>
  )

  // Nothing to frame on yet. The placeholder is the map's own size, so the page doesn't jump.
  if ((boundsPending && !urlView) || !initialViewState) {
    return container(<Skeleton h="100%" w="100%" radius={0} />)
  }

  return container(
    <PedalonsMap
      initialViewState={initialViewState}
      cursor={hoveredSlug ? 'pointer' : 'grab'}
      interactiveLayerIds={[HIT_LAYER]}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      onMoveEnd={onMoveEnd}
    >
      <MapSearchControl />
      <LocateControl />
      <Source id={SOURCE_ID} type="vector" tiles={tiles} minzoom={0} maxzoom={14}>
        <TraceLayers
          id={LINES_LAYER}
          stroke="mass"
          color={palette.roles.trackMass}
          sourceLayer={ROUTES_SOURCE_LAYER}
        />
        {/* The route under the pointer, above the others: drawn in the mass layer it would pass
            under its neighbours' casing. Matches nothing while no route is hovered. */}
        <TraceLayers
          id={HOVER_LAYER}
          stroke="mass"
          color={palette.roles.trackHover}
          sourceLayer={ROUTES_SOURCE_LAYER}
          filter={['==', ['get', 'slug'], hoveredSlug ?? '']}
        />
        {/* Direction chevrons on the route under the pointer (or whose popup is open) only:
            on every trace at once they would bury the map. */}
        <Layer
          id={`${LINES_LAYER}-arrows`}
          type="symbol"
          source-layer={ROUTES_SOURCE_LAYER}
          filter={['==', ['get', 'slug'], hoveredSlug ?? selected?.slug ?? '']}
          layout={routeArrowLayout}
        />
        <Layer
          id={HIT_LAYER}
          type="line"
          source-layer={ROUTES_SOURCE_LAYER}
          paint={{ 'line-color': palette.roles.trackMass, 'line-opacity': 0, 'line-width': 12 }}
        />
      </Source>

      {selected && (
        <Popup
          longitude={selected.longitude}
          latitude={selected.latitude}
          offset={12}
          closeOnClick={false}
          onClose={() => setSelected(null)}
        >
          <Stack gap={2}>
            <Anchor href={paths.route(selected.team_slug, selected.slug)} fw={600} size="sm">
              {selected.name}
            </Anchor>
            <Group gap="xs">
              {selected.distance !== null && (
                <Text size="xs" c="dimmed">
                  {distance(selected.distance)}
                </Text>
              )}
              {selected.elevation_gain !== null && (
                <Text size="xs" c="dimmed">
                  {elevation(selected.elevation_gain)}
                </Text>
              )}
            </Group>
          </Stack>
        </Popup>
      )}
    </PedalonsMap>
  )
}
