import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  Badge,
  Box,
  Button,
  Checkbox,
  Group,
  Modal,
  Progress,
  Skeleton,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core'
import { IconMessage } from '@tabler/icons-react'
import { Status, type RideDto, type RideGroupDto } from '@/api/dto'
import { UserAvatar } from '@/components/common/UserAvatar'
import { RideMessageModal } from '@/components/ride/RideMessageModal'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useResponsive } from '@/hooks/useResponsive'
import { apiErrorCode, apiErrorStatus } from '@/lib/apiError'
import { groupTitle } from '@/utils/groupTitle'
import { useRollCall } from './useRollCall'

interface RollCallModalProps {
  onClose: () => void
  teamSlug: string
  rideSlug: string
  /** The ride and the group as they were when it was opened. */
  ride: RideDto
  group: RideGroupDto
}

/**
 * The roll call of one group (docs/LEDGER_*.md API-348): a dialog, never a route — an installed app
 * would claim the address. Mounted only while open: the names are read then, not before.
 */
export function RollCallModal({ onClose, teamSlug, rideSlug, ride, group }: RollCallModalProps) {
  const { t } = useTranslation()
  const { isMobile } = useResponsive()
  const departure = useRendezvousFormat(ride.timezone)
  const { people, presentCount, pending, inMemory, tick, error, isError, refetch } = useRollCall(
    teamSlug,
    rideSlug,
    group.id
  )
  const [writing, setWriting] = useState(false)
  const [openedAt] = useState(() => Date.now())

  const status = apiErrorStatus(error)
  // Closed or no longer theirs: the names already read are not shown any more.
  const refused = isError && (status === 403 || status === 404 || status === 409)
  const list = refused ? undefined : people
  // Decision D12: who may change the ride, before the departure.
  const canWrite =
    ride.permissions.canEdit &&
    ride.status === Status.PUBLISHED &&
    !ride.deleted &&
    group.countParticipants > 0 &&
    Date.parse(group.startAt) > openedAt

  return (
    <>
      <Modal
        opened
        onClose={onClose}
        fullScreen={isMobile}
        // Escape answers the message dialog alone while it is open
        closeOnEscape={!writing}
        title={t('rides.rollCall.title')}
        closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      >
        <Stack gap="sm">
          <Box>
            <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
              {groupTitle(group.name, t)}
            </Text>
            <Text size="sm" c="dimmed">
              {departure.formatDeparture(group.startAt)}
            </Text>
          </Box>

          {list && list.length > 0 && (
            <Box>
              <Box aria-live="polite" data-testid="roll-call-count">
                <Text fw={700} size="xl">
                  {t('rides.rollCall.count', { present: presentCount, count: list.length })}
                </Text>
                <Text size="sm" c="dimmed">
                  {t('rides.rollCall.atStart')}
                </Text>
              </Box>
              <Progress value={(presentCount / list.length) * 100} mt={4} aria-hidden />
            </Box>
          )}

          {refused ? (
            <Alert color="orange" variant="light">
              {t(`errors.api.${apiErrorCode(error) ?? 'INTERNAL_ERROR'}`)}
            </Alert>
          ) : list ? (
            list.length === 0 ? (
              <Text size="sm">{t('rides.rollCall.empty')}</Text>
            ) : (
              <Stack gap={0}>
                {list.map((person) => {
                  const leader = group.leader?.id === person.user.id
                  return (
                    <UnstyledButton
                      key={person.user.id}
                      role="checkbox"
                      aria-checked={person.present}
                      aria-label={
                        leader
                          ? `${person.user.displayName}, ${t('rides.detail.groups.leader')}`
                          : person.user.displayName
                      }
                      onClick={() => tick(person, !person.present)}
                      mih={60}
                      py={6}
                      style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
                    >
                      <Group gap="sm" wrap="nowrap">
                        <Checkbox.Indicator checked={person.present} size="md" />
                        <UserAvatar user={person.user} size={32} />
                        <Text style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                          {person.user.displayName}
                        </Text>
                        {leader && (
                          <Badge size="sm" variant="light" style={{ flexShrink: 0 }}>
                            {t('rides.detail.groups.leader')}
                          </Badge>
                        )}
                      </Group>
                    </UnstyledButton>
                  )
                })}
              </Stack>
            )
          ) : isError ? (
            <Alert color="orange" variant="light">
              <Group justify="space-between" gap="sm">
                <Text size="sm">{t('rides.rollCall.loadError')}</Text>
                <Button size="xs" variant="default" onClick={() => void refetch()}>
                  {t('generic.retry')}
                </Button>
              </Group>
            </Alert>
          ) : (
            <Stack gap="xs" data-testid="roll-call-loading">
              <Skeleton height={48} />
              <Skeleton height={48} />
              <Skeleton height={48} />
            </Stack>
          )}

          {/* Under the list: appearing while one ticks, it moves no row. */}
          {pending > 0 && (
            <Alert color="orange" variant="light" data-testid="roll-call-modal-pending">
              <Text size="sm">{t('rides.rollCall.pending', { count: pending })}</Text>
              {inMemory && <Text size="sm">{t('rides.rollCall.memoryOnly')}</Text>}
            </Alert>
          )}
          <Stack gap={2}>
            <Text size="xs" c="dimmed">
              {t('rides.rollCall.others')}
            </Text>
            <Text size="xs" c="dimmed">
              {t('rides.rollCall.privacy')}
            </Text>
          </Stack>

          {canWrite && (
            <Button
              variant="default"
              leftSection={<IconMessage size={16} />}
              onClick={() => setWriting(true)}
            >
              {t('rides.rollCall.write')}
            </Button>
          )}
        </Stack>
      </Modal>
      {writing && (
        <RideMessageModal
          teamSlug={teamSlug}
          ride={ride}
          initialGroupId={group.id}
          onClose={() => setWriting(false)}
        />
      )}
    </>
  )
}
