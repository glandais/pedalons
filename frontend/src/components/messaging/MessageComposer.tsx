import { useId, useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionIcon, CloseButton, Group, Stack, Text, Textarea } from '@mantine/core'
import { IconLock, IconSend } from '@tabler/icons-react'
import { sendMessageBodyTextMax } from '@/api/zod/messaging/messaging.zod'
import { useMessagingStore } from '@/store/messagingStore'

interface MessageComposerProps {
  /** Under what the draft is kept: moving to another conversation and back finds it again. */
  draftKey: string
  /** Who will read: said above the field, whatever the conversation. */
  readers: string
  placeholder: string
  replyingTo?: { author: string; onCancel: () => void }
  sending?: boolean
  /** False keeps the text. */
  onSend: (text: string) => boolean | Promise<boolean>
}

/** Enter sends and Shift+Enter breaks the line; on a touch keyboard Enter breaks it, the button sends. */
export function MessageComposer({
  draftKey,
  readers,
  placeholder,
  replyingTo,
  sending = false,
  onSend,
}: MessageComposerProps) {
  const { t } = useTranslation()
  const text = useMessagingStore((state) => state.drafts[draftKey] ?? '')
  const setDraft = useMessagingStore((state) => state.setDraft)
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const readersId = useId()
  const length = text.trim().length
  const tooLong = length > sendMessageBodyTextMax

  const submit = async () => {
    if (length === 0 || tooLong || sending) return
    if (await onSend(text.trim())) setDraft(draftKey, '')
    fieldRef.current?.focus()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    event.preventDefault()
    void submit()
  }

  return (
    <Stack
      component="form"
      gap={6}
      p="sm"
      style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      {replyingTo && (
        <Group gap={4} wrap="nowrap">
          <Text size="xs" c="dimmed" truncate style={{ flex: 1 }}>
            {t('messages.reply.to', { name: replyingTo.author })}
          </Text>
          <CloseButton
            size="sm"
            aria-label={t('messages.reply.cancel')}
            onClick={replyingTo.onCancel}
          />
        </Group>
      )}
      <Group gap={6} wrap="nowrap" c="dimmed">
        <IconLock size={14} aria-hidden style={{ flexShrink: 0 }} />
        <Text size="xs" id={readersId} data-testid="message-readers">
          {readers}
        </Text>
      </Group>
      <Group gap="xs" align="flex-end" wrap="nowrap">
        <Textarea
          ref={fieldRef}
          value={text}
          onChange={(event) => setDraft(draftKey, event.currentTarget.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-describedby={readersId}
          autosize
          minRows={1}
          maxRows={6}
          error={tooLong && t('messages.form.tooLong', { max: sendMessageBodyTextMax })}
          style={{ flex: 1 }}
        />
        <ActionIcon
          type="submit"
          size="input-sm"
          variant="filled"
          loading={sending}
          disabled={length === 0 || tooLong}
          aria-label={t('messages.form.submit')}
        >
          <IconSend size={18} />
        </ActionIcon>
      </Group>
    </Stack>
  )
}
