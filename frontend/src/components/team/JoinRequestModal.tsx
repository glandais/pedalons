import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core'
import { useResponsive } from '@/hooks/useResponsive'

/** Same cap as `CreateJoinRequestRequest.message`. */
const MESSAGE_MAX_LENGTH = 280

interface JoinRequestModalProps {
  opened: boolean
  onClose: () => void
  teamName: string
  /** The caller closes the dialog once the request is in: a failure keeps what was typed. */
  onSend: (message: string, onSent: () => void) => void
  isSending: boolean
}

/** « Demander à rejoindre »: what the administrators will see, and an optional message. */
export function JoinRequestModal({
  opened,
  onClose,
  teamName,
  onSend,
  isSending,
}: JoinRequestModalProps) {
  const { t } = useTranslation()
  const { isMobile } = useResponsive()
  const [message, setMessage] = useState('')

  const close = () => {
    setMessage('')
    onClose()
  }

  return (
    <Modal
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened={opened}
      onClose={close}
      title={t('teams.joinRequest.open')}
      fullScreen={isMobile}
      centered
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSend(message, close)
        }}
      >
        <Stack>
          <Text size="sm">{t('teams.joinRequest.intro', { team: teamName })}</Text>
          <Textarea
            label={t('teams.joinRequest.messageLabel')}
            description={`${t('teams.joinRequest.messageHint')} · ${t('teams.joinRequest.counter', {
              length: message.length,
              max: MESSAGE_MAX_LENGTH,
            })}`}
            value={message}
            onChange={(event) => setMessage(event.currentTarget.value)}
            maxLength={MESSAGE_MAX_LENGTH}
            autosize
            minRows={3}
            maxRows={8}
            data-autofocus
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={close} disabled={isSending}>
              {t('actions.cancelAction')}
            </Button>
            <Button type="submit" loading={isSending}>
              {t('teams.joinRequest.send')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
