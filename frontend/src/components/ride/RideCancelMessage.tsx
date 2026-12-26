import { useTranslation } from 'react-i18next'
import { Box, Button, CopyButton, Group, Paper, Skeleton, Stack, Text } from '@mantine/core'
import { IconAlertTriangle, IconBell, IconCheck, IconCopy } from '@tabler/icons-react'
import type { PushReachDto, RideDto } from '@/api/dto'
import { useGetRideCancellationReach } from '@/api/endpoints/rides/rides'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { LIST_REQUEST } from '@/lib/listQuery'
import { nextDeparture } from '@/utils/rideRemoval'

interface RideCancelMessageProps {
  /** The plain confirmation of the cancellation. */
  message: string
  teamSlug: string
  ride: RideDto
  /** `peopleToWarn`: only sizes the placeholder of the figures while they load. */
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
      {reach.isLoading ? (
        // The figures' own lines, hidden: the placeholder has their height at any width and text
        // size, so the buttons below do not move under the finger.
        <Skeleton data-testid="push-reach-loading">
          <Box style={{ visibility: 'hidden' }} aria-hidden>
            <ReachFigures reach={{ available: true, total: registered, reachable: registered }} />
          </Box>
        </Skeleton>
      ) : (
        reach.data?.available && reach.data.total > 0 && <ReachFigures reach={reach.data} />
      )}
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
        <CopyButton value={text}>
          {({ copied, copy }) => (
            <Button
              variant="light"
              color={copied ? 'teal' : undefined}
              onClick={copy}
              leftSection={
                copied ? <IconCheck size={16} aria-hidden /> : <IconCopy size={16} aria-hidden />
              }
            >
              {copied ? t('rides.reach.copied') : t('rides.reach.copy')}
            </Button>
          )}
        </CopyButton>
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
        <Text c="var(--mantine-color-text)">
          {t('rides.reach.others', { others: total - reachable })}
        </Text>
      </Group>
    </Stack>
  )
}
