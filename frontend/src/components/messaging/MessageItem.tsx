import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionIcon, Box, Button, Group, Menu, Stack, Text, Textarea } from '@mantine/core'
import {
  IconCornerUpLeft,
  IconDots,
  IconFlag,
  IconPencil,
  IconTrash,
  IconUserOff,
} from '@tabler/icons-react'
import { MessageMask, ReportTargetType, type MessageDto } from '@/api/dto'
import { sendMessageBodyTextMax } from '@/api/zod/messaging/messaging.zod'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PlainTextWithLinks } from '@/components/common/PlainTextWithLinks'
import { UserAvatar } from '@/components/common/UserAvatar'
import { BlockUserDialog } from '@/components/moderation/BlockUserDialog'
import { ReportModal } from '@/components/moderation/ReportModal'
import { useFormattedDate } from '@/utils/dateFormat'

/** As long as the server takes a correction (`MessageService.EDIT_WINDOW`). */
const EDIT_WINDOW_MS = 15 * 60_000

type Dialog = 'delete' | 'report' | 'block' | null

interface MessageItemProps {
  message: MessageDto
  isOwn: boolean
  /** The same person as just before: neither the face nor the name again. */
  followsOn: boolean
  /** The message this one answers, when the page holds it. */
  answered?: MessageDto
  team: { slug: string; name: string }
  canWrite: boolean
  canModerate: boolean
  onReply: () => void
  onEdit: (text: string) => Promise<unknown>
  onDelete: () => Promise<unknown>
}

