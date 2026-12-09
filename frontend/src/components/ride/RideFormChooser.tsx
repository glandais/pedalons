import { lazy, Suspense, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Center, Group, Loader, Text } from '@mantine/core'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { RideEditor } from './RideEditor'
import type { RideFormProps } from './form/rideFormTypes'

// Loaded on demand: the server never renders the sheet, and whoever keeps the previous form does not
// download it.
const RideSheet = lazy(() => import('./sheet/RideSheet').then((m) => ({ default: m.RideSheet })))

const noSubscription = () => () => {}

/** False on the server and while hydrating, true after: the sheet is mounted in the browser only. */
function useHydrated() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  )
}

/**
 * The ride form, previous or sheet, by the browser's choice (`useRideSheetFlag`, held by the page so
 * it can also size its container). Switching remounts the form: nothing typed is carried over, so
 * a switch with something not saved asks first (docs/LEDGER_*.md WEB-266). Temporary, until the sheet replaces the previous form (docs/LEDGER_*.md WEB-256).
 */
export function RideFormChooser({
  sheet,
  onSwitch,
  isDirty,
  ...props
}: RideFormProps & {
  sheet: boolean
  onSwitch: (on: boolean) => void
  /** The sheet holds something not saved (read when the button is pressed). */
  isDirty?: () => boolean
}) {
  const { t } = useTranslation()
  const hydrated = useHydrated()
  const [asking, setAsking] = useState(false)
  const oldFormDirty = useRef(false)
  const reportDirty = (dirty: boolean) => {
    oldFormDirty.current = dirty
    props.reportDirty?.(dirty)
  }
  const requestSwitch = () => {
    const unsaved = sheet ? !!isDirty?.() : oldFormDirty.current
    if (unsaved) setAsking(true)
    else onSwitch(!sheet)
  }
  const loading = (
    <Center py="xl">
      <Loader />
    </Center>
  )
  return (
    <>
      <Group justify="flex-end" gap="xs" my="md" wrap="wrap">
        <Text size="xs" c="dimmed">
          {t('rides.sheet.switchHint')}
        </Text>
        <Button
          variant="subtle"
          size="xs"
          data-testid={sheet ? 'ride-sheet-leave' : 'ride-sheet-try'}
          onClick={requestSwitch}
        >
          {sheet ? t('rides.sheet.leave') : t('rides.sheet.try')}
        </Button>
      </Group>
      {sheet ? (
        <Suspense fallback={loading}>{hydrated ? <RideSheet {...props} /> : loading}</Suspense>
      ) : (
        <RideEditor {...props} reportDirty={reportDirty} />
      )}
      <ConfirmDialog
        isOpen={asking}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false)
          onSwitch(!sheet)
        }}
        title={t('rides.sheet.switchConfirm.title')}
        message={t('rides.sheet.switchConfirm.message')}
        confirmText={t('rides.sheet.switchConfirm.confirm')}
        variant="warning"
      />
    </>
  )
}
