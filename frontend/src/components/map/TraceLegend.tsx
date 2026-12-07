import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { IconListDetails } from '@tabler/icons-react'
import { Anchor, Group, Stack, Text } from '@mantine/core'
import { TrackSurface, WeatherStatus } from '@/api/dto'
import { WeatherStaleBadge } from '@/components/weather/WeatherStaleBadge'
import { useUnits } from '@/hooks/useUnits'
import { useMapPalette } from '@/lib/mapPalette'
import type { TraceLegendContent, WindLegendSubject } from '@/lib/traceLegend'
import { TRACK_SURFACE_LABEL_KEYS, surfaceShares } from '@/lib/trackSurface'
import { MapPanel } from './MapPanel'
import { OsmCredit } from './OsmCredit'
import { TraceRamp } from './TraceRamp'
import { TraceSwatch } from './TraceSwatch'

const SPEED_DEFAULT_KEYS = {
  group: 'rides.weather.leg.speedDefault',
  stage: 'trips.weather.speedDefault',
  trip: 'trips.weather.map.speedDefault',
  track: 'gpxTools.weather.mapSpeedDefault',
} as const satisfies Record<WindLegendSubject, string>

const TITLE_KEYS = {
  grade: 'routes.surface.colorBy.grade',
  surface: 'routes.surface.colorBy.surface',
  wind: 'rides.weather.map.legend',
  difficulty: 'rides.weather.map.difficulty.legend',
} as const satisfies Record<TraceLegendContent['mode'], string>

/** One colour of the line and its word. */
function LegendKey({
  color,
  dashed,
  children,
}: {
  color: string
  dashed?: boolean
  children: ReactNode
}) {
  return (
    <Group gap="xs" wrap="nowrap">
      <TraceSwatch color={color} dashed={dashed} variant="bar" size={22} thickness={6} />
      <Text size="xs">{children}</Text>
    </Group>
  )
}

/**
 * The whole legend of what colours a map's line (docs/LEDGER_*.md WEB-282), in the colours the line
 * has on the basemap on screen (ledger BRAND-12): the grade's and the equivalent grade's ramp, the
 * wind's with its lengths, or the surface classes present. The credits of the data shown close it —
 * on a fullscreen map it is the one place that holds them all.
 */
export function TraceLegend({ content }: { content: TraceLegendContent }) {
  const { t } = useTranslation()
  const { speed } = useUnits()
  const palette = useMapPalette()

  return (
    <Stack gap={6} data-testid="trace-legend" data-mode={content.mode}>
      <Group gap="xs" justify="space-between">
        <Text size="sm" fw={600}>
          {t(TITLE_KEYS[content.mode])}
        </Text>
        {'leg' in content && content.leg.status === WeatherStatus.STALE && <WeatherStaleBadge />}
      </Group>
      {content.mode === 'surface' ? (
        <>
          {surfaceShares(content.tracks).map(({ surface }) => (
            <LegendKey
              key={surface}
              color={palette.surface[surface]}
              dashed={surface === TrackSurface.UNKNOWN}
            >
              {t(TRACK_SURFACE_LABEL_KEYS[surface])}
            </LegendKey>
          ))}
          <OsmCredit />
        </>
      ) : (
        <TraceRamp content={content} palette={palette} />
      )}
      {'leg' in content && (
        <>
          {content.unknownWind && (
            <LegendKey color={palette.slope.neutral}>
              {t('rides.weather.relativeWindUnknown')}
            </LegendKey>
          )}
          <Text size="xs" c="dimmed">
            {t(
              content.mode === 'difficulty'
                ? 'rides.weather.map.difficulty.explain'
                : 'rides.weather.map.intensity'
            )}
          </Text>
          {content.leg.speedIsDefault && (
            <Text size="xs" c="dimmed">
              {t(SPEED_DEFAULT_KEYS[content.subject ?? 'group'], {
                speed: speed(content.leg.averageSpeed),
              })}
            </Text>
          )}
          {content.attribution && (
            <Text size="xs" c="dimmed">
              {t('rides.weather.attribution')}{' '}
              <Anchor
                href={content.attribution.url}
                target="_blank"
                rel="noopener noreferrer"
                inherit
              >
                {content.attribution.name}
              </Anchor>
            </Text>
          )}
        </>
      )}
    </Stack>
  )
}

/** The « Légende » button of a map's display column and its panel, closed until asked for. */
export function TraceLegendControl({ content }: { content: TraceLegendContent }) {
  const { t } = useTranslation()
  return (
    <MapPanel
      id="legend"
      zone="display"
      slot="legend"
      label={t('map.legend.title')}
      title={t('map.legend.title')}
      icon={<IconListDetails size={20} />}
      width={300}
    >
      <TraceLegend content={content} />
    </MapPanel>
  )
}
