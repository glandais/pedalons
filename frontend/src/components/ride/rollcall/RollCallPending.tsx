import { useTranslation } from 'react-i18next'
import { Alert, Button, Group, Stack, Text } from '@mantine/core'

/** The ticks of this ride that have not reached the server, said on its page. */
export function RollCallPending({
  pending,
  inMemory,
  onSend,
}: {
  pending: number
  inMemory: boolean
  onSend: () => void
}) {
  const { t } = useTranslation()
  if (pending === 0) return null
  return (
    <Alert color="orange" variant="light" mb="md" data-testid="roll-call-pending">
      <Group justify="space-between" gap="sm">
        <Stack gap={2}>
          <Text size="sm">{t('rides.rollCall.pending', { count: pending })}</Text>
          {inMemory && <Text size="sm">{t('rides.rollCall.memoryOnly')}</Text>}
        </Stack>
        <Button size="xs" variant="default" onClick={onSend}>
          {t('rides.rollCall.sendNow')}
        </Button>
      </Group>
    </Alert>
  )
}
