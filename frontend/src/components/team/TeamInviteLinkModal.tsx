import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18next from 'i18next'
import { useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Center,
  CopyButton,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconCopy, IconLink } from '@tabler/icons-react'
import {
  useGetInviteLink,
  useCreateInviteLink,
  useRevokeInviteLink,
  getGetInviteLinkQueryKey,
} from '@/api/endpoints/team-invitations/team-invitations'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useFormattedDate } from '@/utils/dateFormat'

const VALIDITY_DAYS = [7, 30, 90]
/** Above the dialog this one is opened from, and its dropdown above that. */
const CONFIRM_Z_INDEX = 300

interface TeamInviteLinkModalProps {
  teamSlug: string
  opened: boolean
  onClose: () => void
}

/**
 * The team's one invitation link (API-340). Read only while open, and never prefetched: the token
 * must not end up in the server-rendered HTML.
 */
export function TeamInviteLinkModal({ teamSlug, opened, onClose }: TeamInviteLinkModalProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { formatDate } = useFormattedDate()
  const [days, setDays] = useState(30)
  const [confirming, setConfirming] = useState<'renew' | 'revoke' | null>(null)

  // Read again at each opening: another administrator may have replaced or revoked the link, and a
  // dead one must not be copied.
  const link = useGetInviteLink(teamSlug, { query: { enabled: opened, staleTime: 0 } })
  const createMutation = useCreateInviteLink()
  const revokeMutation = useRevokeInviteLink()

  const done = (message: string) => {
    setConfirming(null)
    void queryClient.invalidateQueries({ queryKey: getGetInviteLinkQueryKey(teamSlug) })
    notifications.show({ message, color: 'green' })
  }
  const create = () =>
    createMutation.mutate(
      { teamSlug, data: { validityDays: days } },
      { onSuccess: () => done(i18next.t('teams.inviteLink.created')) }
    )
  const revoke = () =>
    revokeMutation.mutate(
      { teamSlug },
      { onSuccess: () => done(i18next.t('teams.inviteLink.revoked')) }
    )

  const validity = (zIndex?: number) => (
    <Select
      label={t('teams.inviteLink.validity')}
      value={String(days)}
      onChange={(value) => value && setDays(Number(value))}
      allowDeselect={false}
      data={VALIDITY_DAYS.map((count) => ({
        value: String(count),
        label: t('teams.inviteLink.days', { count }),
      }))}
      comboboxProps={zIndex ? { zIndex } : undefined}
    />
  )

  return (
    <>
      <Modal
        closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
        opened={opened}
        onClose={onClose}
        title={t('teams.inviteLink.open')}
        size="md"
      >
        <Stack>
          <Text size="sm">{t('teams.inviteLink.intro')}</Text>
          <Alert color="yellow" variant="light">
            {t('teams.inviteLink.warning')}
          </Alert>
          {!link.data ? (
            link.isError ? (
              <Button variant="default" onClick={() => void link.refetch()}>
                {t('generic.retry')}
              </Button>
            ) : (
              <Center>
                <Loader size="sm" />
              </Center>
            )
          ) : link.data.active && link.data.url ? (
            <>
              <TextInput
                label={t('teams.inviteLink.open')}
                value={link.data.url}
                readOnly
                onFocus={(event) => event.currentTarget.select()}
                description={t('teams.inviteLink.expiresAt', {
                  date: formatDate(link.data.expiresAt),
                })}
              />
              <CopyButton value={link.data.url}>
                {({ copied, copy }) => (
                  <Button
                    onClick={copy}
                    color={copied ? 'teal' : undefined}
                    leftSection={copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                  >
                    {copied ? t('teams.inviteLink.copied') : t('teams.inviteLink.copy')}
                  </Button>
                )}
              </CopyButton>
              <Group justify="space-between">
                <Button variant="default" onClick={() => setConfirming('renew')}>
                  {t('teams.inviteLink.renew')}
                </Button>
                <Button variant="subtle" color="danger" onClick={() => setConfirming('revoke')}>
                  {t('teams.inviteLink.revoke')}
                </Button>
              </Group>
            </>
          ) : (
            <>
              {validity()}
              <Button
                onClick={create}
                loading={createMutation.isPending}
                leftSection={<IconLink size={16} />}
              >
                {t('teams.inviteLink.create')}
              </Button>
            </>
          )}
        </Stack>
      </Modal>

      <ConfirmDialog
        isOpen={opened && confirming === 'renew'}
        onClose={() => setConfirming(null)}
        onConfirm={create}
        title={t('teams.inviteLink.renew')}
        message={
          <Stack gap="sm">
            <span>{t('teams.inviteLink.renewConfirm')}</span>
            {validity(CONFIRM_Z_INDEX + 100)}
          </Stack>
        }
        confirmText={t('teams.inviteLink.renew')}
        cancelText={t('teams.inviteLink.keep')}
        isLoading={createMutation.isPending}
        zIndex={CONFIRM_Z_INDEX}
      />
      <ConfirmDialog
        isOpen={opened && confirming === 'revoke'}
        onClose={() => setConfirming(null)}
        onConfirm={revoke}
        title={t('teams.inviteLink.revoke')}
        message={t('teams.inviteLink.revokeConfirm')}
        confirmText={t('teams.inviteLink.revoke')}
        cancelText={t('teams.inviteLink.keep')}
        variant="danger"
        isLoading={revokeMutation.isPending}
        zIndex={CONFIRM_Z_INDEX}
      />
    </>
  )
}
