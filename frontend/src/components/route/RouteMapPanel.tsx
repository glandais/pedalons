import { lazy } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Skeleton, Stack, Text } from '@mantine/core'
import {
  ElevationState,
  type RouteDetailDto,
  type WeatherAttributionDto,
  type WeatherLegDto,
} from '@/api/dto'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { DeferredMap } from '@/components/map/DeferredMap'
import { ColorModeControls } from '@/components/route/ColorModeControls'
import { RouteWaypointList } from '@/components/route/RouteWaypointList'
import { framedMapHeight } from '@/components/route/routeMapLayout'
import type { WindLegendSubject } from '@/lib/traceLegend'
import { useMapHeight, type MapHeightVariant } from '@/hooks/useResponsive'
import { useWaypointSelection } from '@/hooks/useWaypointSelection'
import { useWindColorMode } from '@/hooks/useWindColorMode'
import { paths } from '@/config/paths'
import type { ClimbFocus } from '@/lib/climbSections'
import type { RouteClimbLayer } from '@/components/route/RouteMapView'
import type { PlannerColorBy } from '@/lib/plannerSurface'

/**
 * What colours the line: the planner's modes, plus the wind of the leg (WEB-115). The panel's own
 * type: `PlannerColorBy` serves the planner and every route view, which have no wind.
 */
export type RouteMapColorBy = PlannerColorBy | 'wind' | 'difficulty'

// Lazy: the map pulls in map-vendor (~1 MB) and the elevation chart chart-vendor.
const RouteMapView = lazy(() =>
  import('@/components/route/RouteMapView').then((m) => ({ default: m.RouteMapView }))
)

/**
 * The single route of a solo ride or a trip stage (docs/LEDGER_*.md WEB-155): the map with its
 * profile and a way to full screen; what to do with it (« GPS ») is the page's header
 * (docs/LEDGER_*.md WEB-203). While the route's elevation is still being refined, says so.
 *
 * With a `leg` that has a forecast, a « Météo » mode colours the line by the wind (ledger WEB-115,
 * plan 2026-10-24-weather-on-map.md): exclusive of the grade and the surface, never the default,
 * the profile staying on the grade. The leg losing its forecast falls back to the grade. The same
 * mode puts a badge at every forecast point, its detail a click away, and a drop where rain becomes
 * likely, the km markers giving way to them (ledger WEB-116). A solo ride's page shares the badge
 * whose popup is open with the row selected in its « Heure par heure » (`selectedCheckpoint`,
 * ledger WEB-117), and opens its own fullscreen map in the current mode (`fullscreenPath`).
 */
export function RouteMapPanel({
  teamSlug,
  routeSlug,
  route,
  leg,
  attribution,
  timezone,
  selectedCheckpoint,
  onSelectCheckpoint,
  fullscreenPath,
  heightVariant,
  subject = 'group',
  climbLayer,
  focus,
}: {
  teamSlug: string
  routeSlug: string
  /** From the ride's one `/routes/bulk` read; undefined while it loads. */
  route: RouteDetailDto | undefined
  /**
   * The group's leg of the forecast, only when the wind mode is on offer (`hasWindForecast`, a ride
   * neither finished nor cancelled): the page decides.
   */
  leg?: WeatherLegDto
  /** The forecast's credit, owed while the wind colours the line. */
  attribution?: WeatherAttributionDto
  /** The ride's zone: the passages of the forecast's points read in it. */
  timezone?: string
  /**
   * The checkpoint (its `index`) whose badge is lit and popup open in the Météo mode, when the
   * page holds it; left out, the badges keep their own.
   */
  selectedCheckpoint?: number | null
  /** A badge opened (its `index`) or its popup closed (`null`). */
  onSelectCheckpoint?: (index: number | null) => void
  /** The fullscreen map, opened in the mode the line is in; the route's own map without it. */
  fullscreenPath?: (colorBy: RouteMapColorBy) => string
  /** The map's height, `RouteMapView`'s (`full` when left out); `sticky` on a solo ride's page. */
  heightVariant?: MapHeightVariant
  /** Whose speed the wind legend says the passages assume by default: a group's or a stage's. */
  subject?: Extract<WindLegendSubject, 'group' | 'stage'>
  /** The route's climbs as a layer of the map, switched in its legend (WEB-340). */
  climbLayer?: RouteClimbLayer
  /** The stretch of the route the map and the profile zoom on (an open climb's). */
  focus?: ClimbFocus | null
}) {
  const { t } = useTranslation()
  const mode = useWindColorMode({
    tracks: route?.tracks,
    leg,
    attribution,
    subject,
    timezone,
    openIndex: selectedCheckpoint,
    onOpenChange: onSelectCheckpoint,
  })
  const { selection, setSelection, mapBoxRef, selectFromList } = useWaypointSelection()
  const placeholderHeight = framedMapHeight(useMapHeight(heightVariant ?? 'full'))
  return (
    <Stack gap="md">
      <ErrorBoundary variant="inline">
        {route ? (
          <>
            <Box ref={mapBoxRef}>
              <DeferredMap height={placeholderHeight}>
                <RouteMapView
                  route={route}
                  fullscreenPath={
                    fullscreenPath
                      ? fullscreenPath(mode.colorBy)
                      : paths.routeMap(teamSlug, routeSlug)
                  }
                  colorBy={mode.plannerColorBy}
                  {...mode.mapProps}
                  waypointSelection={selection}
                  onWaypointSelectionChange={setSelection}
                  // A ride's map keeps its profile laid over it, unlike a route's sheet
                  profilePlacement="overlay"
                  heightVariant={heightVariant}
                  climbLayer={climbLayer}
                  focus={focus}
                />
              </DeferredMap>
            </Box>
            {route.elevationState === ElevationState.PENDING && (
              <Text size="xs" c="dimmed">
                {t('routes.detail.elevationRefining')}
              </Text>
            )}
            <ColorModeControls mode={mode} tracks={route.tracks} />
            <RouteWaypointList
              waypoints={route.waypoints}
              selected={selection?.waypoint ?? null}
              onSelect={selectFromList}
            />
          </>
        ) : (
          <Skeleton height={placeholderHeight} radius="md" />
        )}
      </ErrorBoundary>
    </Stack>
  )
}
