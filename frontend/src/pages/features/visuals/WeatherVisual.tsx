import { Fragment, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core'
import { IconAlertTriangle, IconArrowUp } from '@tabler/icons-react'
import { RELATIVE_WIND_COLORS } from '@/lib/badgeColors.generated'
import { useUnits } from '@/hooks/useUnits'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useRouteLabels } from '@/components/weather/useRouteLabels'
import { useWeatherLabels } from '@/components/weather/useWeatherLabels'
import { useRouteVerdictTiles } from '@/components/weather/useRouteVerdictTiles'
import { WeatherIcon } from '@/components/weather/WeatherIcon'
import { WindArrow } from '@/components/weather/WindArrow'
import { TraceLegend } from '@/components/map/TraceLegend'
import { RELATIVE_WIND_ANGLE, checkpointSpacing, windPhases } from '@/components/weather/windPhases'
import { VisualFrame } from './VisualFrame'
import { DemoMap } from './DemoMap'
import { FakeSegments } from './FakeControls'
import { DEMO_TIMEZONE } from './demoScenario'
import { DEMO_DEPARTURE, DEMO_LEG } from './demoWeatherLeg'

/**
 * The group page's weather in miniature: the map coloured by the wind met, the switch of what colours it, the legend, the four
 * verdicts and the hour-by-hour passages, all computed from one real forecast (`DEMO_LEG`) by the
 * real helpers and components of the ride page.
 */
