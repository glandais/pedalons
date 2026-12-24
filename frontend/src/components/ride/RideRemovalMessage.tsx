import { useTranslation } from 'react-i18next'
import { Stack, Text } from '@mantine/core'

interface RideRemovalMessageProps {
  /** The plain confirmation of the deletion or unpublishing. */
  message: string
  /** `peopleToWarn`: zero leaves the message alone. */
  count: number
  /** The dialog also offers to cancel the ride instead. */
  canCancel: boolean
}

/** What the confirmation says when people are registered (docs/LEDGER_*.md NOTIF-32). */
export function RideRemovalMessage({ message, count, canCancel }: RideRemovalMessageProps) {
  const { t } = useTranslation()
  if (count === 0) return message
  return (
    <Stack gap="xs">
      <span>{message}</span>
      <Text c="var(--mantine-color-text)" fw={500}>
        {t('rides.detail.confirmations.registered', { count })}
      </Text>
      {canCancel && <span>{t('rides.detail.confirmations.cancelInstead')}</span>}
    </Stack>
  )
}
