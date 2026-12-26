import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { Alert, Button, Group, Modal, Select, Stack, Text, Textarea } from '@mantine/core'
import { IconInfoCircle } from '@tabler/icons-react'
import { StickyActions } from '@/components/common/StickyActions'
import { getGetRideQueryKey, useSendRideMessage } from '@/api/endpoints/rides/rides'
import {
  sendRideMessageBodyMessageMax,
  sendRideMessageBodyMessageRegExp,
} from '@/api/zod/rides/rides.zod'
import type { RideDto } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import { groupTitle } from '@/utils/groupTitle'

/** The `Select`'s value for « everyone »: no `groupId` is sent. */
const EVERYONE = 'all'

interface RideMessageModalProps {
  onClose: () => void
  teamSlug: string
  ride: RideDto
  /** The group already chosen (the roll call's, docs/LEDGER_*.md API-348); everyone otherwise. */
  initialGroupId?: string
}

interface Failure {
  color: 'orange' | 'red'
  message: string
}

/**
 * Writes to the people registered in a ride, all of them or one group (docs/LEDGER_*.md NOTIF-33):
 * a short plain text, received in their notifications. Mounted only while open.
 */
export function RideMessageModal({
  onClose,
  teamSlug,
  ride,
  initialGroupId,
}: RideMessageModalProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<Failure | null>(null)
  const [openedAt] = useState(() => Date.now())
  // The choice outlives its option: a group that leaves meanwhile is still the one sent, and the
  // server refuses it — never everyone in its place.
  const [recipients, setRecipients] = useState(initialGroupId ?? EVERYONE)
  // Every failure is rendered here: the global toast would duplicate it. Offline, the send fails at
  // once instead of being queued: a message that leaves later, unseen, would be sent twice.
  const mutation = useSendRideMessage({
    mutation: { networkMode: 'always' },
    request: { skipErrorToast: true },
  })

  // The groups still to leave with someone in them: the only ones written to.
  const groups = (ride.groups ?? []).filter(
    (group) => group.countParticipants > 0 && Date.parse(group.startAt) > openedAt
  )
  const everyone = groups.reduce((total, group) => total + group.countParticipants, 0)

  const form = useForm({
    initialValues: { message: '' },
    validate: {
      message: (value) =>
        sendRideMessageBodyMessageRegExp.test(value) ? null : t('rides.message.error.blank'),
    },
  })
  const length = form.values.message.length

  const describe = (error: unknown): Failure => {
    if (!(error instanceof ApiClientError)) {
      return { color: 'red', message: t('errors.api.INTERNAL_ERROR') }
    }
    switch (error.error.code) {
      case 'RIDE_MESSAGE_RATE_LIMITED': {
        if (!error.retryAfterSeconds) {
          return { color: 'orange', message: t('errors.api.RIDE_MESSAGE_RATE_LIMITED') }
        }
        const minutes = Math.max(1, Math.ceil(error.retryAfterSeconds / 60))
        return {
          color: 'orange',
          message:
            minutes <= 60
              ? t('rides.message.rateLimitedMinutes', { count: minutes })
              : t('rides.message.rateLimitedHours', { count: Math.ceil(minutes / 60) }),
        }
      }
      case 'RIDE_MESSAGE_CLOSED':
      case 'RIDE_MESSAGE_NO_RECIPIENT':
        return { color: 'orange', message: t(`errors.api.${error.error.code}`) }
      default:
        return { color: 'red', message: t(`errors.api.${error.error.code}`) }
    }
  }

  const handleSubmit = form.onSubmit((values) => {
    setFailure(null)
    mutation.mutate(
      {
        teamSlug,
        rideSlug: ride.slug,
        data: {
          message: values.message,
          groupId: recipients === EVERYONE ? undefined : recipients,
        },
      },
      {
        onSuccess: ({ recipientCount }) => {
          notifications.show({
            message: t('rides.message.sent', { count: recipientCount }),
            color: 'green',
          })
          onClose()
        },
        // The text is kept on every failure.
        onError: (error) => {
          setFailure(describe(error))
          // The ride on screen is out of date: read it again.
          if (
            error instanceof ApiClientError &&
            (error.error.code === 'RIDE_MESSAGE_CLOSED' ||
              error.error.code === 'RIDE_MESSAGE_NO_RECIPIENT')
          ) {
            void queryClient.invalidateQueries({
              queryKey: getGetRideQueryKey(teamSlug, ride.slug),
            })
          }
        },
      }
    )
  })

  // Not while a send is under way: its outcome would never be told, and the message written again.
  const close = () => {
    if (!mutation.isPending) onClose()
  }

  return (
    <Modal
      opened
      onClose={close}
      // The text lives in this dialog only: a click beside it must not lose it.
      closeOnClickOutside={length === 0}
      title={t('rides.message.title')}
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
    >
      <form onSubmit={handleSubmit}>
        <Stack>
          {(groups.length > 1 || recipients !== EVERYONE) && (
            <Select
              label={t('rides.message.recipients')}
              value={recipients}
              onChange={(value) => setRecipients(value ?? EVERYONE)}
              allowDeselect={false}
              data={[
                { value: EVERYONE, label: t('rides.message.everyone', { total: everyone }) },
                ...groups.map((group) => ({
                  value: group.id,
                  label: t('rides.message.group', {
                    group: groupTitle(group.name, t),
                    total: group.countParticipants,
                  }),
                })),
              ]}
            />
          )}

          <Stack gap={4}>
            <Textarea
              autosize
              minRows={3}
              maxRows={8}
              label={t('rides.message.label')}
              placeholder={t('rides.message.placeholder')}
              {...form.getInputProps('message')}
            />
            <Text
              size="xs"
              c={length > sendRideMessageBodyMessageMax ? 'danger' : 'dimmed'}
              ta="right"
            >
              {t('rides.message.counter', { length, max: sendRideMessageBodyMessageMax })}
            </Text>
          </Stack>

          <Alert variant="light" icon={<IconInfoCircle size={16} />}>
            {t('rides.message.notice')}
          </Alert>

          {failure && <Alert color={failure.color}>{failure.message}</Alert>}

          <StickyActions in="modal">
            <Group justify="flex-end">
              <Button variant="default" onClick={close} disabled={mutation.isPending}>
                {t('actions.cancelAction')}
              </Button>
              <Button
                type="submit"
                loading={mutation.isPending}
                disabled={length === 0 || length > sendRideMessageBodyMessageMax}
              >
                {t('rides.message.send')}
              </Button>
            </Group>
          </StickyActions>
        </Stack>
      </form>
    </Modal>
  )
}
