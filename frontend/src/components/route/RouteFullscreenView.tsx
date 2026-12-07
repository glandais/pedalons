import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { IconArrowLeft } from '@tabler/icons-react'
import { ActionIcon, Box, Center, Text } from '@mantine/core'
import type { WeatherAttributionDto, WeatherLegDto } from '@/api/dto'
import { TraceLegendControl } from '@/components/map/TraceLegend'
import type { TraceLegendContent, WindLegendSubject } from '@/lib/traceLegend'
import { getOverlayBg } from '@/lib/colors'
import { attributionHtml } from '@/lib/weatherOnRoute'
import { useForecastWinds, useRouteWindColors } from '@/hooks/useRouteWindColors'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { useMapChartZoomSync } from '@/hooks/useMapChartZoomSync'
import { MapFullscreenShell } from '@/components/map/MapFullscreenShell'
import { DepartureLine } from '@/components/common/DepartureLine'
import { hasSurfaces } from '@/lib/trackSurface'
import type { PlannerColorBy } from '@/lib/plannerSurface'
import type { WaypointSelection } from '@/lib/waypoints'
import { useRouteSurfaceColors } from '@/hooks/useRouteSurfaceColors'
import { withMapColor } from '@/hooks/filters/mapColorFilters'
import { RouteTrackMap } from './RouteTrackMap'
import { ElevationChart } from './ElevationChart'
import { TraceScale } from './TraceScale'
import { ColorByControl, type ColorByOption } from './ColorByControl'
import type { MappableRoute } from './RouteMapView'

// Lazy, as on the group's page: the forecast's points, in the Météo mode only.
const WeatherCheckpointMarkers = lazy(() =>
  import('@/components/weather/WeatherCheckpointMarkers').then((m) => ({
    default: m.WeatherCheckpointMarkers,
  }))
)

/** A route rich enough for the fullscreen toolbar's distance / D+ / D− readout. */
export type FullscreenRoute = MappableRoute & {
  elevationGain: number
  elevationLoss: number
}

export interface RouteFullscreenViewProps {
  route: FullscreenRoute
  /** Title shown in the toolbar (the route/stage/track name). */
  title: string
  /**
   * The departure under the title, one compact line in the one format « sam. 12 avr. · 09:00 »
   * (ledger `BRAND-8`): the ride's, the group's own (`startFor(ride, group)`) on a group's map, the
   * stage's. Read in `zone`, the entity's.
   */
  departure?: { date: string; zone: string | null | undefined }
  /**
   * Locale-aware path to return to (built by the page via paths.xxx), the page that opens the map,
   * with the current mode (`?color=`). Reached from within the app, the back button goes back in
   * history instead while the mode is unchanged.
   */
  backTo: string
  /**
   * The mode the line is coloured in, when the page holds it (the group's map reads it from its
   * URL, ledger WEB-117). A mode the route cannot offer — no surface, no `windLeg` — reads as the
   * grade. Left out, the view keeps its own, starting on the grade.
   */
  colorBy?: ColorByOption
  onColorByChange?: (colorBy: ColorByOption) => void
  /**
   * A leg with a forecast offers the Météo mode (WEB-115/116 on the group's page): the line by the
   * wind, a badge per forecast point with its popup, the legend and the forecast's credit; the
   * profile keeps its grade, the wind as a band under it (WEB-129).
   */
  windLeg?: WeatherLegDto
  /** The forecast's credit, owed while the wind colours the line. */
  windAttribution?: WeatherAttributionDto
  /** Whose speed the legend speaks of when the passages assume the default: a group, a stage. */
  windSubject?: WindLegendSubject
  /** The ride's or the stage's zone: the passages of the forecast's points read in it. */
  timezone?: string
}

/**
 * Fullscreen route viewer à la prendslaroue: a slim toolbar, a map filling the viewport, and a
 * fixed elevation strip pinned below it. Cursor sync (map ↔ chart) plus bidirectional zoom/pan
 * sync via {@link useMapChartZoomSync}; hover updates are suppressed while either side is driving
 * the other so the crosshair doesn't jump mid-gesture.
 */
