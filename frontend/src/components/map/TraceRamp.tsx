import { useTranslation } from 'react-i18next'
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
import { ColorRamp } from './ColorRamp'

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
    <ColorRamp
      colors={rampColors(content.mode, palette)}
      casing={palette.casing}
      ticks={ticks}
      position={position}
    />
  )
}
