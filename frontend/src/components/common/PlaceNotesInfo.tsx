import { ActionIcon, Modal, Stack, Text } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconInfoCircle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { usePlaceNotes } from '@/hooks/usePlaceNotes'

interface PlaceNotesInfoProps {
  teamSlug: string
  placeId?: string
  placeName: string
  /** Whether the reader may read internal notes (organizer or admin of the place's team). */
  enabled: boolean
}

/** An « info » icon opening a place's internal notes; nothing when there are none or no right. */
export function PlaceNotesInfo({ teamSlug, placeId, placeName, enabled }: PlaceNotesInfoProps) {
  const { t } = useTranslation()
  const [opened, { open, close }] = useDisclosure(false)
  const notes = usePlaceNotes(teamSlug, placeId, enabled)
  if (!notes) return null
  return (
    <>
      <ActionIcon
        type="button"
        variant="subtle"
        color="gray"
        size="sm"
        onClick={open}
        aria-label={t('places.notes.open', { name: placeName })}
        data-testid="place-notes-info"
      >
        <IconInfoCircle size={16} />
      </ActionIcon>
      <Modal
        opened={opened}
        onClose={close}
        size="sm"
        title={t('places.notes.title', { name: placeName })}
        closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      >
        <Stack gap="xs">
          <Text size="xs" c="dimmed">
            {t('places.notes.visibility')}
          </Text>
          <Text size="sm" style={{ whiteSpace: 'pre-line' }} data-testid="place-notes-text">
            {notes}
          </Text>
        </Stack>
      </Modal>
    </>
  )
}
