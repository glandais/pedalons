import type { UseFormReturnType } from '@mantine/form'
import { Alert, Button, Stack, Text } from '@mantine/core'
import { IconClockExclamation } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import type { RideRequest } from '@/api/dto'
import { normalizeWallTime } from '@/utils/wallTime'

/** Past this gap the group's time is more likely past midnight than a ride to move earlier. */
const MAX_PROPOSED_MINUTES = 12 * 60

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

/**
 * A group leaving before the ride's own time (docs/LEDGER_*.md WEB-404): flagged, with a button to
 * move the ride earlier. Never moved by itself: the groups without a time of their own leave with
 * the ride, and are named before the button is pressed. A group's time is always on the ride's day
 * (the server's rule, `EventTimezoneResolver.groupStart`), so comparing wall times is enough.
 */
export function EarlyGroupNotice({
  form,
  label,
}: {
  form: UseFormReturnType<RideRequest>
  label: (index: number) => string
}) {
  const { t } = useTranslation()
  if (!form.values.dateTime) return null
  const wall = normalizeWallTime(form.values.dateTime)
  const rideTime = wall.slice(11, 16)
  const groups = form.values.groups.map((group, index) => ({
    time: group.time?.slice(0, 5),
    name: label(index),
  }))
  const early = groups
    .filter((g): g is { time: string; name: string } => !!g.time && g.time < rideTime)
    .sort((a, b) => a.time.localeCompare(b.time))
  const first = early[0]
  if (!first) return null
  const following = groups.filter((g) => !g.time).map((g) => g.name)
  const proposed = minutesOf(rideTime) - minutesOf(first.time) <= MAX_PROPOSED_MINUTES

  return (
    <Alert color="yellow" icon={<IconClockExclamation size={18} />} data-testid="sheet-early-group">
      <Stack gap="xs" align="flex-start">
        {early.map((group, i) => (
          <Text size="sm" key={i}>
            {t('rides.sheet.earlyGroup.leaves', {
              name: group.name,
              time: group.time,
              rideTime,
            })}
          </Text>
        ))}
        <Text size="sm">{t('rides.sheet.earlyGroup.sameDay')}</Text>
        {proposed && following.length > 0 && (
          <Text size="sm">
            {t('rides.sheet.earlyGroup.following', { names: following.join(', ') })}
          </Text>
        )}
        {proposed && (
          <Button
            variant="default"
            size="xs"
            mih={{ base: 44, sm: 0 }}
            onClick={() => form.setFieldValue('dateTime', `${wall.slice(0, 11)}${first.time}:00`)}
          >
            {t('rides.sheet.earlyGroup.move', { time: first.time })}
          </Button>
        )}
      </Stack>
    </Alert>
  )
}
