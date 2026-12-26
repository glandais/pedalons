import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { Alert, Button, Group, Modal, Paper, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { StickyActions } from '@/components/common/StickyActions'
import {
  getGetRideQueryKey,
  getGetRideStoriesQueryKey,
  getRideStories,
  useSaveRideStory,
} from '@/api/endpoints/rides/rides'
import { saveRideStoryBodyTextMax, saveRideStoryBodyTurnoutMax } from '@/api/zod/rides/rides.zod'
import type { RideGroupDto, RideStoryDto } from '@/api/dto'
import { useResponsive } from '@/hooks/useResponsive'
import { ApiClientError } from '@/lib/apiError'
import { groupTitle } from '@/utils/groupTitle'
import { SavedStory } from './SavedStory'

interface RideStoryModalProps {
  onClose: () => void
  teamSlug: string
  rideSlug: string
  group: RideGroupDto
  /** The text on screen when the dialog opened. */
  story?: RideStoryDto
}

/**
 * Writes one group's « Après la sortie » (docs/LEDGER_*.md API-347). Mounted only while open. What
 * is typed survives every failure; a text saved by someone else meanwhile is shown above it, and the
 * next save then replaces that one.
 */
export function RideStoryModal({ onClose, teamSlug, rideSlug, group, story }: RideStoryModalProps) {
  const { t } = useTranslation()
  const { isMobile } = useResponsive()
  const queryClient = useQueryClient()
  const [initial] = useState(() => ({ turnout: story?.turnout ?? '', text: story?.text ?? '' }))
  const [turnout, setTurnout] = useState(initial.turnout)
  const [text, setText] = useState(initial.text)
  // The version the next save replaces: the one seen, never the one a background read brought.
  const [version, setVersion] = useState(story?.version)
  const [failure, setFailure] = useState<{ code?: string; message: string } | null>(null)
  /** The text read after a conflict; `null` when it was removed meanwhile. */
  const [saved, setSaved] = useState<RideStoryDto | null>()
  const [reading, setReading] = useState(false)
  const [leaving, setLeaving] = useState(false)
  // Offline, the save fails at once instead of leaving later, unseen.
  const mutation = useSaveRideStory({
    mutation: { networkMode: 'always' },
    request: { skipErrorToast: true },
  })

  const dirty = turnout !== initial.turnout || text !== initial.text
  const tooLong =
    turnout.length > saveRideStoryBodyTurnoutMax || text.length > saveRideStoryBodyTextMax
  const nothing = version === undefined && !turnout.trim() && !text.trim()
  const storiesKey = getGetRideStoriesQueryKey(teamSlug, rideSlug)

  const describe = (error: unknown) =>
    error instanceof ApiClientError
      ? { code: error.error.code, message: t(`errors.api.${error.error.code}`) }
      : { message: t('errors.api.INTERNAL_ERROR') }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setFailure(null)
    mutation.mutate(
      {
        teamSlug,
        rideSlug,
        groupId: group.id,
        data: {
          turnout: turnout.trim() ? turnout : undefined,
          text: text.trim() ? text : undefined,
          expectedVersion: version,
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: storiesKey })
          notifications.show({ message: t('rides.story.saved'), color: 'green' })
          onClose()
        },
        onError: (error) => {
          const next = describe(error)
          setFailure(next)
          // The ride on screen is out of date: read it and its texts again.
          if (next.code === 'RIDE_STORY_CLOSED') {
            void queryClient.invalidateQueries({
              queryKey: getGetRideQueryKey(teamSlug, rideSlug),
            })
            void queryClient.invalidateQueries({ queryKey: storiesKey })
          }
        },
      }
    )
  }

  const showSaved = async () => {
    setReading(true)
    try {
      const fresh = await queryClient.fetchQuery({
        queryKey: storiesKey,
        queryFn: () => getRideStories(teamSlug, rideSlug, { skipErrorToast: true }),
        staleTime: 0,
      })
      const current = fresh.groups.find((g) => g.groupId === group.id)?.story
      setSaved(current ?? null)
      setVersion(current?.version)
      setFailure(null)
    } catch {
      setFailure({ code: 'RIDE_STORY_CONFLICT', message: t('rides.story.loadError') })
    } finally {
      setReading(false)
    }
  }

  // Not while a save is under way: its outcome would never be told.
  const close = () => {
    if (mutation.isPending) return
    if (dirty) setLeaving(true)
    else onClose()
  }

  const counter = (length: number, max: number) => (
    <Text size="xs" c={length > max ? 'danger' : 'dimmed'} ta="right">
      {t('rides.story.counter', { length, max })}
    </Text>
  )

  return (
    <>
      <Modal
        opened
        onClose={close}
        fullScreen={isMobile}
        closeOnClickOutside={false}
        // Escape answers the confirmation alone while it is open
        closeOnEscape={!leaving}
        title={`${t('rides.story.title')} · ${groupTitle(group.name, t)}`}
        closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      >
        <form onSubmit={submit}>
          <Stack>
            {saved && (
              <Paper withBorder p="sm" radius="md" data-testid="ride-story-saved">
                <Stack gap="xs">
                  <SavedStory story={saved} />
                </Stack>
              </Paper>
            )}

            <Stack gap={4}>
              <TextInput
                label={t('rides.story.turnout')}
                description={t('rides.story.turnoutHint', { count: group.countParticipants })}
                value={turnout}
                onChange={(event) => setTurnout(event.currentTarget.value)}
              />
              {counter(turnout.length, saveRideStoryBodyTurnoutMax)}
            </Stack>

            <Stack gap={4}>
              <Textarea
                autosize
                minRows={4}
                maxRows={12}
                label={t('rides.story.text')}
                description={t('rides.story.textHint')}
                value={text}
                onChange={(event) => setText(event.currentTarget.value)}
              />
              {counter(text.length, saveRideStoryBodyTextMax)}
            </Stack>

            <Text size="sm" c="dimmed">
              {t('rides.story.optional')}
            </Text>

            {failure && (
              <Alert color={failure.code?.startsWith('RIDE_STORY_') ? 'orange' : 'red'}>
                <Stack gap="xs" align="flex-start">
                  <Text size="sm">{failure.message}</Text>
                  {failure.code === 'RIDE_STORY_CONFLICT' && (
                    <Button
                      size="xs"
                      variant="default"
                      loading={reading}
                      onClick={() => void showSaved()}
                    >
                      {t('rides.story.showSaved')}
                    </Button>
                  )}
                </Stack>
              </Alert>
            )}

            <StickyActions in="modal">
              <Group justify="flex-end">
                <Button variant="default" onClick={close} disabled={mutation.isPending}>
                  {t('actions.cancelAction')}
                </Button>
                <Button type="submit" loading={mutation.isPending} disabled={tooLong || nothing}>
                  {t('actions.save')}
                </Button>
              </Group>
            </StickyActions>
          </Stack>
        </form>
      </Modal>
      <ConfirmDialog
        isOpen={leaving}
        onClose={() => setLeaving(false)}
        onConfirm={onClose}
        title={t('leaveGuard.title')}
        message={t('leaveGuard.message')}
        confirmText={t('leaveGuard.leave')}
        cancelText={t('leaveGuard.stay')}
        variant="warning"
        zIndex={300}
        testId="ride-story-leave"
      />
    </>
  )
}
