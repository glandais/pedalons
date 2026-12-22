import { useTranslation } from 'react-i18next'
import { Box, Group, Image, Paper, Stack, Text } from '@mantine/core'
import { IconCheck } from '@tabler/icons-react'
import { VisualFrame } from './VisualFrame'
import { DemoDayBox } from './DemoDayBox'
import thumbnailLight from '@/assets/features/gps-thumbnail-light.webp'
import thumbnailDark from '@/assets/features/gps-thumbnail-dark.webp'
import { useUnits } from '@/hooks/useUnits'
import { DEMO_WEATHER } from './demoMapData'
import { DEMO_RIDE_DAY } from './demoScenario'

/** The automatic-send switch, drawn with boxes: nothing in an illustration takes focus. */
function FakeSwitch() {
  return (
    <Box
      pos="relative"
      w={34}
      h={20}
      bg="var(--mantine-primary-color-filled)"
      style={{ flex: 'none', borderRadius: 1000 }}
    >
      <Box
        pos="absolute"
        top={2}
        left={16}
        w={16}
        h={16}
        bg="white"
        style={{ borderRadius: '50%' }}
      />
    </Box>
  )
}

/**
 * A generic bike computer showing the route, the linked account with its automatic-send switch
 * (Garmin Connect is only the example), and an upcoming ride marked « sur votre GPS ».
 */
export function DevicesVisual() {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()

  return (
    <VisualFrame color="gray">
      <Stack gap="sm">
        <Group gap="lg" justify="center" align="center">
          {/* The frame stays dark in both colour schemes; the screen follows the scheme, like the real thumbnails. */}
          <Stack
            w={150}
            h={220}
            p={12}
            gap={8}
            style={{
              flex: 'none',
              borderRadius: 22,
              backgroundColor: 'var(--mantine-color-dark-7)',
              border: '2px solid var(--mantine-color-dark-4)',
            }}
          >
            <Box
              style={{
                flex: 1,
                borderRadius: 10,
                overflow: 'hidden',
                backgroundColor: 'var(--mantine-color-dark-5)',
              }}
            >
              <Image
                src={thumbnailLight}
                alt=""
                darkHidden
                w="100%"
                h="100%"
                fit="cover"
                loading="lazy"
              />
              <Image
                src={thumbnailDark}
                alt=""
                lightHidden
                w="100%"
                h="100%"
                fit="cover"
                loading="lazy"
              />
            </Box>
            <Group justify="space-between" c="white">
              <Stack gap={0}>
                <Text size="10px" c="gray.5">
                  {t('features.demo.device.distanceLabel')}
                </Text>
                <Text size="xs">{distance(DEMO_WEATHER.distanceM)}</Text>
              </Stack>
              <Stack gap={0} align="flex-end">
                <Text size="10px" c="gray.5">
                  {t('features.demo.device.elevationLabel')}
                </Text>
                <Text size="xs">{elevation(DEMO_WEATHER.ascentM)}</Text>
              </Stack>
            </Group>
          </Stack>
          <Stack gap="sm" style={{ flex: '1 1 220px', minWidth: 0 }}>
            <Paper withBorder radius="md" p="sm">
              <Stack gap="xs">
                <Box>
                  <Text fw={700}>{t('features.demo.device.account')}</Text>
                  <Text size="sm" c="var(--mantine-color-green-light-color)">
                    {t('features.demo.device.linked')}
                  </Text>
                </Box>
                <Group gap="xs" wrap="nowrap" align="flex-start">
                  <FakeSwitch />
                  <Text size="sm">{t('features.demo.device.autoSend')}</Text>
                </Group>
              </Stack>
            </Paper>
            <Text size="xs" c="dimmed">
              {t('features.demo.device.note')}
            </Text>
          </Stack>
        </Group>
        <Paper
          withBorder
          radius="md"
          p="sm"
          style={{ borderColor: 'var(--mantine-color-green-light-hover)' }}
        >
          <Group gap="sm" wrap="nowrap">
            <DemoDayBox
              weekday={t('features.demo.ride.weekday')}
              day={DEMO_RIDE_DAY}
              month={t('features.demo.ride.month')}
              small
            />
            <Stack gap={2} style={{ minWidth: 0 }}>
              <Text size="sm" fw={600}>
                {t('features.demo.device.ride')}
              </Text>
              <Group gap={6} wrap="nowrap" c="var(--mantine-color-green-light-color)">
                <IconCheck size={14} />
                <Text size="xs">{t('features.demo.device.onDevice')}</Text>
              </Group>
            </Stack>
          </Group>
        </Paper>
      </Stack>
    </VisualFrame>
  )
}
