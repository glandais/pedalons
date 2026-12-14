import { useTranslation } from 'react-i18next'
import { Button } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import { TransactionalCard } from '@/components/common/TransactionalCard'
import { centralStartUrl, type CentralSignInErrorKey } from '@/lib/centralSignIn'

interface CentralSignInErrorProps {
  error: CentralSignInErrorKey
  /** The path signing in started from, to come back to after another try. */
  next: string
  mainName: string
}

/**
 * What a team site's sign-in shows when the hand-over from the main site did not complete
 * (docs/LEDGER_*.md API-269, WEB-317).
 */
export function CentralSignInError({ error, next, mainName }: CentralSignInErrorProps) {
  const { t } = useTranslation()
  return (
    <TransactionalCard
      data-testid="central-sign-in-error"
      icon={<IconX size={48} color="var(--mantine-color-red-6)" />}
      title={t('auth.central.error.title')}
      description={t(`auth.central.error.${error}`, { mainName })}
      actions={
        // `unavailable` means the site cannot start a sign-in: retrying would loop.
        error === 'unavailable' ? null : (
          <Button component="a" href={centralStartUrl(next)} fullWidth>
            {t('auth.central.error.restart')}
          </Button>
        )
      }
    />
  )
}
