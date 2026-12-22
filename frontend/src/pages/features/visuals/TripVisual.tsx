import { useTranslation } from 'react-i18next'
import { Box, Group, Paper, Stack, Text, Timeline } from '@mantine/core'
import { PUBLICATION_TYPE_COLORS } from '@/lib/badgeColors.generated'
import { TypeBadge } from '@/components/card/common'
import { VisualFrame } from './VisualFrame'
import { ElevationSketch } from './RouteSketch'
import { FakeSegments } from './FakeControls'
import { TripProfile } from './TripProfile'
import { DEMO_TRIP_PROFILES } from './demoTripProfiles'

const ALTITUDES = DEMO_TRIP_PROFILES.flat()
// Sea level as the floor, a little air above the highest point.
const SCALE = { min: 0, max: Math.max(...ALTITUDES) + 60 }

/** A trip's page on « Tous » (TripDetailPage, docs/LEDGER_*.md WEB-329), drawn inert: the bar of its stages (« Tous » then one per stage, in the trip's order), then its dated stages, one route each, under the profile of the whole trip. */
export function TripVisual() {
  const { t } = useTranslation()
  const stages = [
    {
      label: t('features.demo.trip.stage1Label'),
      title: t('features.demo.trip.stage1Title'),
      stats: t('features.demo.trip.stage1Stats'),
    },
    {
      label: t('features.demo.trip.stage2Label'),
      title: t('features.demo.trip.stage2Title'),
      stats: t('features.demo.trip.stage2Stats'),
    },
    {
      label: t('features.demo.trip.stage3Label'),
      title: t('features.demo.trip.stage3Title'),
      stats: t('features.demo.trip.stage3Stats'),
    },
    {
      label: t('features.demo.trip.stage4Label'),
      title: t('features.demo.trip.stage4Title'),
      stats: t('features.demo.trip.stage4Stats'),
    },
  ]
  const color = PUBLICATION_TYPE_COLORS.TRIP

  return (
    <VisualFrame color={color}>
      <Stack gap="md">
        <Group justify="space-between">
          <Text fw={700}>{t('features.demo.trip.title')}</Text>
          <TypeBadge type="TRIP">{t('publicationType.trip')}</TypeBadge>
        </Group>
        <FakeSegments
          active={0}
          columns="minmax(0, 0.6fr) repeat(4, minmax(0, 1fr))"
          items={[
            t('rides.group.all'),
            // Stage numbers only: the full titles are too long for four narrow segments.
            ...stages.map((_, index) => String(index + 1)),
          ]}
        />
        <Paper withBorder radius="md" px="sm" py={8}>
          <TripProfile stages={DEMO_TRIP_PROFILES} {...SCALE} />
        </Paper>
        <Timeline active={stages.length - 1} color={color} bulletSize={28} lineWidth={2}>
          {stages.map((stage, index) => (
            <Timeline.Item
              key={stage.title}
              bullet={
                <Text size="sm" fw={700} c="white">
                  {index + 1}
                </Text>
              }
            >
              <Paper withBorder radius="md" px="sm" py={8}>
                <Group gap="sm" wrap="nowrap">
                  <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                    <Text size="xs" c="dimmed">
                      {stage.label}
                    </Text>
                    <Text fw={600}>{stage.title}</Text>
                    <Text size="sm" c="dimmed">
                      {stage.stats}
                    </Text>
                  </Stack>
                  <Box w={64} style={{ flex: 'none' }}>
                    <ElevationSketch
                      elevations={DEMO_TRIP_PROFILES[index]}
                      height={28}
                      {...SCALE}
                    />
                  </Box>
                </Group>
              </Paper>
            </Timeline.Item>
          ))}
        </Timeline>
      </Stack>
    </VisualFrame>
  )
}