export function MessageItem({
  message,
  isOwn,
  followsOn,
  answered,
  team,
  canWrite,
  canModerate,
  onReply,
  onEdit,
  onDelete,
}: MessageItemProps) {
  const { t } = useTranslation()
  const { formatTime } = useFormattedDate()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const correction = useRef<HTMLDivElement>(null)
  const editing = draft !== null
  const { author, mask } = message
  const name = author?.displayName ?? ''

  // The browser keeps the caret in view, not « Enregistrer » below it: on the last message, a phone's
  // keyboard opening, or a correction that grows by a line, would leave it under the composer.
  useEffect(() => {
    const block = correction.current
    if (!editing || !block) return
    const reveal = () => block.scrollIntoView({ block: 'nearest' })
    const observer = new ResizeObserver(reveal)
    observer.observe(block)
    window.visualViewport?.addEventListener('resize', reveal)
    return () => {
      observer.disconnect()
      window.visualViewport?.removeEventListener('resize', reveal)
    }
  }, [editing])

  const run = async (action: Promise<unknown>, then: () => void) => {
    setBusy(true)
    try {
      await action
      then()
    } catch {
      // The API error is already shown by the axios mutator.
    } finally {
      setBusy(false)
    }
  }

  const canEdit =
    isOwn && canWrite && !mask && Date.now() - Date.parse(message.createdAt) < EDIT_WINDOW_MS
  const canReply = canWrite && !mask
  const canDelete = mask !== MessageMask.DELETED && (isOwn || canModerate)
  const canReport = !isOwn && !mask
  const hasMenu = canEdit || canReply || canDelete || canReport

  const answeredText = answered?.mask
    ? t(`messages.mask.${answered.mask satisfies MessageMask}`)
    : answered?.text

  return (
    <Group
      component="article"
      data-testid="message"
      align="flex-start"
      gap="xs"
      wrap="nowrap"
      justify={isOwn ? 'flex-end' : 'flex-start'}
      mt={followsOn ? 4 : 'md'}
    >
      {!isOwn && (
        <Box w={32} style={{ flexShrink: 0 }}>
          {!followsOn && author && <UserAvatar user={author} size={32} />}
        </Box>
      )}
      <Stack gap={2} align={isOwn ? 'flex-end' : 'flex-start'} maw="84%" style={{ minWidth: 0 }}>
        {!followsOn && (
          <Text size="xs" c="dimmed">
            {!isOwn && (
              <Text span inherit fw={600} c="var(--mantine-color-text)">
                {name}
                {' · '}
              </Text>
            )}
            <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
          </Text>
        )}
        {editing ? (
          <Stack ref={correction} gap={4} w="100%" miw={240}>
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              aria-label={t('messages.edit.label')}
              maxLength={sendMessageBodyTextMax}
              autosize
              autoFocus
              maxRows={8}
            />
            <Group gap="xs" justify="flex-end">
              <Button size="xs" variant="default" onClick={() => setDraft(null)} disabled={busy}>
                {t('actions.cancelAction')}
              </Button>
              <Button
                size="xs"
                loading={busy}
                disabled={!draft.trim()}
                onClick={() => void run(onEdit(draft.trim()), () => setDraft(null))}
              >
                {t('messages.edit.save')}
              </Button>
            </Group>
          </Stack>
        ) : (
          <Group
            gap={4}
            wrap="nowrap"
            align="center"
            style={{ flexDirection: isOwn ? 'row-reverse' : 'row' }}
          >
            <Box
              px="sm"
              py={6}
              bg={
                isOwn ? 'var(--mantine-color-primary-light)' : 'var(--mantine-color-default-hover)'
              }
              style={{ borderRadius: 'var(--mantine-radius-md)', minWidth: 0 }}
            >
              {message.replyToSeq != null && (
                <Text
                  size="xs"
                  c="dimmed"
                  lineClamp={2}
                  pl="xs"
                  mb={4}
                  style={{ borderLeft: '2px solid var(--mantine-color-default-border)' }}
                >
                  {answeredText
                    ? `${answered?.author?.displayName ?? ''} : ${answeredText}`
                    : t('messages.reply.older')}
                </Text>
              )}
              {mask ? (
                <Text size="sm" c="dimmed" fs="italic">
                  {t(`messages.mask.${mask satisfies MessageMask}`)}
                </Text>
              ) : (
                <Text size="sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  <PlainTextWithLinks text={message.text ?? ''} />
                  {message.editedAt && (
                    <Text span size="xs" c="dimmed">
                      {' '}
                      {t('messages.edited')}
                    </Text>
                  )}
                </Text>
              )}
            </Box>
            {hasMenu && (
              <Menu position="bottom-end" withinPortal>
                <Menu.Target>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    size="sm"
                    aria-label={
                      isOwn
                        ? t('messages.actions.ariaLabelOwn')
                        : t('messages.actions.ariaLabel', { name })
                    }
                  >
                    <IconDots size={14} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  {canReply && (
                    <Menu.Item leftSection={<IconCornerUpLeft size={16} />} onClick={onReply}>
                      {t('messages.actions.reply')}
                    </Menu.Item>
                  )}
                  {canEdit && (
                    <Menu.Item
                      leftSection={<IconPencil size={16} />}
                      onClick={() => setDraft(message.text ?? '')}
                    >
                      {t('messages.actions.edit')}
                    </Menu.Item>
                  )}
                  {canReport && (
                    <Menu.Item
                      leftSection={<IconFlag size={16} />}
                      onClick={() => setDialog('report')}
                    >
                      {t('moderation.report.menu')}
                    </Menu.Item>
                  )}
                  {canDelete && (
                    <Menu.Item
                      color="danger"
                      leftSection={<IconTrash size={16} />}
                      onClick={() => setDialog('delete')}
                    >
                      {t('actions.delete')}
                    </Menu.Item>
                  )}
                  {canReport && author && (
                    <Menu.Item
                      color="danger"
                      leftSection={<IconUserOff size={16} />}
                      onClick={() => setDialog('block')}
                    >
                      {t('moderation.block.menu', { name })}
                    </Menu.Item>
                  )}
                </Menu.Dropdown>
              </Menu>
            )}
          </Group>
        )}
      </Stack>

      <ConfirmDialog
        isOpen={dialog === 'delete'}
        onClose={() => setDialog(null)}
        onConfirm={() => void run(onDelete(), () => setDialog(null))}
        title={t('messages.confirmDelete.title')}
        message={t('messages.confirmDelete.message')}
        confirmText={t('actions.delete')}
        variant="danger"
        isLoading={busy}
      />
      {canReport && (
        <ReportModal
          opened={dialog === 'report'}
          onClose={() => setDialog(null)}
          teamSlug={team.slug}
          teamName={team.name}
          targetType={ReportTargetType.MESSAGE}
          targetId={message.id}
        />
      )}
      {canReport && author && (
        <BlockUserDialog
          opened={dialog === 'block'}
          onClose={() => setDialog(null)}
          user={author}
        />
      )}
    </Group>
  )
}
