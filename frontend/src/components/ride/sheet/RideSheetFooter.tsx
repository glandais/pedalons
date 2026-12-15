import { StickyActions } from '@/components/common/StickyActions'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionIcon, Alert, Button, Group, Stack, Text } from '@mantine/core'
import { IconTrash } from '@tabler/icons-react'
import { useResponsive } from '@/hooks/useResponsive'
import { Status } from '@/api/dto'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useFormattedDate } from '@/utils/dateFormat'
import type { InvalidField } from './rideAutosave'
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
  /** What the form refuses, to name it when the ride cannot be saved. */
  missing?: InvalidField[]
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
  /** « Réessayer » after a refusal or a lost connection. */
  onRetry?: () => void
  onClose: () => void
}

/**
 * The foot of the ride sheet (docs/LEDGER_*.md WEB-253). A draft says how its saving goes — « Enregistré
 * à 18:42 », what is wrong when it did not — and has one full button, « Publier ». A ride already
 * published says « Modifications non publiées » and offers to publish them or to drop them: nothing
 * of it is kept between two sessions.
 */
export function RideSheetFooter(props: RideSheetFooterProps) {
  const { t, i18n } = useTranslation()
  const { formatTime } = useFormattedDate()
  const { isMobile } = useResponsive()
  const [confirmingReload, setConfirmingReload] = useState(false)
  const { mode, status, state, dirty, valid, exists, busy, groupsWithoutRoute } = props
  // What the form lacks, in words (« le lieu de départ »): empty when only the generic can be said
  const fieldNames: Record<Exclude<InvalidField, 'other'>, string> = {
    name: t('rides.sheet.footer.field.name'),
    dateTime: t('rides.sheet.footer.field.dateTime'),
    startPlaceId: t('rides.sheet.footer.field.startPlaceId'),
    groups: t('rides.sheet.footer.field.groups'),
  }
  const named = (props.missing ?? []).filter(
    (field): field is Exclude<InvalidField, 'other'> => field !== 'other'
  )
  const lacking = named.length
    ? new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
        named.map((field) => fieldNames[field])
      )
    : undefined

  let message: string
  let tone: 'dimmed' | 'red' = 'dimmed'
  if (mode === 'edit') {
    if (!valid && dirty) {
      message = lacking
        ? t('rides.sheet.footer.missingToPublish', { fields: lacking })
        : t('rides.sheet.footer.invalid')
      tone = 'red'
    } else {
      message = dirty ? t('rides.sheet.footer.unpublished') : t('rides.sheet.footer.noChange')
    }
  } else {
    switch (state.kind) {
      case 'saving':
        message = t('rides.sheet.footer.saving')
        break
      case 'saved':
        message = t('rides.sheet.footer.saved', { time: formatTime(state.at) })
        break
      case 'pending':
        message = t('rides.sheet.footer.pending')
        break
      case 'paused':
        message = t('rides.sheet.footer.paused')
        break
      case 'invalid':
        message = lacking
          ? t('rides.sheet.footer.missing', { fields: lacking })
          : t('rides.sheet.footer.invalid')
        tone = 'red'
        break
      case 'error':
        message = t('rides.sheet.footer.error', {
          reason: state.code
            ? t(`errors.api.${state.code}`)
            : state.network
              ? t('rides.sheet.footer.errorNetwork')
              : t('rides.sheet.footer.errorUnknown'),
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
    <StickyActions in="page" data-testid="sheet-footer">
      <Stack gap="sm">
        {conflict && (
          <Alert color="orange" data-testid="sheet-footer-conflict">
            <Group justify="space-between" wrap="nowrap" gap="sm">
              <Text size="sm">{t('rides.sheet.footer.conflict')}</Text>
              <Button
                size="xs"
                variant="default"
                data-testid="sheet-footer-reload"
                onClick={() => (dirty ? setConfirmingReload(true) : props.onReload())}
              >
                {t('rides.sheet.footer.reload')}
              </Button>
            </Group>
          </Alert>
        )}
        <Group justify="space-between" align="center" wrap="wrap" gap="sm">
          <Stack gap={2}>
            <Group gap="xs" align="center">
              <Text
                size="sm"
                c={tone}
                role="status"
                aria-live="polite"
                data-testid="sheet-footer-state"
              >
                {message}
              </Text>
              {state.kind === 'error' && props.onRetry && (
                <Button
                  size="compact-xs"
                  variant="default"
                  data-testid="sheet-footer-retry"
                  onClick={props.onRetry}
                >
                  {t('rides.sheet.footer.retry')}
                </Button>
              )}
            </Group>
            {groupsWithoutRoute > 0 && (
              <Text size="xs" c="dimmed" data-testid="sheet-footer-upcoming">
                {t('rides.sheet.footer.upcoming', { count: groupsWithoutRoute })}
              </Text>
            )}
          </Stack>
          <Group gap="xs">
            {mode === 'draft' &&
              exists &&
              (isMobile ? (
                // An icon on a phone: with its label the stuck bar took a row more
                <ActionIcon
                  variant="subtle"
                  color="danger"
                  size="input-sm"
                  aria-label={t('rides.sheet.footer.deleteDraft')}
                  data-testid="sheet-delete-draft"
                  disabled={props.disabled || busy}
                  onClick={props.onDeleteDraft}
                >
                  <IconTrash size={18} />
                </ActionIcon>
              ) : (
                <Button
                  variant="subtle"
                  color="danger"
                  data-testid="sheet-delete-draft"
                  disabled={props.disabled || busy}
                  onClick={props.onDeleteDraft}
                >
                  {t('rides.sheet.footer.deleteDraft')}
                </Button>
              ))}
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
        <ConfirmDialog
          testId="sheet-reload-dialog"
          isOpen={confirmingReload}
          onClose={() => setConfirmingReload(false)}
          onConfirm={() => {
            setConfirmingReload(false)
            props.onReload()
          }}
          title={t('rides.sheet.footer.reload')}
          message={t('rides.sheet.footer.reloadConfirm')}
          confirmText={t('rides.sheet.footer.reload')}
          variant="warning"
        />
      </Stack>
    </StickyActions>
  )
}
