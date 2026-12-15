import { lazy } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Stack, Text } from '@mantine/core'
import {
  ElevationState,
  type RouteDetailDto,
  type WeatherAttributionDto,
  type WeatherLegDto,
} from '@/api/dto'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { DeferredMap } from '@/components/map/DeferredMap'
import {
  ColorByControl,
  type ColorByOption,
  type LineModeOption,
} from '@/components/route/ColorByControl'
import type { MapRouteItem } from '@/components/route/RoutesMapView'
import type { RouteMapColorBy } from '@/components/route/RouteMapPanel'
import { RouteSurfaceSummary } from '@/components/route/RouteSurfaceSummary'
import { RouteWaypointList } from '@/components/route/RouteWaypointList'
import { framedMapHeight } from '@/components/route/routeMapLayout'
import { useMapHeight } from '@/hooks/useResponsive'
import { useWaypointSelection } from '@/hooks/useWaypointSelection'
import { useWindColorMode } from '@/hooks/useWindColorMode'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'

// Lazy load the map component (pulls in map-vendor ~1MB and chart-vendor ~150KB)
const RoutesMapView = lazy(() =>
  import('@/components/route/RoutesMapView').then((m) => ({ default: m.RoutesMapView }))
)

/**
 * The group whose layers a ride's map offers: the one chosen in the page's bar, else the reader's,
 * else the first with a route (docs/LEDGER_*.md WEB-310).
 */
export interface RideMapLayerGroup {
  /** Its title, as on the page's bar: names its trace in the legend. */
  label: string
  /** Its map item (`routeItemId`). */
  itemId: string
  /** From the ride's one `/routes/bulk` read; undefined while it loads. */
  route: RouteDetailDto | undefined
  /** Its leg of the forecast, only when the wind modes are on offer (the page decides). */
  leg: WeatherLegDto | undefined
  /** Its fullscreen map, opened in the mode the line is in. */
  fullscreenPath: (colorBy: RouteMapColorBy) => string
}

/**
 * The one map of a ride of several groups — « Tous » and each group alike, on the same instance
 * (docs/LEDGER_*.md WEB-310). « Tous »: one trace per distinct route (`rideMapRoutes`), one colour
 * each, under a « Parcours | Pente | … » switch whose layers are open to whoever reads the ride:
 * choosing one goes to a group's address in that mode (`onLayer`). With a group chosen (`grouped`):
 * its trace in the mode of `?color=` (the grade by default, as every map of one route, WEB-178 revisited),
 * with its profile, waypoints and fullscreen map, the other routes hidden until ticked in the legend
 * (then neutral), shown again on « Tous »; a group without route leaves every trace neutral and offers
 * no layer.
 */
export function RideOverviewMap({
  items,
  teamSlug,
  grouped,
  layerGroup,
  onLayer,
  attribution,
  timezone,
  selectedCheckpoint,
  onSelectCheckpoint,
  forecasts,
  highlightedItemId,
  onItemHover,
  selectedItemId,
  onItemSelect,
}: {
  /** One per distinct route, stable across hovers (the map would refetch and refit on a new array). */
  items: MapRouteItem[]
  teamSlug: string
  /** A group is chosen in the page's bar: its layers, without « Parcours ». */
  grouped: boolean
  /** The group whose layers the switch offers; none: no layer. */
  layerGroup?: RideMapLayerGroup
  /** On « Tous », a layer was asked for: the page goes to that group's address in this mode. */
  onLayer: (colorBy: ColorByOption) => void
  /** The forecast's credit, owed while the wind colours the line. */
  attribution?: WeatherAttributionDto
  /** The ride's zone: the passages of the forecast's points read in it. */
  timezone: string
  /** The checkpoint whose badge is lit, when the page shares it with « Heure par heure » (WEB-117). */
  selectedCheckpoint?: number | null
  onSelectCheckpoint?: (index: number | null) => void
  /** The forecasts by map item id (`rideMapWinds`): the profile's tooltip says the wind on « Tous ». */
  forecasts: ReadonlyMap<string, MapItemWind>
  highlightedItemId: string | null
  onItemHover: (itemId: string | null) => void
  selectedItemId: string | null
  onItemSelect: (itemId: string) => void
}) {
  const { t } = useTranslation()
  // Always called: on « Tous » only its `options` are read, the layers it can offer
  const mode = useWindColorMode({
    tracks: layerGroup?.route?.tracks,
    leg: layerGroup?.leg,
    attribution,
    subject: 'group',
    timezone,
    openIndex: selectedCheckpoint,
    onOpenChange: onSelectCheckpoint,
  })
  const { selection, setSelection, mapBoxRef, selectFromList } = useWaypointSelection()

  const chosen = grouped
    ? {
        itemId: layerGroup?.itemId ?? null,
        label: layerGroup?.label,
        colorBy: mode.plannerColorBy,
        ...mode.mapProps,
        fullscreenPath: layerGroup?.fullscreenPath(mode.colorBy),
        waypointSelection: selection,
        onWaypointSelectionChange: setSelection,
      }
    : undefined

  const mapHeight = useMapHeight('sticky')
  const route = grouped ? layerGroup?.route : undefined

  const control = grouped
    ? {
        value: mode.colorBy as LineModeOption,
        options: (layerGroup ? mode.options : []) as LineModeOption[],
        onChange: (next: LineModeOption) => mode.setColorBy(next as ColorByOption),
      }
    : {
        value: 'routes' as LineModeOption,
        options: (layerGroup ? ['routes', ...mode.options] : ['routes']) as LineModeOption[],
        onChange: (next: LineModeOption) => {
          if (next !== 'routes') onLayer(next as ColorByOption)
        },
      }

  return (
    <Stack gap="xs">
      <ErrorBoundary variant="inline">
        <Box ref={mapBoxRef}>
          <DeferredMap height={framedMapHeight(mapHeight)}>
            <RoutesMapView
              variant="sticky"
              items={items}
              teamSlug={teamSlug}
              highlightedItemId={highlightedItemId}
              onItemHover={onItemHover}
              selectedItemId={selectedItemId}
              onItemSelect={onItemSelect}
              forecasts={forecasts}
              // A single trace's only (WEB-146)
              kmMarkers={items.length === 1}
              chosen={chosen}
            />
          </DeferredMap>
        </Box>
      </ErrorBoundary>
      <ColorByControl {...control} testId="ride-map-mode" />
      {route && (
        <>
          {route.elevationState === ElevationState.PENDING && (
            <Text size="xs" c="dimmed">
              {t('routes.detail.elevationRefining')}
            </Text>
          )}
          <RouteSurfaceSummary tracks={route.tracks} />
          <RouteWaypointList
            waypoints={route.waypoints}
            selected={selection?.waypoint ?? null}
            onSelect={selectFromList}
          />
        </>
      )}
    </Stack>
  )
}
