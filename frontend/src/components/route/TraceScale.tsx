import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Group, Text } from '@mantine/core'
import type { TrackDto } from '@/api/dto'
import { TraceRamp } from '@/components/map/TraceRamp'
import { useThemePalette } from '@/lib/mapPalette'
import { pointGrades } from '@/lib/routeDifficulty'
import { scalePosition, type TraceLegendContent } from '@/lib/traceLegend'
import type { PointWind } from '@/lib/weatherOnRoute'

/** Fixed, so the profile under it keeps its size whatever the mode writes. */
const TRACE_SCALE_HEIGHT = 40

/** One word each: the ramp needs the width of a phone, the panel has the whole sentence. */
const TITLE_KEYS = {
  grade: 'routes.surface.colorBy.grade',
  wind: 'map.legend.wind',
  difficulty: 'routes.surface.colorBy.difficulty',
} as const

interface TraceScaleProps {
  content: TraceLegendContent
  tracks: TrackDto[]
  /** The forecast wind of every point of the profile (`useForecastWinds`). */
  forecastWinds?: readonly (PointWind | undefined)[]
  /** The point hovered on the map or the profile, -1 for none: the cursor follows it. */
  hoveredPointIndex: number
}

/**
 * The scale above the profile (docs/LEDGER_*.md WEB-282): the ramp of the mode and its stops, with a
 * cursor at the hovered point. No value is written, the profile's tooltip gives it. In the theme's
 * tone, as the chart under it; nothing for the surface, which has no order to lay on a ramp.
 */
export function TraceScale({ content, tracks, forecastWinds, hoveredPointIndex }: TraceScaleProps) {
  const palette = useThemePalette()
  const { t } = useTranslation()
  const grades = useMemo(() => pointGrades(tracks).flat(), [tracks])
  if (content.mode === 'surface' || content.mode === 'retouch') return null

  return (
    <Group
      h={TRACE_SCALE_HEIGHT}
      px="sm"
      gap="sm"
      wrap="nowrap"
      align="flex-start"
      pt={4}
      style={{ flexShrink: 0 }}
      data-testid="trace-scale"
      data-mode={content.mode}
    >
      <Text size="xs" fw={600} lh="16px" style={{ whiteSpace: 'nowrap' }}>
        {t(TITLE_KEYS[content.mode])}
      </Text>
      <Box style={{ flex: 1, minWidth: 0 }} maw={420}>
        <TraceRamp
          content={content}
          palette={palette}
          position={scalePosition(
            content.mode,
            grades[hoveredPointIndex],
            forecastWinds?.[hoveredPointIndex]
          )}
        />
      </Box>
    </Group>
  )
}
