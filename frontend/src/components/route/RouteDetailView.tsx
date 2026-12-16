import { lazy } from 'react'
import { useTranslation } from 'react-i18next'
import { IconMap, IconArrowUp, IconArrowDown } from '@tabler/icons-react'
import { Box, Group, Stack, Text, Badge } from '@mantine/core'
import {
  ElevationState,
  type RouteDetailDto,
  type WeatherAttributionDto,
  type WeatherLegDto,
} from '@/api/dto'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { DeferredMap } from '@/components/map/DeferredMap'
import { framedMapWithProfileHeight } from './routeMapLayout'
import { ColorModeControls } from './ColorModeControls'
import type { ColorByOption } from './ColorByControl'
import { RouteWaypointList } from './RouteWaypointList'
import { useMapHeight } from '@/hooks/useResponsive'
import { useWaypointSelection } from '@/hooks/useWaypointSelection'
import { useWindColorMode } from '@/hooks/useWindColorMode'
import { useUnits } from '@/hooks/useUnits'
import { scrollBehavior, useClimbView } from '@/hooks/useClimbView'
import { HEADER_OFFSET } from '@/hooks/useScrollToListTop'
import { ClimbDetail } from './climbs/ClimbDetail'
import { ClimbList } from './climbs/ClimbList'
import { CLIMB_PANEL_WIDE, ClimbPanel } from './climbs/ClimbPanel'
import { FormattedDate } from '@/components/common/FormattedDate'
import { TagList } from '@/components/tag'

// Lazy: the map pulls in map-vendor (~1 MB) and the elevation chart chart-vendor.
const RouteMapView = lazy(() => import('./RouteMapView').then((m) => ({ default: m.RouteMapView })))

interface RouteDetailViewProps {
  route: RouteDetailDto
  /** Show route info section with visibility and surface type (default: true) */
  showInfo?: boolean
  /**
   * When set, the map shows a fullscreen action linking to this path (built via paths.xxx) — or to
   * the path this builds for the mode the line is in (a stage's map, ledger WEB-118).
   */
  fullscreenPath?: string | ((colorBy: ColorByOption) => string)
  /**
   * A leg with a forecast offers the Météo mode (a trip stage's, WEB-118): the line by the wind, a
   * badge per forecast point, the legend and the credit. The page decides (`stageWindLeg`).
   */
  windLeg?: WeatherLegDto
  /** The forecast's credit, owed while the wind colours the line. */
  windAttribution?: WeatherAttributionDto
  /** The stage's zone: the passages of the forecast's points read in it. */
  timezone?: string
  /** What the page sets just above the climbs: a stage's forecast, under its map (WEB-143). */
  beforeClimbs?: React.ReactNode
}

/**
 * Detailed route view component showing map, stats, info, and climbs, on RouteDetailPage. The
 * route's actions, « GPS » first, are the page's header (docs/LEDGER_*.md WEB-203).
 */
