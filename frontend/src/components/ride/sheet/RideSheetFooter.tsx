import { useTranslation } from 'react-i18next'
import { Alert, Button, Group, Stack, Text } from '@mantine/core'
import { Status } from '@/api/dto'
import type { AutosaveState } from './useRideAutosave'

export interface RideSheetFooterProps {
  /** A draft is saved as it goes; any other ride is saved once, when asked. */
  mode: 'draft' | 'edit'
  /** The status the ride has now (an edit keeps it). */
  status: Status
  state: AutosaveState
  /** The form differs from the saved ride. */
  dirty: boolean
  /** The form accepts what it holds. */
  valid: boolean
  /** The ride exists on the server: only then can a draft be deleted. */
  exists: boolean
  /** Groups the ride gives no route yet, when the team has routes: they will read « Parcours à venir ». */
  groupsWithoutRoute: number
  /** A publication or a save asked for is under way. */
  busy: boolean
  /** The sheet cannot know what its groups are doing while a route is being made. */
  disabled?: boolean
  onPublish: () => void
  onDiscard: () => void
  onDeleteDraft: () => void
  onReload: () => void
  onClose: () => void
}

function timeOf(at: Date, language: string): string {
  return new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' }).format(at)
}

/**
 * The foot of the ride sheet (docs/LEDGER_*.md WEB-253). A draft says how its saving goes — « Enregistré
 * à 18:42 », what is wrong when it did not — and has one full button, « Publier ». A ride already
 * published says « Modifications non publiées » and offers to publish them or to drop them: nothing
 * of it is kept between two sessions.
 */
export function RideSheetFooter(props: RideSheetFooterProps) {
  const { t, i18n } = useTranslation()
  const { mode, status, state, dirty, valid, exists, busy, groupsWithoutRoute } = props

  let message: string
  let tone: 'dimmed' | 'red' = 'dimmed'
  if (mode === 'edit') {
    message = dirty ? t('rides.sheet.footer.unpublished') : t('rides.sheet.footer.noChange')
  } else {
    switch (state.kind) {
      case 'saving':
        message = t('rides.sheet.footer.saving')
        break
      case 'saved':
        message = t('rides.sheet.footer.saved', { time: timeOf(state.at, i18n.language) })
        break
      case 'pending':
        message = t('rides.sheet.footer.pending')
        break
      case 'paused':
        message = t('rides.sheet.footer.paused')
        break
      case 'invalid':
        message = t('rides.sheet.footer.invalid')
        tone = 'red'
        break
      case 'error':
        message = t('rides.sheet.footer.error', {
          reason: state.code ? t(`errors.api.${state.code}`) : t('rides.sheet.footer.errorUnknown'),
        })
        tone = 'red'
        break
      default:
        message = exists ? t('rides.sheet.footer.draft') : t('rides.sheet.footer.notCreated')
    }
  }
  const conflict = state.kind === 'conflict'
  const cancelled = status === Status.CANCELLED
  const publishLabel =
    mode === 'draft'
      ? t('rides.sheet.footer.publish')
      : cancelled
        ? t('rides.sheet.footer.saveChanges')
        : t('rides.sheet.footer.publishChanges')

  return (
    <Stack gap="sm" pt="md" data-testid="sheet-footer">
      {conflict && (
        <Alert color="orange" data-testid="sheet-footer-conflict">
          <Group justify="space-between" wrap="nowrap" gap="sm">
            <Text size="sm">{t('rides.sheet.footer.conflict')}</Text>
            <Button size="xs" variant="default" onClick={props.onReload}>
              {t('rides.sheet.footer.reload')}
            </Button>
          </Group>
        </Alert>
      )}
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <Stack gap={2}>
          <Text size="sm" c={tone} data-testid="sheet-footer-state">
            {message}
          </Text>
          {groupsWithoutRoute > 0 && (
            <Text size="xs" c="dimmed" data-testid="sheet-footer-upcoming">
              {t('rides.sheet.footer.upcoming', { count: groupsWithoutRoute })}
            </Text>
          )}
        </Stack>
        <Group gap="xs">
          {mode === 'draft' && exists && (
            <Button
              variant="subtle"
              color="danger"
              data-testid="sheet-delete-draft"
              disabled={props.disabled || busy}
              onClick={props.onDeleteDraft}
            >
              {t('rides.sheet.footer.deleteDraft')}
            </Button>
          )}
          {mode === 'edit' && (
            <Button
              variant="default"
              data-testid="sheet-discard"
              disabled={!dirty || busy}
              onClick={props.onDiscard}
            >
              {t('rides.sheet.footer.discard')}
            </Button>
          )}
          <Button variant="default" data-testid="sheet-close" onClick={props.onClose}>
            {t('actions.close')}
          </Button>
          <Button
            data-testid="sheet-publish"
            disabled={props.disabled || conflict || !valid || busy || (mode === 'edit' && !dirty)}
            loading={busy}
            onClick={props.onPublish}
          >
            {publishLabel}
          </Button>
        </Group>
      </Group>
    </Stack>
  )
}
