import { useTranslation } from 'react-i18next'
import { Paper, Stack, Text } from '@mantine/core'
import type { RideDto, RideGroupDto } from '@/api/dto'
import { StatsCard } from '@/components/publication/StatsCard'

/**
 * Departure, pace, distance and climb of a group — each one only when the group has it: the shared
 * `StatsCard` (docs/LEDGER_*.md WEB-155). On the group chosen in a ride's
 * bar (WEB-310) and on a solo ride's (WEB-79).
 */
export function GroupStats({
  ride,
  group,
  arrival,
  routeToCome = false,
}: {
  ride: RideDto
  group: RideGroupDto
  /** The estimated arrival of the group's leg, when the forecast gives one. */
  arrival: string | undefined
  /** The group has no route yet and the ride is still to come: « Parcours à venir » (WEB-253). */
  routeToCome?: boolean
}) {
  const { t } = useTranslation()
  const stats = (
    <StatsCard
      timezone={ride.timezone}
      departure={group.startAt}
      averageSpeed={group.averageSpeed}
      distance={group.distance}
      elevationGain={group.elevationGain}
      arrival={arrival}
      testId="group-stats"
    />
  )
  if (!routeToCome) return stats
  return (
    <Stack gap="sm">
      {stats}
      <Paper withBorder p="md" data-testid="group-route-to-come">
        <Text size="sm" c="dimmed">
          {t('rides.detail.groups.routeToCome')}
        </Text>
      </Paper>
    </Stack>
  )
}
