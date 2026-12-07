import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Group, SegmentedControl, Text } from '@mantine/core'
import { useThemePalette } from '@/lib/mapPalette'
import type { WaypointDto } from '@/api/dto'
import type { PlannerMappable, SurfaceClass, SurfaceStats } from '@/lib/planner'
import {
  SURFACE_CLASS_LABEL_KEYS,
  isDashedClass,
  plannerSurfaceColors,
  presentSurfaceClasses,
  type PlannerColorBy,
} from '@/lib/plannerSurface'
import { TraceSwatch } from '../map/TraceSwatch'
import { ElevationChart } from '../route/ElevationChart'
import { TraceScale } from '../route/TraceScale'

interface PlannerElevationStripProps {
  /** The profile of `route` (lib/planner.ts plannerRouteToMappable); null when its elevations are unknown. */
  mappable: PlannerMappable | null
  /** Index in the profile of the entry hovered (on the map or on the profile); -1 for none. */
  hoveredIndex: number
  onHoverIndex: (index: number) => void
  /** Height of the chart body, in px. */
  height: number
  /** What the profile is coloured by; the control that changes it is shown when `onColorByChange` is. */
  colorBy?: PlannerColorBy
  onColorByChange?: (colorBy: PlannerColorBy) => void
  /** Length of the route by surface class: the legend and the summary of the surface mode. */
  surfaceStats?: SurfaceStats
  /** The route point whose form is open, highlighted on the profile (one of `mappable.waypoints`). */
  selectedWaypoint?: WaypointDto | null
  /** A click on a route point's marker of the profile: opens its form. */
  onSelectWaypoint?: (waypoint: WaypointDto) => void
}

/**
 * The elevation profile of the route being drawn, under the map. It follows every edit (the
 * route's own points, elevations filled in along straight lines) and shares its hovered point with
 * the map: the chart reports an index of the profile, whose entries are the route's points and, under a
 * straight line whose relief was read, the samples between them; the map draws a marker at its
 * position. On a finger it is folded and unfolded by the summary button of the bottom bar under it
 * (`PlannerBottomBar`, docs/LEDGER_*.md WEB-157): it has no handle of its own.
 */
export function PlannerElevationStrip({
  mappable,
  hoveredIndex,
  onHoverIndex,
  height,
  colorBy = 'grade',
  onColorByChange,
  surfaceStats,
  selectedWaypoint,
  onSelectWaypoint,
}: PlannerElevationStripProps) {
  const { t } = useTranslation()
  // A chart on the interface: the palette of the theme, not of a basemap (ledger BRAND-12)
  const palette = useThemePalette()
  const colors = useMemo(() => plannerSurfaceColors(palette), [palette])
  const bySurface = colorBy === 'surface'
  const surfaceAt = useMemo(
    () => (i: number) => colors[mappable?.surface[i] ?? 'unknown'],
    [mappable, colors]
  )
  const surfaceLabelAt = useMemo(
    () => (i: number) => {
      const surface = mappable?.surface[i] ?? 'unknown'
      return t(
        surface === 'unknown' ? 'map.tooltip.surfaceUnknown' : SURFACE_CLASS_LABEL_KEYS[surface]
      )
    },
    [mappable, t]
  )
  // The segment starting at entry i is dashed when it is (part of) a straight line
  const dashedSegment = useMemo(() => (i: number) => !!mappable?.dashed[i], [mappable])

  const colorByControl = onColorByChange && (
    <SegmentedControl
      size="xs"
      value={colorBy}
      onChange={(value) => onColorByChange(value as PlannerColorBy)}
      aria-label={t('planner.colorBy.label')}
      data={[
        { value: 'grade', label: t('planner.colorBy.grade') },
        { value: 'surface', label: t('planner.colorBy.surface') },
      ]}
      data-testid="planner-color-by"
    />
  )
  const surfaceLegend = bySurface && surfaceStats && (
    <SurfaceLegend stats={surfaceStats} colors={colors} casing={palette.casing} />
  )
  return (
    <Box
      data-testid="planner-elevation-strip"
      bg="var(--mantine-color-body)"
      style={{
        flexShrink: 0,
        borderTop: '1px solid var(--mantine-color-default-border)',
      }}
      onMouseLeave={() => onHoverIndex(-1)}
      // Chart.js listens to touchstart/touchmove only: lifting the finger must clear the hover
      onTouchEnd={() => onHoverIndex(-1)}
      onTouchCancel={() => onHoverIndex(-1)}
    >
      {colorByControl && (
        <Group justify="space-between" wrap="wrap" gap="xs" px="xs" pt={4}>
          {colorByControl}
          {surfaceLegend}
          {/* The scale of the grade, beside the switch; on a line of its own on a phone */}
          {!bySurface && mappable && (
            <Box style={{ flex: '1 1 280px', minWidth: 0 }}>
              <TraceScale
                content={{ mode: 'grade' }}
                tracks={mappable.tracks}
                hoveredPointIndex={hoveredIndex}
              />
            </Box>
          )}
        </Group>
      )}
      <Box h={height} px="xs" pb={4}>
        {mappable ? (
          <ElevationChart
            route={mappable}
            hoveredPointIndex={hoveredIndex}
            onHoverPoint={onHoverIndex}
            dashedSegment={dashedSegment}
            colorBy={colorBy}
            surfaceAt={surfaceAt}
            surfaceLabelAt={surfaceLabelAt}
            selectedWaypoint={selectedWaypoint}
            onSelectWaypoint={onSelectWaypoint}
          />
        ) : (
          <Text size="sm" c="dimmed" ta="center" pt="md">
            {t('planner.elevation.unknown')}
          </Text>
        )}
      </Box>
    </Box>
  )
}

const percent = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0)

/**
 * The legend of the surface colours and what the route is made of: « unpaved x % (routed), unknown
 * y % » (the router's own figure, a hint and not the saved surface), a third part for the straight
 * lines when there are some. Only the classes of the route are named, each in the stroke the map
 * draws it with; none is told by colour alone.
 */
function SurfaceLegend({
  stats,
  colors,
  casing,
}: {
  stats: SurfaceStats
  colors: Record<SurfaceClass, string>
  /** The theme's, as the colours: the strip is not on the basemap. */
  casing: string
}) {
  const { t } = useTranslation()
  return (
    <Group gap="xs" wrap="wrap" data-testid="planner-surface-legend" style={{ rowGap: 2 }}>
      {presentSurfaceClasses(stats).map((c) => (
        <Group key={c} gap={4} wrap="nowrap">
          <TraceSwatch
            color={colors[c]}
            dashed={isDashedClass(c)}
            variant="bar"
            size={22}
            thickness={6}
            casing={casing}
          />
          <Text size="xs">{t(SURFACE_CLASS_LABEL_KEYS[c])}</Text>
        </Group>
      ))}
      <Text size="xs" c="dimmed" data-testid="planner-surface-summary">
        {t('planner.surface.summary', {
          unpaved: percent(stats.unpaved, stats.total),
          unknown: percent(stats.unknown, stats.total),
        })}
        {stats.offNetwork > 0 &&
          t('planner.surface.summary.offNetwork', {
            offNetwork: percent(stats.offNetwork, stats.total),
          })}
      </Text>
    </Group>
  )
}
