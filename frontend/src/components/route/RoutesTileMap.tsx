import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Layer, Popup, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent } from 'react-map-gl/maplibre'
import { Anchor, Box, Group, SegmentedControl, Skeleton, Stack, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import type { BoundsDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { useMapHeight } from '@/hooks/useResponsive'
import { useUnits } from '@/hooks/useUnits'
import { useDefaultMapView } from '@/hooks/useDefaultMapView'
import { useMapViewParam } from '@/hooks/useMapViewParam'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import type { RoutesMapMode } from '@/hooks/filters/routesMapFilters'
import { PedalonsMap } from '../map/PedalonsMap'
import { MapSearchControl } from '../map/MapSearchControl'
import { LocateControl } from '../map/LocateControl'
import { routeArrowLayout } from '../map/routeArrowLayout'
import { HEAT_SORT_KEY, TraceLayers, heatColor } from '../map/TraceLayers'
import { useMapPalette } from '@/lib/mapPalette'
import { formatNumber } from '@/utils/unitFormat'
import {
  ROUTES_FIT_OPTIONS,
  ROUTES_HEAT_SOURCE_LAYER,
  ROUTES_SOURCE_LAYER,
} from '../map/mapConstants'
import { RoutesHeatLegend } from './RoutesHeatLegend'

/**
 * The ids of each mode's source and layers. None is shared: the two sources swap in one render, and
 * MapLibre refuses a second source or layer under an id the first still holds.
 */
const MAP_IDS = {
  traces: {
    source: 'routes-tiles',
    lines: 'routes-lines',
    /** The hovered route, redrawn above the mass. */
    hover: 'routes-hover',
    /** Wide transparent copy of the lines: thin tracks are near impossible to click otherwise. */
    hit: 'routes-hit',
  },
  heat: {
    source: 'routes-heat-tiles',
    lines: 'routes-heat-lines',
    hover: 'routes-heat-hover',
    hit: 'routes-heat-hit',
  },
} as const satisfies Record<RoutesMapMode, Record<string, string>>

/**
 * Feature properties encoded in the tile by ST_AsMVT: `route_mvt_row`, or `route_heat_mvt_row`,
 * which knows how often the route was ridden and neither its team nor its figures.
 */
interface RouteFeature {
  slug: string
  name: string
  team_slug?: string
  distance?: number | null
  elevation_gain?: number | null
  rides?: number
}

interface SelectedRoute extends RouteFeature {
  longitude: number
  latitude: number
}

/**
 * The heat map of one team (docs/LEDGER_*.md API-216). Passed only for someone the tile answers: a
 * member or a platform admin, 403 for anyone else.
 */
export interface RoutesHeat {
  tilesUrl: string
  /** The heat tile does not name the team its routes belong to. */
  teamSlug: string
  mode: RoutesMapMode
  onModeChange: (mode: RoutesMapMode) => void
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
  /** Offers « Tracés / Chaleur » above the map; without it the map only draws the traces. */
  heat?: RoutesHeat
}

export function RoutesTileMap({ tilesUrl, bounds, boundsPending, heat }: RoutesTileMapProps) {
  const { t, i18n } = useTranslation()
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

  const mode: RoutesMapMode = heat?.mode ?? 'traces'
  const heated = mode === 'heat'
  const ids = MAP_IDS[mode]
  const sourceLayer = heated ? ROUTES_HEAT_SOURCE_LAYER : ROUTES_SOURCE_LAYER

  // The route under the pointer or in the popup may not exist in the other mode.
  const [shownMode, setShownMode] = useState(mode)
  if (shownMode !== mode) {
    setShownMode(mode)
    setHoveredSlug(null)
    setSelected(null)
  }

  const currentUrl = heated && heat ? heat.tilesUrl : tilesUrl
  const tiles = useMemo(() => [currentUrl], [currentUrl])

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

  const framed = (children: ReactNode) => (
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

  // One tree with or without `heat`: the reader's role may arrive after the first render, and the map
  // would be mounted again if its place in the tree moved.
  const container = (children: ReactNode) => (
    <Stack gap="xs">
      {heat && (
        <Group gap="md" align="flex-start">
          <SegmentedControl
            size="xs"
            w="fit-content"
            value={mode}
            onChange={(next) => heat.onModeChange(next as RoutesMapMode)}
            aria-label={t('routes.heat.modeLabel')}
            data-testid="routes-map-mode"
            data={[
              { value: 'traces', label: t('routes.heat.mode.traces') },
              { value: 'heat', label: t('routes.heat.mode.heat') },
            ]}
          />
          {heated && <RoutesHeatLegend />}
        </Group>
      )}
      {framed(children)}
    </Stack>
  )

  // Nothing to frame on yet. The placeholder is the map's own size, so the page doesn't jump.
  if ((boundsPending && !urlView) || !initialViewState) {
    return container(<Skeleton h="100%" w="100%" radius={0} />)
  }

  const selectedTeam = selected?.team_slug ?? heat?.teamSlug

  return container(
    <PedalonsMap
      initialViewState={initialViewState}
      cursor={hoveredSlug ? 'pointer' : 'grab'}
      interactiveLayerIds={[ids.hit]}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      onMoveEnd={onMoveEnd}
    >
      <MapSearchControl />
      <LocateControl />
      <Source key={ids.source} id={ids.source} type="vector" tiles={tiles} minzoom={0} maxzoom={14}>
        <TraceLayers
          id={ids.lines}
          stroke={heated ? 'heat' : 'mass'}
          color={heated ? heatColor(palette.heat) : palette.roles.trackMass}
          sortKey={heated ? HEAT_SORT_KEY : undefined}
          sourceLayer={sourceLayer}
        />
        {/* The route under the pointer, above the others: drawn in the mass layer it would pass
            under its neighbours' casing. Matches nothing while no route is hovered. Over the heat
            ramp it takes the cursor's colour: the usual pink is one of the ramp's neighbours. */}
        <TraceLayers
          id={ids.hover}
          stroke={heated ? 'heat' : 'mass'}
          color={heated ? palette.roles.cursor : palette.roles.trackHover}
          sourceLayer={sourceLayer}
          filter={['==', ['get', 'slug'], hoveredSlug ?? '']}
        />
        {/* Direction chevrons on the route under the pointer (or whose popup is open) only:
            on every trace at once they would bury the map. */}
        <Layer
          id={`${ids.lines}-arrows`}
          type="symbol"
          source-layer={sourceLayer}
          filter={['==', ['get', 'slug'], hoveredSlug ?? selected?.slug ?? '']}
          layout={routeArrowLayout}
        />
        <Layer
          id={ids.hit}
          type="line"
          source-layer={sourceLayer}
          {...(heated && { layout: { 'line-sort-key': HEAT_SORT_KEY } })}
          paint={{ 'line-color': palette.roles.trackMass, 'line-opacity': 0, 'line-width': 12 }}
        />
      </Source>

      {selected && selectedTeam && (
        <Popup
          longitude={selected.longitude}
          latitude={selected.latitude}
          offset={12}
          closeOnClick={false}
          onClose={() => setSelected(null)}
        >
          <Stack gap={2}>
            <Anchor href={paths.route(selectedTeam, selected.slug)} fw={600} size="sm">
              {selected.name}
            </Anchor>
            {selected.rides !== undefined && (
              <Text size="xs" c="dimmed">
                {t('list.count.ridesAndTrips', {
                  count: selected.rides,
                  formatted: formatNumber(selected.rides, i18n.language),
                })}
              </Text>
            )}
            <Group gap="xs">
              {selected.distance != null && (
                <Text size="xs" c="dimmed">
                  {distance(selected.distance)}
                </Text>
              )}
              {selected.elevation_gain != null && (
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
