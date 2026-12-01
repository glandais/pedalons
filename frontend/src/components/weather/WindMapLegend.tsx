import { useTranslation } from 'react-i18next'
import { Anchor, Group, Stack, Text } from '@mantine/core'
import type { WeatherAttributionDto } from '@/api/dto'
import { WeatherStatus } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { windShares } from '@/lib/weatherOnRoute'
import { difficultyColor, useMapPalette } from '@/lib/mapPalette'
import { DIFFICULTY_EASY_AT } from '@/lib/routeDifficulty'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import type { WindLegendSource } from '@/lib/tripWeatherOnMap'
import { useWeatherLabels } from './useWeatherLabels'
import { WeatherStaleBadge } from './WeatherStaleBadge'

/** Who rides at the default speed, which only changes how that is said. */
export type WindLegendSubject = 'group' | 'stage' | 'trip' | 'track'

const SPEED_DEFAULT_KEYS = {
  group: 'rides.weather.leg.speedDefault',
  stage: 'trips.weather.speedDefault',
  trip: 'trips.weather.map.speedDefault',
  track: 'gpxTools.weather.mapSpeedDefault',
} as const satisfies Record<WindLegendSubject, string>

interface WindMapLegendProps {
  /** A leg — a group's, a stage's —, or a trip's stages taken together (`combinedWindLegend`). */
  leg: WindLegendSource
  /** Whose speed the passages assume when it is the default: a group (default), a stage, a trip. */
  subject?: WindLegendSubject
  /** The forecast's credit, repeated under the map: the profile overlay can cover the map's own. */
  attribution?: WeatherAttributionDto
  /** The line reads the grade and the wind together (ledger WEB-247): a scale of equivalent grades instead of the wind's shares. */
  difficulty?: boolean
}

/** The equivalent grades the difficulty legend shows a stroke for, %. */
const DIFFICULTY_STOPS = [DIFFICULTY_EASY_AT, 0, 2, 4, 6, 8, 12]

/**
 * What the wind colouring of a group's route says, in words (ledger WEB-115): « Dos 32 km ·
 * Travers 18 km · Face 40 km », each behind a stroke of the line's colour — never the colour alone
 * (docs/BRANDING.md §3.6). Says when the forecast is old and when the passages assume the default
 * speed, which the wind of each stretch depends on.
 */
export function WindMapLegend({
  leg,
  subject = 'group',
  attribution,
  difficulty = false,
}: WindMapLegendProps) {
  const { t } = useTranslation()
  const { distance, speed } = useUnits()
  const labels = useWeatherLabels()
  // The legend of the map's line: the colours the line has on the basemap on screen (ledger BRAND-12)
  const palette = useMapPalette()
  const colors = palette.wind
  const shares = windShares(leg)

  return (
    <Stack gap={4} data-testid="wind-map-legend">
      {difficulty ? (
        <>
          <Group gap="md" wrap="wrap" style={{ rowGap: 2 }}>
            <Text size="xs" c="dimmed">
              {t('rides.weather.map.difficulty.legend')}
            </Text>
            {DIFFICULTY_STOPS.map((grade) => (
              <Group key={grade} gap={4} wrap="nowrap">
                <TraceSwatch
                  color={difficultyColor(palette, grade, DIFFICULTY_EASY_AT)}
                  variant="bar"
                  size={14}
                  thickness={4}
                />
                <Text size="xs">{t('rides.weather.map.difficulty.stop', { grade })}</Text>
              </Group>
            ))}
            {leg.status === WeatherStatus.STALE && <WeatherStaleBadge />}
          </Group>
          <Text size="xs" c="dimmed">
            {t('rides.weather.map.difficulty.explain')}
          </Text>
        </>
      ) : (
        <>
          <Group gap="md" wrap="wrap" style={{ rowGap: 2 }}>
            <Text size="xs" c="dimmed">
              {t('rides.weather.map.legend')}
            </Text>
            {shares.map(({ relativeWind, length }) => (
              <Group key={relativeWind} gap={4} wrap="nowrap">
                {/* A stroke of the line's colour, as in the surface legend */}
                <TraceSwatch color={colors[relativeWind]} variant="bar" size={14} thickness={4} />
                <Text size="xs">
                  {t('rides.weather.exposure.total', {
                    relativeWind: labels.relativeWindShort(relativeWind),
                    distance: distance(length),
                  })}
                </Text>
              </Group>
            ))}
            {leg.status === WeatherStatus.STALE && <WeatherStaleBadge />}
          </Group>
          {/* The line's shade follows the wind's strength along the route (`windIntensity`) */}
          <Text size="xs" c="dimmed">
            {t('rides.weather.map.intensity')}
          </Text>
        </>
      )}
      {leg.speedIsDefault && (
        <Text size="xs" c="dimmed">
          {t(SPEED_DEFAULT_KEYS[subject], { speed: speed(leg.averageSpeed) })}
        </Text>
      )}
      {attribution && (
        <Text size="xs" c="dimmed">
          {t('rides.weather.attribution')}{' '}
          <Anchor href={attribution.url} target="_blank" rel="noopener noreferrer" inherit>
            {attribution.name}
          </Anchor>
        </Text>
      )}
    </Stack>
  )
}
