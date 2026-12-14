import { useTranslation } from 'react-i18next'
import { Alert, Button, Stack, Text } from '@mantine/core'
import { IconFingerprint } from '@tabler/icons-react'
import type { MainSiteDto } from '@/api/dto'
import { paths } from '@/config/paths'

/**
 * On a team's own domain (an alias) passkeys are not created or used: they belong to the main site's
 * address (docs/LEDGER_*.md API-269, WEB-317).
 */
export function MainSitePasskeysNotice({ mainSite }: { mainSite: MainSiteDto }) {
  const { t } = useTranslation()
  return (
    <Alert icon={<IconFingerprint size={18} />} data-testid="main-site-passkeys-notice">
      <Stack gap="sm" align="flex-start">
        <Text size="sm">{t('auth.central.passkeysElsewhere', { mainName: mainSite.name })}</Text>
        <Button
          component="a"
          href={mainSite.url + paths.profileSecurity()}
          variant="default"
          size="xs"
        >
          {t('auth.central.managePasskeys', { mainName: mainSite.name })}
        </Button>
      </Stack>
    </Alert>
  )
}
