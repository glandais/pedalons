import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge as MantineBadge,
  Box,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import {
  IconArrowUp,
  IconArrowsMaximize,
  IconBolt,
  IconClock,
  IconGps,
  IconMapPin,
  IconUsers,
  type TablerIcon,
} from '@tabler/icons-react'
import { PUBLICATION_TYPE_COLORS } from '@/lib/badgeColors.generated'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useUnits } from '@/hooks/useUnits'
import { TraceRamp } from '@/components/map/TraceRamp'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { TypeBadge } from '@/components/card/common'
import { RideWeatherSummaryLine } from '@/components/weather/RideWeatherSummaryLine'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { MapToneProvider, multiTrackStroke, useMapPalette, useThemePalette } from '@/lib/mapPalette'
import { VisualFrame } from './VisualFrame'
import { DemoDayBox } from './DemoDayBox'
import { DemoButton } from './DemoButton'
import { DemoMap } from './DemoMap'
import { DEMO_WEATHER } from './demoMapData'
import { DEMO_WEATHER_SUMMARY } from './demoWeatherLeg'
import {
  DEMO_GROUP_A,
  DEMO_GROUP_C_DEPARTURE,
  DEMO_RIDE_DAY,
  DEMO_TIMEZONE,
  arrivalOf,
} from './demoScenario'

// The bar's order, as on the ride page: the group you joined first. A group's swatch is the colour
// of its trace among the map's (`multiTrack`).
const GROUPS = [
  {
    nameKey: 'features.demo.ride.groupB',
    traceIndex: 1,
    departure: DEMO_WEATHER.startTime,
    distanceM: DEMO_WEATHER.distanceM,
    joined: true,
    current: false,
  },
  {
    nameKey: 'features.demo.ride.groupA',
    traceIndex: 0,
    departure: DEMO_GROUP_A.departure,
    distanceM: DEMO_GROUP_A.route.distanceM,
    joined: false,
    current: true,
  },
  {
    nameKey: 'features.demo.ride.groupC',
    traceIndex: 2,
    departure: DEMO_GROUP_C_DEPARTURE,
    distanceM: 68_000,
    joined: false,
    current: false,
  },
] as const

/**
 * `PublicationChildBar` drawn with spans (its CSS classes, not its sticky container): one row at the
 * items' natural width, cut at the edge as the real bar is on a phone, scrolled no further than it
 * takes to show the current group in full, so that « Tous » stays in sight when there is room.
 */
function FakeGroupBar() {
  const { t } = useTranslation()
  const { distance } = useUnits()
  const { formatTime } = useRendezvousFormat(DEMO_TIMEZONE)
  const palette = useMapPalette()
  const bar = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    const reveal = () => {
      const item = el.querySelector('[aria-current]')
      if (!item) return
      el.scrollLeft = 0
      const overflow = item.getBoundingClientRect().right - el.getBoundingClientRect().right
      el.scrollLeft = Math.max(0, overflow)
    }
    reveal()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(reveal)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <Box
      ref={bar}
      data-testid="demo-group-bar"
      style={{ display: 'flex', gap: 'var(--mantine-spacing-xs)', overflow: 'hidden' }}
    >
      <span className="group-bar-item">
        <span className="group-bar-text">
          <span className="group-bar-name">
            <span>{t('rides.group.all')}</span>
          </span>
          <span className="group-bar-sub">{t('groups.groupCount', { count: GROUPS.length })}</span>
        </span>
      </span>
      {GROUPS.map((group) => {
        const { color, dashed } = multiTrackStroke(palette, group.traceIndex)
        return (
          <span
            key={group.nameKey}
            className="group-bar-item"
            aria-current={group.current ? 'true' : undefined}
          >
            <TraceSwatch variant="bar" size={20} color={color} dashed={dashed} />
            <span className="group-bar-text">
              <span className="group-bar-name">
                <span>{t(group.nameKey)}</span>
                {group.joined && (
                  <MantineBadge size="xs" color="primary" variant="light" style={{ flexShrink: 0 }}>
                    {t('rides.detail.groups.joined')}
                  </MantineBadge>
                )}
              </span>
              <span className="group-bar-sub">
                {formatTime(group.departure)} · {distance(group.distanceM)}
              </span>
            </span>
          </span>
        )
      })}
    </Box>
  )
}

/**
 * The ride's page opened on one group (`RideDetailPage`, WEB-310), drawn inert: the ride's title and
 * place, the bar of groups, the group's name with « GPS » and the switch beside it, its departure and
 * weather, the facts, the trace on the map coloured by its slope, with its scale, and the number of
 * people signed up — a count, never a name or a face.
 */
