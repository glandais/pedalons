import { useId } from 'react'
import { Box, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { ColorRamp } from '@/components/map/ColorRamp'
import { useMapPalette } from '@/lib/mapPalette'

/**
 * What the colours of a team's heat map say (docs/LEDGER_*.md API-216), in the tone of the basemap
 * on screen. It also says what is missing: a route nothing rode yet is not on this map.
 */
export function RoutesHeatLegend() {
  const { t } = useTranslation()
  const { heat, casing } = useMapPalette()
  const titleId = useId()
  const last = heat.length - 1

  return (
    <Box role="group" aria-labelledby={titleId} data-testid="routes-heat-legend" maw={320} w="100%">
      <Text id={titleId} size="xs" fw={600}>
        {t('routes.heat.legend')}
      </Text>
      <ColorRamp
        colors={heat.map((stop) => stop.color)}
        casing={casing}
        ticks={heat.map(({ rides }, i) => ({
          at: i / last,
          label: i === last ? t('routes.heat.atLeast', { rides }) : String(rides),
        }))}
      />
      <Text size="xs" c="dimmed">
        {t('routes.heat.riddenOnly')}
      </Text>
    </Box>
  )
}
