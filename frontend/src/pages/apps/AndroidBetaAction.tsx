import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { Alert, Button, Stack, Text } from '@mantine/core'
import { IconBrandGooglePlay, IconCheck, IconExternalLink } from '@tabler/icons-react'
import {
  getGetMyAndroidBetaQueryKey,
  useGetMyAndroidBeta,
  useJoinAndroidBeta,
} from '@/api/endpoints/android-beta/android-beta'
import { PLAY_STORE_BETA_URL } from '@/lib/install/storeLinks'

/**
 * « Télécharger sur le Play Store » while the app is in closed test there (docs/LEDGER_*.md
 * API-299): the button asks for access, and the link comes by e-mail once the member was added by
 * hand to the testers' Google group. From then on, the button is that link. Signed-in visitors only.
 */
export function AndroidBetaAction() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data } = useGetMyAndroidBeta()
  const join = useJoinAndroidBeta({
    mutation: {
      onSuccess: (result) => queryClient.setQueryData(getGetMyAndroidBetaQueryKey(), result),
      onError: () => {
        notifications.show({ message: t('apps.androidBeta.failed'), color: 'red' })
      },
    },
  })

  if (!data) return null

  return (
    <div role="status">
      {data.linkSent ? (
        <Stack gap="xs">
          <Button
            component="a"
            href={PLAY_STORE_BETA_URL}
            target="_blank"
            rel="noopener noreferrer"
            variant="light"
            rightSection={<IconExternalLink size={16} />}
          >
            {t('apps.mobile.downloadPlayStore')}
          </Button>
          <Text size="xs" c="dimmed">
            {t('apps.androidBeta.linkSent')}
          </Text>
        </Stack>
      ) : data.signedUp ? (
        <Alert
          color="green"
          icon={<IconCheck size={16} />}
          title={t('apps.androidBeta.signedUp.title')}
        >
          {t('apps.androidBeta.signedUp.message')}
        </Alert>
      ) : (
        <Stack gap="xs">
          <Button
            variant="light"
            leftSection={<IconBrandGooglePlay size={16} />}
            loading={join.isPending}
            onClick={() => join.mutate()}
          >
            {t('apps.mobile.downloadPlayStore')}
          </Button>
          <Text size="xs" c="dimmed">
            {t('apps.androidBeta.hint')}
          </Text>
        </Stack>
      )}
    </div>
  )
}