export function WeatherVisual() {
  const { t } = useTranslation()
  const { temperature, speed } = useUnits()
  const { marker, length, range } = useRouteLabels()
  const labels = useWeatherLabels()
  const { formatTime } = useRendezvousFormat(DEMO_TIMEZONE)
  const phases = useMemo(() => windPhases(DEMO_LEG.segments, DEMO_LEG.checkpoints), [])
  const verdicts = useRouteVerdictTiles({
    leg: DEMO_LEG,
    departure: DEMO_DEPARTURE,
    phases,
    timezone: DEMO_TIMEZONE,
  })
  const spacing = checkpointSpacing(DEMO_LEG.checkpoints)

  return (
    <VisualFrame color="cyan">
      <Paper withBorder radius="lg" style={{ overflow: 'hidden' }}>
        <Box pos="relative" h={210}>
          <DemoMap scene="weather" />
          <Text
            size="xs"
            fw={600}
            px={8}
            py={4}
            pos="absolute"
            left={12}
            top={12}
            bg="color-mix(in srgb, var(--mantine-color-body) 92%, transparent)"
            style={{
              zIndex: 1,
              borderRadius: 'var(--mantine-radius-md)',
              border: '1px solid var(--mantine-color-default-border)',
            }}
          >
            {t('features.demo.weather.title', {
              group: t('features.demo.ride.groupB'),
              time: formatTime(DEMO_LEG.startTime),
            })}
          </Text>
        </Box>

        <Stack gap="sm" p="sm">
          <FakeSegments
            active={1}
            items={[
              t('routes.surface.colorBy.grade'),
              t('routes.surface.colorBy.wind'),
              t('routes.surface.colorBy.difficulty'),
            ]}
          />
          <TraceLegend content={{ mode: 'wind', leg: DEMO_LEG }} />

          {/* Not on a phone: the drawing stays short there (docs/LEDGER_*.md WEB-381). */}
          <SimpleGrid cols={2} spacing="xs" visibleFrom="sm">
            {verdicts.map(({ key, icon, label, answer, sentence, warn }) => (
              <Paper key={key} withBorder radius="md" p="xs">
                <Stack gap={2}>
                  <Group gap={6} wrap="nowrap">
                    {icon}
                    <Text size="xs" fw={700} tt="uppercase">
                      {label}
                    </Text>
                  </Group>
                  <Group gap={4} wrap="nowrap" align="flex-start">
                    {warn && <IconAlertTriangle size={16} aria-hidden style={{ flex: 'none' }} />}
                    <Text fw={700} size="md" lh={1.2}>
                      {answer}
                    </Text>
                  </Group>
                  <Text size="xs" c="dimmed">
                    {sentence.filter(Boolean).map((part, i) => (
                      <Fragment key={i}>
                        {i > 0 && ' '}
                        {part}
                      </Fragment>
                    ))}
                  </Text>
                </Stack>
              </Paper>
            ))}
          </SimpleGrid>

          <Stack gap={2}>
            <Text fw={700}>{t('rides.weather.route.timeline.title')}</Text>
            <Text size="xs" c="dimmed">
              {[
                t('rides.weather.route.timeline.speed', { speed: speed(DEMO_LEG.averageSpeed) }),
                spacing !== undefined &&
                  t('rides.weather.route.timeline.spacing', { distance: length(spacing) }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Stack>

          <Group gap={2} wrap="nowrap" h={36}>
            {phases.map((phase, index) => {
              const family = RELATIVE_WIND_COLORS[phase.relativeWind]
              return (
                <Box
                  key={`${phase.relativeWind}-${phase.fromDistance}`}
                  px={6}
                  py={3}
                  bg={`var(--mantine-color-${family}-light)`}
                  c={`var(--mantine-color-${family}-light-color)`}
                  style={{
                    flex: `${phase.toDistance - phase.fromDistance} 1 0`,
                    minWidth: 0,
                    borderRadius: 'var(--mantine-radius-xs)',
                    ...(index === 0 && {
                      borderTopLeftRadius: 'var(--mantine-radius-sm)',
                      borderBottomLeftRadius: 'var(--mantine-radius-sm)',
                    }),
                    ...(index === phases.length - 1 && {
                      borderTopRightRadius: 'var(--mantine-radius-sm)',
                      borderBottomRightRadius: 'var(--mantine-radius-sm)',
                    }),
                  }}
                >
                  <Group gap={4} wrap="nowrap">
                    <IconArrowUp
                      size={12}
                      style={{
                        flex: 'none',
                        transform: `rotate(${RELATIVE_WIND_ANGLE[phase.relativeWind]}deg)`,
                      }}
                    />
                    <Text size="xs" fw={700} c="inherit" truncate>
                      {labels.relativeWindShort(phase.relativeWind)}
                    </Text>
                  </Group>
                  <Text fz={10} c="inherit" truncate>
                    {range(phase.fromDistance, phase.toDistance)}
                  </Text>
                </Box>
              )
            })}
          </Group>

          <SimpleGrid cols={DEMO_LEG.checkpoints.length} spacing={4}>
            {DEMO_LEG.checkpoints.map((c, index) => {
              const weather = c.weather!
              const relativeWind = c.relativeWind!
              return (
                <Stack
                  key={c.index}
                  gap={4}
                  align="center"
                  py={6}
                  bg={index === 0 ? 'var(--mantine-primary-color-light)' : undefined}
                  style={{
                    borderRadius: 'var(--mantine-radius-md)',
                    border: `1px solid ${
                      index === 0
                        ? 'var(--mantine-primary-color-filled)'
                        : 'var(--mantine-color-default-border)'
                    }`,
                  }}
                >
                  <Text size="xs" fw={700}>
                    {formatTime(c.time)}
                  </Text>
                  <WeatherIcon
                    condition={weather.condition}
                    daylight={weather.daylight}
                    size={18}
                  />
                  <Text size="sm" fw={600}>
                    {temperature(weather.temperature)}
                  </Text>
                  <WindArrow
                    angle={RELATIVE_WIND_ANGLE[relativeWind]}
                    relativeWind={relativeWind}
                    label={labels.relativeWind(relativeWind)}
                    size={14}
                  />
                  <Text fz={11} c="dimmed">
                    {speed(weather.wind.speed)}
                  </Text>
                  <Text fz={11} c="dimmed">
                    {t('rides.weather.percent', { value: weather.precipitationProbability })}
                  </Text>
                  <Text fz={11} c="dimmed">
                    {marker(c.distance)}
                  </Text>
                </Stack>
              )
            })}
          </SimpleGrid>
        </Stack>
      </Paper>
    </VisualFrame>
  )
}
