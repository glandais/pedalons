import { useTranslation } from 'react-i18next'
import { Box, Group, Paper, Stack, Text } from '@mantine/core'
import { IconBell, IconCheck } from '@tabler/icons-react'
import { useAppName } from '@/hooks/useAppName'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { VisualFrame } from './VisualFrame'
import { DemoDayBox } from './DemoDayBox'
import { DEMO_WEATHER } from './demoMapData'
import { DEMO_RIDE_DAY, DEMO_TIMEZONE } from './demoScenario'

/** A device's body: dark in both colour schemes, its screen follows the scheme. */
const DEVICE = {
  flex: 'none',
  backgroundColor: 'var(--mantine-color-dark-7)',
  border: '2px solid var(--mantine-color-dark-4)',
} as const

/**
 * The phone app (a change notification, the next ride already on the GPS) beside a bike computer
 * listing the upcoming rides. Drawn inert; side by side when there is room, wrapped otherwise.
 */
export function AppsVisual() {
  const { t } = useTranslation()
  const appName = useAppName()
  const { formatTime } = useRendezvousFormat(DEMO_TIMEZONE)
  const time = formatTime(DEMO_WEATHER.startTime)
  const rows = [
    {
      title: t('features.demo.ride.title'),
      detail: `${t('features.demo.ride.weekday')} ${DEMO_RIDE_DAY} ${t('features.demo.ride.month')} · ${time}`,
    },
    { title: t('features.demo.trip.title'), detail: t('features.demo.trip.stage1Label') },
  ]

  return (
    <VisualFrame color="primary">
      <Group gap="md" justify="center" align="center">
        <Box w={210} p={8} style={{ ...DEVICE, borderRadius: 30 }}>
          <Stack
            gap="xs"
            p="xs"
            mih={300}
            bg="var(--mantine-color-body)"
            style={{ borderRadius: 22 }}
          >
            <Text fw={700} ta="center">
              {appName}
            </Text>
            <Paper withBorder shadow="sm" radius="md" p="xs">
              <Group gap="xs" wrap="nowrap" align="flex-start">
                <IconBell
                  size={16}
                  color="var(--mantine-primary-color-filled)"
                  style={{ flex: 'none' }}
                />
                <Stack gap={0} style={{ minWidth: 0 }}>
                  <Text size="xs" fw={700}>
                    {t('notifications.rideUpdated.dateTime')}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {t('features.demo.ride.title')}
                  </Text>
                </Stack>
              </Group>
            </Paper>
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              {t('features.demo.apps.next')}
            </Text>
            <Paper withBorder radius="md" p="xs">
              <Group gap="xs" wrap="nowrap" align="flex-start">
                <DemoDayBox
                  small
                  weekday={t('features.demo.ride.weekday')}
                  day={DEMO_RIDE_DAY}
                  month={t('features.demo.ride.month')}
                />
                <Stack gap={2} style={{ minWidth: 0 }}>
                  <Text size="sm" fw={600} lh={1.25}>
                    {t('features.demo.ride.title')}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {t('features.demo.ride.groupB')} · {time}
                  </Text>
                </Stack>
              </Group>
              <Group gap={6} wrap="nowrap" mt={6} c="var(--mantine-color-green-light-color)">
                <IconCheck size={14} />
                <Text size="xs">{t('features.demo.device.onDevice')}</Text>
              </Group>
            </Paper>
          </Stack>
        </Box>
        <Box w={150} p={10} style={{ ...DEVICE, borderRadius: 22 }}>
          <Stack
            gap={6}
            p={8}
            mih={196}
            bg="var(--mantine-color-body)"
            style={{ borderRadius: 10 }}
          >
            <Text size="xs" fw={700}>
              {t('features.demo.apps.edge')}
            </Text>
            {rows.map((row) => (
              <Box
                key={row.title}
                pt={6}
                style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
              >
                <Text size="xs" fw={600} lh={1.25}>
                  {row.title}
                </Text>
                <Text fz={10} c="dimmed">
                  {row.detail}
                </Text>
              </Box>
            ))}
          </Stack>
        </Box>
      </Group>
    </VisualFrame>
  )
}
