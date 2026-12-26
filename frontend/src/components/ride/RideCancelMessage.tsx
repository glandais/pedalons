import { useTranslation } from 'react-i18next'
import { Box, Button, Group, Paper, Skeleton, Stack, Text } from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { IconAlertTriangle, IconBell, IconCheck, IconCopy } from '@tabler/icons-react'
import type { PushReachDto, RideDto } from '@/api/dto'
import { useGetRideCancellationReach } from '@/api/endpoints/rides/rides'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { LIST_REQUEST } from '@/lib/listQuery'
import { nextDeparture } from '@/utils/rideRemoval'

/** A form of the answer that only gives the area its height. */
const SIZER = { gridArea: '1 / 1', visibility: 'hidden' } as const

interface RideCancelMessageProps {
  /** The plain confirmation of the cancellation. */
  message: string
  teamSlug: string
  ride: RideDto
  /** `peopleToWarn`: only sizes the area of the figures. */
  registered: number
}

/**
 * What « Annuler la sortie » says when people are registered (docs/LEDGER_*.md NOTIF-34): how many
 * of them a push notification reaches, and a message to paste elsewhere. Mounted by the open dialog
 * only, so the figures are read at each opening, and never prefetched. Nothing here ever holds the
 * cancellation back: loading or failed, the dialog's buttons stay as they are.
 */
export function RideCancelMessage({ message, teamSlug, ride, registered }: RideCancelMessageProps) {
  const { t } = useTranslation()
  const { formatDeparture, isGuessedText } = useRendezvousFormat(ride.timezone)
  const clipboard = useClipboard({ timeout: 1000 })
  const reach = useGetRideCancellationReach(teamSlug, ride.slug, {
    query: { staleTime: 0, gcTime: 0, retry: false },
    request: LIST_REQUEST,
  })
  const text = t('rides.reach.message', {
    name: ride.name,
    // Never « Demain »: the message is read later, somewhere else.
    date: formatDeparture(nextDeparture(ride), { relative: false }),
  })

  return (
    <Stack gap="sm">
      <span>{message}</span>
      {/* One grid cell for the answer and, hidden under it, both of its longest forms: the area has
          its final height from the start and keeps it until the dialog closes, whatever comes back
          (figures, the sentence, nothing), so « Annuler la sortie » never moves under the finger. */}
      <Box style={{ display: 'grid' }}>
        <Box style={SIZER} aria-hidden>
          <ReachFigures reach={{ available: true, total: registered, reachable: registered }} />
        </Box>
        <Box style={SIZER} aria-hidden>
          <ReachFigures reach={{ available: true, total: registered }} />
        </Box>
        <Box style={{ gridArea: '1 / 1' }} data-testid="push-reach">
          {reach.isLoading ? (
            <Skeleton h="100%" data-testid="push-reach-loading" />
          ) : (
            reach.data?.available && reach.data.total > 0 && <ReachFigures reach={reach.data} />
          )}
        </Box>
      </Box>
      <Stack gap="xs">
        <Text size="sm" fw={500} c="var(--mantine-color-text)">
          {t('rides.reach.elsewhere')}
        </Text>
        <Paper withBorder p="sm">
          <Text
            size="sm"
            c="var(--mantine-color-text)"
            style={{ overflowWrap: 'anywhere' }}
            suppressHydrationWarning={isGuessedText}
            data-testid="ride-cancel-text"
          >
            {text}
          </Text>
        </Paper>
        <Button
          variant="light"
          color={clipboard.copied ? 'teal' : undefined}
          onClick={() => clipboard.copy(text)}
          leftSection={
            clipboard.copied ? (
              <IconCheck size={16} aria-hidden />
            ) : (
              <IconCopy size={16} aria-hidden />
            )
          }
        >
          {clipboard.copied ? t('rides.reach.copied') : t('rides.reach.copy')}
        </Button>
        {clipboard.error && (
          <Text size="sm" c="var(--mantine-color-text)" role="alert">
            {t('rides.reach.copyFailed')}
          </Text>
        )}
      </Stack>
    </Stack>
  )
}

/** The figures, or the sentence without them when the server withholds the number. */
function ReachFigures({ reach }: { reach: PushReachDto }) {
  const { t } = useTranslation()
  const { total, reachable } = reach
  if (reachable == null) return <Text c="var(--mantine-color-text)">{t('rides.reach.hidden')}</Text>
  return (
    <Stack gap="xs">
      <Group gap="xs" wrap="nowrap" align="flex-start">
        <IconBell size={18} aria-hidden style={{ flexShrink: 0, marginTop: 3 }} />
        <Text c="var(--mantine-color-text)" fw={500}>
          {t('rides.reach.push', { reachable, total })}
        </Text>
      </Group>
      <Group gap="xs" wrap="nowrap" align="flex-start">
        <IconAlertTriangle
          size={18}
          aria-hidden
          color="var(--mantine-color-warning-text)"
          style={{ flexShrink: 0, marginTop: 3 }}
        />
        <Text c="var(--mantine-color-text)">{t('rides.reach.others')}</Text>
      </Group>
    </Stack>
  )
}
