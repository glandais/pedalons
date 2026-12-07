import { useTranslation } from 'react-i18next'
import { Box, Text } from '@mantine/core'
import { RelativeWind } from '@/api/dto'
import { useWeatherLabels } from '@/components/weather/useWeatherLabels'
import { useUnits } from '@/hooks/useUnits'
import type { MapTonePalette } from '@/lib/mapColors.generated'
import {
  SLOPE_RAMP,
  SLOPE_TICKS,
  rampColors,
  slopeRampPosition,
  type WindLegendContent,
} from '@/lib/traceLegend'
import { windShares } from '@/lib/weatherOnRoute'

interface TraceRampProps {
  content: { mode: 'grade' } | WindLegendContent
  /** The basemap's on a map's panel, the theme's above a chart (docs/BRANDING.md §3.7). */
  palette: MapTonePalette
  /** Where the cursor stands, 0 to 1; none when undefined. */
  position?: number
}

const WIND_ENDS: { kind: RelativeWind; at: number }[] = [
  { kind: RelativeWind.TAIL, at: 0 },
  { kind: RelativeWind.CROSS, at: 0.5 },
  { kind: RelativeWind.HEAD, at: 1 },
]

/** A ramp of the trace's colours and its stops in words: the colour never speaks alone. */
export function TraceRamp({ content, palette, position }: TraceRampProps) {
  const { t } = useTranslation()
  const { distance } = useUnits()
  const labels = useWeatherLabels()

  let ticks: { label: string; at: number }[]
  if (content.mode === 'wind') {
    const lengths = new Map(windShares(content.leg).map((s) => [s.relativeWind, s.length]))
    ticks = WIND_ENDS.map(({ kind, at }) => {
      const length = lengths.get(kind)
      const relativeWind = labels.relativeWindShort(kind)
      return {
        at,
        label:
          length === undefined
            ? relativeWind
            : t('rides.weather.exposure.total', { relativeWind, distance: distance(length) }),
      }
    })
  } else {
    ticks = [
      { at: 0, label: t('map.legend.atMost', { grade: `−${-SLOPE_RAMP.min}` }) },
      ...SLOPE_TICKS.map((grade) => ({ at: slopeRampPosition(grade), label: String(grade) })),
      { at: 1, label: t('map.legend.atLeast', { grade: SLOPE_RAMP.max }) },
    ]
  }

  return (
    <Box data-testid="trace-ramp">
      <Box pos="relative" py={3} aria-hidden>
        <Box
          h={10}
          style={{
            borderRadius: 999,
            border: `1.5px solid ${palette.casing}`,
            background: `linear-gradient(90deg, ${rampColors(content.mode, palette).join(', ')}) border-box`,
            boxShadow: '0 0 0 1px var(--mantine-color-default-border)',
          }}
        />
        {position !== undefined && (
          <Box
            data-testid="trace-ramp-cursor"
            pos="absolute"
            top={0}
            w={4}
            h={16}
            ml={-2}
            style={{
              left: `${position * 100}%`,
              borderRadius: 2,
              backgroundColor: 'var(--mantine-color-text)',
              boxShadow: '0 0 0 2px var(--mantine-color-body)',
            }}
          />
        )}
      </Box>
      <Box pos="relative" h={16}>
        {ticks.map(({ label, at }) => (
          <Text
            key={at}
            component="span"
            size="xs"
            lh="16px"
            pos="absolute"
            style={{
              left: `${at * 100}%`,
              transform: `translateX(${at === 0 ? 0 : at === 1 ? -100 : -50}%)`,
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {label}
          </Text>
        ))}
      </Box>
    </Box>
  )
}
