import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Group, Progress, Stack, Text, Tooltip } from '@mantine/core'
import { type TrackDto } from '@/api/dto'
import { OsmCredit } from '@/components/map/OsmCredit'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { useThemePalette } from '@/lib/mapPalette'
import {
  TRACK_CLASS_LABEL_KEYS as CLASS_LABEL_KEYS,
  hasSurfaces,
  isDashedTrackClass,
  isTraffic,
  surfaceShares,
  surfacesPending,
  trackClassColors,
  type SurfaceRange,
} from '@/lib/trackSurface'

/**
 * What a saved route is made of (WEB-100 C1b), under its map: the breakdown by surface class and the
 * OpenStreetMap credit the data requires. Only on the detail of a route, a group or a stage — never
 * on a fullscreen map, whose « Légende » panel names the classes (docs/LEDGER_*.md WEB-282). While
 * the surface is being computed it says so; without it (a route saved before the feature, a track
 * the provider could not match, the feature off) it shows nothing.
 */
export function RouteSurfaceSummary({
  tracks,
  range,
}: {
  tracks: TrackDto[]
  /** Only this stretch of one track: a climb's (WEB-339). */
  range?: SurfaceRange
}) {
  const { t } = useTranslation()
  // A breakdown on the page, not on the map: the palette of the theme's tone (ledger BRAND-12)
  const palette = useThemePalette()
  const { casing } = palette
  const colors = trackClassColors(palette)
  const shares = useMemo(() => surfaceShares(tracks, range), [tracks, range])

  if (!hasSurfaces(tracks) || shares.length === 0) {
    if (hasSurfaces(tracks)) return null
    return surfacesPending(tracks) ? (
      <Text size="xs" c="dimmed" data-testid="route-surface-pending">
        {t('routes.surface.pending')}
      </Text>
    ) : null
  }

  // Rounded to the unit; a class too small to round to 1 % is told as « < 1 % », not as 0
  const percent = (share: number) =>
    share < 0.005
      ? t('routes.surface.shareBelowOne')
      : t('routes.surface.share', { share: Math.round(share * 100) })

  return (
    <Stack gap="xs" data-testid="route-surface-summary">
      {/* The bar says by colour what the legend below says in words: hidden from assistive tech */}
      <Progress.Root size="lg" aria-hidden data-testid="route-surface-bar">
        {shares.map(({ surface, share }) => (
          <Tooltip
            key={surface}
            label={`${t(CLASS_LABEL_KEYS[surface])} ${percent(share)}`}
            position="top"
          >
            <Progress.Section value={share * 100} color={colors[surface]} />
          </Tooltip>
        ))}
      </Progress.Root>
      <Group gap="md" wrap="wrap" style={{ rowGap: 2 }} data-testid="route-surface-legend">
        {shares.map(({ surface, share }) => (
          <Group key={surface} gap={4} wrap="nowrap">
            <TraceSwatch
              color={colors[surface]}
              casing={casing}
              dashed={isDashedTrackClass(surface)}
              variant="bar"
              size={22}
            />
            <Text size="xs">
              {t(CLASS_LABEL_KEYS[surface])} {percent(share)}
            </Text>
          </Group>
        ))}
      </Group>
      {shares.some(({ surface }) => isTraffic(surface)) && (
        <Text size="xs" c="dimmed" data-testid="route-traffic-hint">
          {t('routes.surface.trafficHint')}
        </Text>
      )}
      <OsmCredit data-testid="route-surface-attribution" />
    </Stack>
  )
}