export function RouteDetailView({
  route,
  showInfo = true,
  fullscreenPath,
  windLeg,
  windAttribution,
  timezone,
  beforeClimbs,
}: RouteDetailViewProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const mode = useWindColorMode({
    tracks: route.tracks,
    leg: windLeg,
    attribution: windAttribution,
    subject: 'stage',
    timezone,
  })
  const { selection, setSelection, mapBoxRef, selectFromList } = useWaypointSelection()
  const mapHeight = useMapHeight('full')

  // The climbs: a layer of the map, their detail in a panel, the open one in the URL (WEB-339)
  const climbs = useClimbView({
    tracks: route.tracks,
    distance: route.distance,
    wideQuery: CLIMB_PANEL_WIDE,
    mapBoxRef,
    onOpenedFromList: () =>
      mapBoxRef.current?.scrollIntoView?.({
        block: 'nearest',
        behavior: scrollBehavior(),
      }),
  })

  return (
    <Stack>
      {/* Interactive Map with Elevation Chart */}
      {/* Scrolled to when a climb or a waypoint of the lists is chosen: under the sticky header, not behind */}
      <Group
        ref={mapBoxRef}
        wrap="nowrap"
        align="stretch"
        gap="md"
        style={{ scrollMarginTop: HEADER_OFFSET }}
      >
        <Box style={{ flex: 1, minWidth: 0 }}>
          <ErrorBoundary variant="inline">
            <DeferredMap height={framedMapWithProfileHeight(mapHeight)}>
              <RouteMapView
                route={route}
                fullscreenPath={
                  typeof fullscreenPath === 'function'
                    ? fullscreenPath(mode.colorBy)
                    : fullscreenPath
                }
                colorBy={mode.plannerColorBy}
                {...mode.mapProps}
                waypointSelection={selection}
                onWaypointSelectionChange={setSelection}
                climbLayer={climbs.layer}
                focus={climbs.focus}
              />
            </DeferredMap>
          </ErrorBoundary>
        </Box>
        <ClimbPanel
          opened={climbs.openRef !== undefined}
          mapHeight={mapHeight}
          label={climbs.label}
          focusOnOpen={climbs.fromList}
          onClose={climbs.close}
        >
          {climbs.openRef && (
            <ClimbDetail climb={climbs.openRef} tracks={route.tracks} onBack={climbs.close} />
          )}
        </ClimbPanel>
      </Group>

      {route.elevationState === ElevationState.PENDING && (
        <Text size="xs" c="dimmed">
          {t('routes.detail.elevationRefining')}
        </Text>
      )}

      {/* « Pente | Revêtement », plus « Météo » with a forecast (WEB-118) */}
      <ColorModeControls mode={mode} tracks={route.tracks} />

      {/* Stats - compact inline display */}
      <Group gap="xl" wrap="wrap">
        <Group gap="xs">
          <IconMap size={24} color="var(--mantine-primary-color-filled)" />
          <Box>
            <Text size="xs" c="dimmed">
              {t('routes.detail.stats.distance')}
            </Text>
            <Text size="lg" fw={700}>
              {distance(route.distance)}
            </Text>
          </Box>
        </Group>

        <Group gap="xs">
          <IconArrowUp size={24} color="var(--mantine-color-green-text)" />
          <Box>
            <Text size="xs" c="dimmed">
              {t('routes.detail.stats.elevationGain')}
            </Text>
            <Text size="lg" fw={700}>
              {elevation(route.elevationGain)}
            </Text>
          </Box>
        </Group>

        <Group gap="xs">
          <IconArrowDown size={24} color="var(--mantine-color-red-text)" />
          <Box>
            <Text size="xs" c="dimmed">
              {t('routes.detail.stats.elevationLoss')}
            </Text>
            <Text size="lg" fw={700}>
              {elevation(route.elevationLoss)}
            </Text>
          </Box>
        </Group>
      </Group>

      {/* Route Info - compact inline badges */}
      {showInfo && (
        <Group gap="sm" wrap="wrap">
          {route.surfaceType && (
            <Badge color="green" variant="light" size="lg">
              {t(
                `routes.surfaceType.${route.surfaceType satisfies 'ROAD' | 'GRAVEL' | 'MTB' | 'MIXED'}`
              )}
            </Badge>
          )}
          <Badge color="gray" variant="light" size="lg">
            {t(
              `visibility.${route.visibility.toLowerCase() as 'public' | 'public_unlisted' | 'team'}`
            )}
          </Badge>
          <Text size="sm" c="dimmed">
            {t('routes.detail.info.createdAt')}: <FormattedDate date={route.createdAt} />
          </Text>
        </Group>
      )}

      {/* The route's team tags. Not on a stage (`showInfo` off): tags stay on the route (plan D15). */}
      {showInfo && <TagList tags={route.tags} />}

      <RouteWaypointList
        waypoints={route.waypoints}
        selected={selection?.waypoint ?? null}
        onSelect={selectFromList}
      />

      {beforeClimbs}

      <ClimbList
        refs={climbs.refs}
        open={climbs.open}
        onOpen={climbs.openFromList}
        sectionRef={climbs.listRef}
      />
    </Stack>
  )
}
