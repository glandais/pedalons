import { lazy, useCallback, useMemo, useRef, useState } from 'react'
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
import { useClimbSelection } from '@/hooks/useClimbSelection'
import { useMediaMatch } from '@/hooks/useResponsive'
import { climbRefs as toClimbRefs } from '@/lib/climbSections'
import { ClimbDetail } from './climbs/ClimbDetail'
import { ClimbList } from './climbs/ClimbList'
import { CLIMB_PANEL_WIDE, ClimbPanel } from './climbs/ClimbPanel'
import { FormattedDate } from '@/components/common/FormattedDate'
import { TagList } from '@/components/tag'

/** The least margin (m) the zoom on a climb leaves on each side. */
const CLIMB_FOCUS_MIN_MARGIN = 300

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
  const climbRefs = useMemo(() => toClimbRefs(route.tracks), [route.tracks])
  const [climbsVisible, setClimbsVisible] = useState(false)
  const { open, openClimb, close, origin } = useClimbSelection(climbRefs.length)
  const wide = useMediaMatch(CLIMB_PANEL_WIDE)
  const climbsRef = useRef<HTMLDivElement>(null)
  const openRef = climbRefs.find((ref) => ref.number === open)
  const scrollBehavior = (): ScrollBehavior =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const openFromList = (number: number) => {
    openClimb(number, 'list')
    if (wide) {
      mapBoxRef.current?.scrollIntoView?.({ block: 'nearest', behavior: scrollBehavior() })
    }
  }
  const closeDetail = useCallback(() => {
    const was = open
    const from = origin.current
    close()
    if (!wide || was === null) return
    if (from === 'list') {
      // Opened from the list, which takes the place back: bring it into view, focus its row
      climbsRef.current?.scrollIntoView?.({ block: 'start', behavior: scrollBehavior() })
      climbsRef.current
        ?.querySelector<HTMLElement>(`[data-climb="${was}"]`)
        ?.focus({ preventScroll: true })
      return
    }
    // Opened from the map: stay on it, give the focus back to the climb's badge when it is drawn
    requestAnimationFrame(() =>
      mapBoxRef.current
        ?.querySelector<HTMLElement>(`[data-testid="route-climb-badge"][data-climb="${was}"]`)
        ?.focus({ preventScroll: true })
    )
  }, [open, close, origin, wide, mapBoxRef])
  // The map and the profile zoom on the open climb, a margin of 5 % of the climb around it (at
  // least a few hundred metres, so a short one is not on the edge)
  const focus = useMemo(() => {
    if (!openRef || !wide) return null
    const { startDistance: S, endDistance: E } = openRef.climb
    const margin = Math.max(CLIMB_FOCUS_MIN_MARGIN, 0.05 * (E - S))
    return {
      min: Math.max(0, S - margin),
      max: Math.min(route.distance, E + margin),
      trackIndex: openRef.trackIndex,
    }
  }, [openRef, wide, route.distance])
  const panelLabel = openRef
    ? (openRef.climb.name ?? t('routes.detail.climbs.unnamed', { number: openRef.number }))
    : ''

  return (
    <Stack>
      {/* Interactive Map with Elevation Chart */}
      <Group ref={mapBoxRef} wrap="nowrap" align="stretch" gap="md">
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
                climbLayer={{
                  refs: climbRefs,
                  visible: climbsVisible,
                  open,
                  onOpen: (number) => openClimb(number, 'map'),
                  onToggle: setClimbsVisible,
                }}
                focus={focus}
              />
            </DeferredMap>
          </ErrorBoundary>
        </Box>
        <ClimbPanel
          opened={openRef !== undefined}
          mapHeight={mapHeight}
          label={panelLabel}
          focusOnOpen={origin.current === 'list'}
          onClose={closeDetail}
        >
          {openRef && <ClimbDetail climb={openRef} tracks={route.tracks} onBack={closeDetail} />}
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
        refs={climbRefs}
        open={open}
        onOpen={(number) => openFromList(number)}
        sectionRef={climbsRef}
      />
    </Stack>
  )
}
