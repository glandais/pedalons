import { useTranslation } from 'react-i18next'
import { Button, Group, Stack, Text } from '@mantine/core'
import { Status } from '@/api/dto'
import { StickyActions } from '@/components/common/StickyActions'

interface TripSheetFooterProps {
  /** The status the trip has now; a trip being created is a draft. */
  status: Status
  /** The trip exists on the server. */
  exists: boolean
  /** The form differs from the saved trip. */
  dirty: boolean
  /** The form accepts what it holds. */
  valid: boolean
  nameMissing: boolean
  /** Stages that leave before the previous one: said, never blocking. */
  outOfOrder: number
  stagesWithoutRoute: number
  busy: boolean
  disabled?: boolean
  onSave: (status: Status) => void
  onDiscard: () => void
  onClose: () => void
}

/**
 * The foot of the trip sheet (docs/LEDGER_*.md WEB-360): a draft is kept or published, a trip already
 * out publishes its changes or drops them, with its status left as it is.
 */
export function TripSheetFooter({
  status,
  exists,
  dirty,
  valid,
  nameMissing,
  outOfOrder,
  stagesWithoutRoute,
  busy,
  disabled = false,
  onSave,
  onDiscard,
  onClose,
}: TripSheetFooterProps) {
  const { t } = useTranslation()
  const draft = status === Status.DRAFT

  let message: string
  // A new trip has no title yet: that is where it starts, not an error
  let refused = false
  if (!valid) {
    message = nameMissing ? t('trips.sheet.footer.nameMissing') : t('rides.sheet.footer.invalid')
    refused = dirty
  } else if (!dirty) {
    message = exists ? t('rides.sheet.footer.noChange') : t('trips.sheet.footer.unsaved')
  } else {
    message =
      status === Status.PUBLISHED
        ? t('rides.sheet.footer.unpublished')
        : t('trips.sheet.footer.unsaved')
  }
  const notes = [
    outOfOrder > 0 && t('trips.dates.outOfOrder', { count: outOfOrder }),
    stagesWithoutRoute > 0 && t('trips.sheet.footer.withoutRoute', { count: stagesWithoutRoute }),
  ].filter((note): note is string => !!note)

  return (
    <StickyActions in="page" data-testid="trip-footer">
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <Stack gap={2} style={{ flex: '1 1 260px' }}>
          <Text
            size="sm"
            c={refused ? 'red' : 'dimmed'}
            role="status"
            data-testid="trip-footer-state"
          >
            {message}
          </Text>
          {notes.map((note) => (
            <Text key={note} size="xs" c="dimmed" data-testid="trip-footer-note">
              {note}
            </Text>
          ))}
        </Stack>
        <Group gap="xs">
          {/* On a phone the stuck bar took a row more with it: the way back is at the top of the page */}
          <Button variant="default" visibleFrom="sm" onClick={onClose}>
            {t('actions.close')}
          </Button>
          {draft ? (
            <>
              <Button
                variant="default"
                disabled={!valid || busy || disabled || (exists && !dirty)}
                onClick={() => onSave(Status.DRAFT)}
              >
                {t('trips.sheet.footer.saveDraft')}
              </Button>
              <Button
                disabled={!valid || busy || disabled}
                loading={busy}
                onClick={() => onSave(Status.PUBLISHED)}
              >
                {t('rides.sheet.footer.publish')}
              </Button>
            </>
          ) : (
            <>
              <Button variant="default" disabled={!dirty || busy} onClick={onDiscard}>
                {t('rides.sheet.footer.discard')}
              </Button>
              <Button
                disabled={!valid || !dirty || busy || disabled}
                loading={busy}
                onClick={() => onSave(status)}
              >
                {status === Status.PUBLISHED
                  ? t('rides.sheet.footer.publishChanges')
                  : t('rides.sheet.footer.saveChanges')}
              </Button>
            </>
          )}
        </Group>
      </Group>
    </StickyActions>
  )
}