export function RouteFullscreenView({
  route,
  title,
  departure,
  backTo,
  colorBy: controlledColorBy,
  onColorByChange,
  windLeg,
  windAttribution,
  windSubject,
  timezone,
}: RouteFullscreenViewProps) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const colorScheme = useResolvedColorScheme()
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number>(-1)
  const [ownColorBy, setOwnColorBy] = useState<ColorByOption>('grade')
  const requested = controlledColorBy ?? ownColorBy
  // The mode the map was opened in, which the page behind it in history holds
  const [openedIn] = useState(requested)
  const setColorBy = (next: ColorByOption) => {
    if (controlledColorBy === undefined) setOwnColorBy(next)
    onColorByChange?.(next)
  }
  const withSurface = hasSurfaces(route.tracks)
  const options: ColorByOption[] = ['grade']
  if (withSurface) options.push('surface')
  if (windLeg) options.push('wind', 'difficulty')
  // A mode the route cannot offer (a link's `?color=`, a forecast gone) reads as the grade
  const colorBy: ColorByOption = options.includes(requested) ? requested : 'grade'
  const wind = (colorBy === 'wind' || colorBy === 'difficulty') && windLeg ? windLeg : undefined
  const planner: PlannerColorBy = colorBy === 'surface' ? 'surface' : 'grade'
  const [waypointSelection, setWaypointSelection] = useState<WaypointSelection | null>(null)
  const {
    surfaceAt,
    surfaceLabelAt,
    lineColorAt: surfaceColorAt,
  } = useRouteSurfaceColors(route.tracks, planner)
  const { lineColorAt: windColorAt, profileWind } = useRouteWindColors(
    route.tracks,
    wind,
    colorBy === 'difficulty' ? 'difficulty' : 'wind'
  )
  const forecastWinds = useForecastWinds(route.tracks, windLeg)
  const lineColorAt = windColorAt ?? surfaceColorAt
  const legend: TraceLegendContent = wind
    ? {
        mode: colorBy === 'difficulty' ? 'difficulty' : 'wind',
        leg: wind,
        subject: windSubject,
        attribution: windAttribution,
        unknownWind: forecastWinds?.some((w) => !w),
      }
    : surfaceAt
      ? { mode: 'surface', tracks: route.tracks }
      : { mode: 'grade' }

  const {
    mapRef,
    chartRef,
    mapMoving,
    chartMoving,
    onMapMoveStart,
    onMapMoveEnd,
    onChartMoveStart,
    onChartMoveComplete,
  } = useMapChartZoomSync(route)

  // Ignore hover while a zoom/pan gesture is driving the counterpart view. Left unmemoized so the
  // React Compiler can optimize it (manual useCallback over ref reads is rejected by lint).
  const handleHoverPoint = (index: number) => {
    if (mapMoving.current || chartMoving.current) return
    setHoveredPointIndex(index)
  }

  const trackPoints = route.tracks.flatMap((track) => track.line.coordinates)

  if (trackPoints.length === 0) {
    return (
      <Center h="100dvh" bg="var(--mantine-color-body)">
        <Text c="dimmed">{t('map.noTrackData')}</Text>
      </Center>
    )
  }

  const stripBg = getOverlayBg(colorScheme, true)

  // The page returned to opens in the mode the map is in: the link carries it (`?color=`).
  const backPath = withMapColor(backTo, colorBy)
  // The router's first entry has the key 'default': anything else was reached by an in-app
  // navigation, so there is a page of ours to go back to — in history while the mode is the one the
  // map opened in (that entry already holds it), in its place otherwise, as history cannot be
  // rewritten behind us. A modified click keeps the link.
  const handleBack = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (location.key === 'default' || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    if (requested === openedIn) navigate(-1)
    else navigate(backPath, { replace: true })
  }

  return (
    <MapFullscreenShell
      titleAsHeading
      leading={
        <ActionIcon
          component={PrefetchLink}
          to={backPath}
          onClick={handleBack}
          variant="subtle"
          size="lg"
          aria-label={t('actions.back')}
        >
          <IconArrowLeft size={20} />
        </ActionIcon>
      }
      title={title}
      subtitle={
        departure && (
          <DepartureLine date={departure.date} zone={departure.zone} size="sm" withDay truncate />
        )
      }
      stats={{
        distance: route.distance,
        gain: route.elevationGain,
        loss: route.elevationLoss,
      }}
      // The grade / surface switch of the route sheet (WEB-100 C1b), once the route has its surface,
      // and the Météo mode with a forecast (WEB-117) — nothing with a single mode
      actionsBelowOnPhone
      actions={
        // Only with two modes or more: an empty second row would still take its room on a phone
        options.length > 1 && (
          <ColorByControl
            value={colorBy}
            onChange={setColorBy}
            options={options}
            testId="route-fullscreen-color-by"
          />
        )
      }
      bottom={
        // Fixed elevation strip below the map (no overlap), its scale above the profile
        <Box
          style={{
            flexShrink: 0,
            borderTop: '1px solid var(--mantine-color-default-border)',
            backgroundColor: stripBg,
          }}
        >
          <TraceScale
            content={legend}
            tracks={route.tracks}
            forecastWinds={forecastWinds}
            hoveredPointIndex={hoveredPointIndex}
          />
          <Box h={160}>
            <ElevationChart
              ref={chartRef}
              route={route}
              hoveredPointIndex={hoveredPointIndex}
              onHoverPoint={handleHoverPoint}
              filled
              colorBy={surfaceAt ? 'surface' : 'grade'}
              surfaceAt={surfaceAt}
              surfaceLabelAt={surfaceLabelAt}
              wind={profileWind}
              forecastWinds={forecastWinds}
              selectedWaypoint={waypointSelection?.waypoint ?? null}
              onSelectWaypoint={(waypoint) => setWaypointSelection({ waypoint, from: 'profile' })}
              zoom={{
                onMoveStart: onChartMoveStart,
                onMoveComplete: onChartMoveComplete,
              }}
            />
          </Box>
        </Box>
      }
    >
      <RouteTrackMap
        route={route}
        mapRef={mapRef}
        hoveredPointIndex={hoveredPointIndex}
        onHoverPoint={handleHoverPoint}
        fitPadding={50}
        controls={<TraceLegendControl content={legend} />}
        lineColorAt={lineColorAt}
        lineAttribution={wind && windAttribution ? attributionHtml(windAttribution) : undefined}
        overlays={
          wind && (
            <Suspense fallback={null}>
              <WeatherCheckpointMarkers tracks={route.tracks} leg={wind} timezone={timezone} />
            </Suspense>
          )
        }
        kmMarkers={!wind}
        waypointSelection={waypointSelection}
        onWaypointSelect={setWaypointSelection}
        onMoveStart={onMapMoveStart}
        onMoveEnd={onMapMoveEnd}
      />
    </MapFullscreenShell>
  )
}