export function GroupPageVisual() {
  const { t } = useTranslation()
  const { distance, elevation, speed } = useUnits()
  const { formatTime } = useRendezvousFormat(DEMO_TIMEZONE)
  const palette = useThemePalette()
  const { route, departure, averageSpeedKmh } = DEMO_GROUP_A

  const stats: { icon: TablerIcon; label: string; value: string; hint?: string }[] = [
    {
      icon: IconArrowsMaximize,
      label: t('rides.group.stats.distance'),
      value: distance(route.distanceM),
    },
    { icon: IconArrowUp, label: t('rides.group.stats.elevation'), value: elevation(route.ascentM) },
    {
      icon: IconBolt,
      label: t('rides.group.stats.pace'),
      value: speed(averageSpeedKmh),
      hint: t('rides.group.stats.arrival', {
        time: formatTime(arrivalOf(departure, route.distanceM, averageSpeedKmh)),
      }),
    },
  ]
  const tone = useResolvedColorScheme()

  return (
    <VisualFrame color={PUBLICATION_TYPE_COLORS.RIDE}>
      <Paper withBorder radius="md" p="md" bg="var(--mantine-color-body)">
        <Stack gap="sm">
          <Group gap="sm" wrap="nowrap" align="center">
            <DemoDayBox
              small
              weekday={t('features.demo.ride.weekday')}
              day={DEMO_RIDE_DAY}
              month={t('features.demo.ride.month')}
            />
            <Stack gap={4} style={{ minWidth: 0 }} align="flex-start">
              <TypeBadge type="RIDE">{t('publicationType.ride')}</TypeBadge>
              <Title order={3} size="h4">
                {t('features.demo.ride.title')}
              </Title>
              <Group gap={4} wrap="nowrap">
                <IconMapPin size={14} style={{ flex: 'none' }} />
                <Text size="sm" c="dimmed">
                  {t('features.demo.ride.place')}
                </Text>
              </Group>
            </Stack>
          </Group>

          <MapToneProvider tone={tone}>
            <FakeGroupBar />
          </MapToneProvider>

          <Group justify="space-between" align="flex-end" gap="xs" wrap="wrap">
            <Title order={3}>{t('features.demo.ride.groupA')}</Title>
            <Group gap={6}>
              <DemoButton size="xs" variant="default" leftSection={<IconGps size={14} />}>
                {t('routes.gps.button')}
              </DemoButton>
              <DemoButton size="xs">
                {t('rides.detail.groups.switchTo', { group: t('features.demo.ride.groupA') })}
              </DemoButton>
            </Group>
          </Group>

          <Box
            p="sm"
            bg="light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-6))"
            style={{
              border: '1px solid var(--mantine-color-default-border)',
              borderRadius: 'var(--mantine-radius-md)',
            }}
          >
            <Group gap={6} wrap="nowrap" mb={4}>
              <IconClock size={18} color="var(--mantine-primary-color-filled)" />
              <Text fz={18} fw={700}>
                {t('departure.block.time', { time: formatTime(departure) })}
              </Text>
            </Group>
            <RideWeatherSummaryLine summary={DEMO_WEATHER_SUMMARY} timezone={DEMO_TIMEZONE} />
          </Box>

          <Paper withBorder p="sm" radius="md">
            <SimpleGrid cols={3} spacing="sm">
              {stats.map(({ icon: Icon, label, value, hint }) => (
                <Stack key={label} gap={2}>
                  <Group gap={4} wrap="nowrap" c="dimmed">
                    <Icon size={14} style={{ flex: 'none' }} />
                    <Text size="xs" tt="uppercase" fw={600} c="dimmed">
                      {label}
                    </Text>
                  </Group>
                  <Text fw={700} size="md" style={{ whiteSpace: 'nowrap' }}>
                    {value}
                  </Text>
                  {hint && (
                    <Text size="xs" c="dimmed">
                      {hint}
                    </Text>
                  )}
                </Stack>
              ))}
            </SimpleGrid>
          </Paper>

          <Box
            pos="relative"
            h={160}
            style={{
              overflow: 'hidden',
              border: '1px solid var(--mantine-color-default-border)',
              borderRadius: 'var(--mantine-radius-md)',
            }}
          >
            <DemoMap scene="group" />
          </Box>
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <Text size="xs" fw={600} lh="16px">
              {t('routes.surface.colorBy.grade')}
            </Text>
            <Box style={{ flex: 1, minWidth: 0 }}>
              <TraceRamp content={{ mode: 'grade' }} palette={palette} />
            </Box>
          </Group>

          <Group justify="space-between" wrap="nowrap">
            <Text fw={700}>{t('rides.group.participantsTitle')}</Text>
            <Group gap={4} wrap="nowrap" c="dimmed">
              <IconUsers size={16} />
              <Text size="sm" c="dimmed">
                {t('rides.detail.groups.participants', { current: 12, count: 15 })}
              </Text>
            </Group>
          </Group>
        </Stack>
      </Paper>
    </VisualFrame>
  )
}
