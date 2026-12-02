import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Center, Group, Loader, Text } from '@mantine/core'
import { RideEditor } from './RideEditor'
import type { RideFormProps } from './form/rideFormTypes'

// Loaded on demand: the server never renders the sheet, and whoever keeps the previous form does not
// download it.
const RideSheet = lazy(() => import('./sheet/RideSheet').then((m) => ({ default: m.RideSheet })))

/**
 * The ride form, previous or sheet, by the browser's choice (`useRideSheetFlag`, held by the page so
 * it can also size its container). Switching remounts the form: nothing typed is carried over.
 * Temporary, until the sheet replaces the previous form (docs/LEDGER_*.md WEB-256).
 */
export function RideFormChooser({
  sheet,
  onSwitch,
  ...props
}: RideFormProps & { sheet: boolean; onSwitch: (on: boolean) => void }) {
  const { t } = useTranslation()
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
          onClick={() => onSwitch(!sheet)}
        >
          {sheet ? t('rides.sheet.leave') : t('rides.sheet.try')}
        </Button>
      </Group>
      {sheet ? (
        <Suspense
          fallback={
            <Center py="xl">
              <Loader />
            </Center>
          }
        >
          <RideSheet {...props} />
        </Suspense>
      ) : (
        <RideEditor {...props} />
      )}
    </>
  )
}
