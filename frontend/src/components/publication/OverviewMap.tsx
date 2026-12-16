import { lazy } from 'react'
import type { RouteClimbLayer } from '@/components/route/RouteMapView'
import type { ClimbFocus } from '@/lib/climbSections'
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
import type { MapRouteItem, RoutesMapViewProps } from '@/components/route/RoutesMapView'
import type { RouteMapColorBy } from '@/components/route/RouteMapPanel'
import { RouteSurfaceSummary } from '@/components/route/RouteSurfaceSummary'
import { RouteWaypointList } from '@/components/route/RouteWaypointList'
import { framedMapHeight } from '@/components/route/routeMapLayout'
import { useMapHeight } from '@/hooks/useResponsive'
import { useWaypointSelection } from '@/hooks/useWaypointSelection'
import { useWindColorMode } from '@/hooks/useWindColorMode'
import type { WindLegendSubject } from '@/lib/traceLegend'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'

// Lazy load the map component (pulls in map-vendor ~1MB and chart-vendor ~150KB)
const RoutesMapView = lazy(() =>
  import('@/components/route/RoutesMapView').then((m) => ({ default: m.RoutesMapView }))
)

/**
 * The child whose layers the map offers: the one chosen in the bar, else the page's pick for
 * « Tous » (docs/LEDGER_*.md WEB-310, WEB-328).
 */
export interface OverviewLayerChild {
  /** Its title, as on the bar: names its trace in the legend. */
  label: string
  /** Its map item. */
  itemId: string
  /** From the page's `/routes/bulk` read, or the child's own read when the page has one (a trip's stage, WEB-329); undefined while it loads. */
  route: RouteDetailDto | undefined
  /** Its leg, only when the wind modes are on offer (the page decides). */
  leg: WeatherLegDto | undefined
  /** Its fullscreen map, in the mode the line is in. */
  fullscreenPath: (colorBy: RouteMapColorBy) => string
}

/** What « Tous » draws on every trace at once: the page's (docs/LEDGER_*.md WEB-328). */
export interface OverviewAllModes {
  /** Its modes, the default first: a ride's « Parcours »; a trip's « Étapes | Météo | Difficulté ». */
  options: readonly LineModeOption[]
  value: LineModeOption
  /** One of `options` chosen; any other mode is the layer child's, sent to `onLayer`. */
  onChange: (mode: LineModeOption) => void
  /** What the mode on screen asks of the map on « Tous » (a trip's wind colouring and legend); never with a child chosen. */
  map?: Pick<RoutesMapViewProps, 'winds' | 'windColoring' | 'windAttribution' | 'windLegend'>
}

export interface OverviewMapProps {
  /** One per trace, stable across hovers (the map would refetch and refit on a new array). */
  items: MapRouteItem[]
  teamSlug: string
  /** A child is chosen in the bar: its layers, without the modes of « Tous ». */
  childChosen: boolean
  layerChild?: OverviewLayerChild
  /** On « Tous », a layer mode was asked for: the page opens `layerChild` in it. */
  onLayer: (colorBy: ColorByOption) => void
  allModes: OverviewAllModes
  /** Whose speed the wind legend speaks of. */
  subject: Extract<WindLegendSubject, 'group' | 'stage'>
  /** The mode switch's test id: `ride-map-mode`, `trip-map-mode`. */
  modeTestId: string
  /** The page's rule (a ride: a single trace; a trip: not in a wind mode). */
  kmMarkers: boolean
  /** The forecast's credit, owed while the wind colours the line. */
  attribution?: WeatherAttributionDto
  /** The zone the passages of the forecast's points read in. */
  timezone: string
  /** The checkpoint whose badge is lit, when the page shares it with « Heure par heure » (WEB-117). */
  selectedCheckpoint?: number | null
  onSelectCheckpoint?: (index: number | null) => void
  /** The forecasts by map item id: the profile's tooltip says the wind on « Tous ». */
  forecasts: ReadonlyMap<string, MapItemWind>
  highlightedItemId: string | null
  onItemHover: (itemId: string | null) => void
  selectedItemId: string | null
  onItemSelect: (itemId: string) => void
  /** The chosen child's climbs (WEB-340): the map's layer and the zoom on the open one. */
  climbs?: { layer: RouteClimbLayer; focus: ClimbFocus | null }
}

/**
 * The one map of a publication of several children — « Tous » and each child alike, on the same
 * instance (docs/LEDGER_*.md WEB-310, WEB-328). « Tous »: one trace per item, under the page's
 * switch (`allModes`) completed with the layers of `layerChild`, which are open to whoever reads
 * the page: choosing one goes to the child's address in that mode (`onLayer`). With a child chosen:
 * its trace in the mode of `?color=` (the grade by default, WEB-178 revisited), with its profile,
 * waypoints and fullscreen map, the other routes hidden until ticked in the legend; a child without
 * route leaves every trace neutral and offers no layer.
 */
export function OverviewMap({
  items,
  teamSlug,
  childChosen,
  layerChild,
  onLayer,
  allModes,
  subject,
  modeTestId,
  kmMarkers,
  attribution,
  timezone,
  selectedCheckpoint,
  onSelectCheckpoint,
  forecasts,
  highlightedItemId,
  onItemHover,
  selectedItemId,
  onItemSelect,
  climbs,
}: OverviewMapProps) {
  const { t } = useTranslation()
  // Always called: on « Tous » only its `options` are read, the layers it can offer
  const mode = useWindColorMode({
    tracks: layerChild?.route?.tracks,
    leg: layerChild?.leg,
    attribution,
    subject,
    timezone,
    openIndex: selectedCheckpoint,
    onOpenChange: onSelectCheckpoint,
  })
  const { selection, setSelection, mapBoxRef, selectFromList } = useWaypointSelection()

  const chosen = childChosen
    ? {
        itemId: layerChild?.itemId ?? null,
        label: layerChild?.label,
        colorBy: mode.plannerColorBy,
        ...mode.mapProps,
        fullscreenPath: layerChild?.fullscreenPath(mode.colorBy),
        waypointSelection: selection,
        onWaypointSelectionChange: setSelection,
        climbLayer: climbs?.layer,
        focus: climbs?.focus,
      }
    : undefined

  const mapHeight = useMapHeight('sticky')
  const route = childChosen ? layerChild?.route : undefined

  const own = allModes.options
  const control = childChosen
    ? {
        value: mode.colorBy as LineModeOption,
        options: (layerChild ? mode.options : []) as LineModeOption[],
        onChange: (next: LineModeOption) => mode.setColorBy(next as ColorByOption),
      }
    : {
        value: allModes.value,
        options: [
          ...own,
          ...(layerChild ? (mode.options as LineModeOption[]).filter((o) => !own.includes(o)) : []),
        ],
        onChange: (next: LineModeOption) => {
          if (own.includes(next)) allModes.onChange(next)
          else onLayer(next as ColorByOption)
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
              kmMarkers={kmMarkers}
              {...(childChosen ? undefined : allModes.map)}
              chosen={chosen}
            />
          </DeferredMap>
        </Box>
      </ErrorBoundary>
      <ColorByControl {...control} testId={modeTestId} />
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
