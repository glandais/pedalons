import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { TransactionalCard } from '@/components/common/TransactionalCard'
import { useTranslation } from 'react-i18next'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { IconMail } from '@tabler/icons-react'
import { Stack, Button, TextInput } from '@mantine/core'
import { paths } from '@/config/paths'
import { forgotPassword } from '@/api/endpoints/authentication/authentication'
import { centralQuery, centralReturnOf, readCentralContext, withoutMode } from '@/lib/centralSignIn'

export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [isLoading, setIsLoading] = useState(false)
  const [sent, setSent] = useState(false)
  // Opened from the main site's sign-in screen of a team site: the mailed link leads back there
  // (docs/LEDGER_*.md API-269, WEB-317).
  const location = useLocation()
  const ctx = useMemo(() => readCentralContext(location.search), [location.search])

  const form = useForm({
    initialValues: { email: '' },
    validate: {
      email: (v) =>
        !v || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? t('auth.validation.email') : null,
    },
  })

  const handleSubmit = async (values: { email: string }) => {
    setIsLoading(true)
    try {
      await forgotPassword({ ...values, ...(ctx && { returnTo: centralReturnOf(ctx) }) })
      setSent(true)
    } catch (error: unknown) {
      console.error('Forgot password request failed', error)
      notifications.show({ message: t('auth.errors.resetPasswordFailed'), color: 'red' })
    } finally {
      setIsLoading(false)
    }
  }

  const back = {
    label: t('auth.forgotPassword.backToLogin'),
    // Without its mode: `mode=forgot` would send « Retour » straight back here (API-291).
    to: ctx ? `${paths.centralLogin()}?${centralQuery(withoutMode(ctx))}` : paths.login(),
  }

  if (sent) {
    return (
      <TransactionalCard
        icon={<IconMail size={48} color="var(--mantine-color-green-6)" />}
        title={t('auth.forgotPassword.sent.title')}
        description={t('auth.forgotPassword.sent.checkEmail')}
        back={back}
      />
    )
  }

  return (
    <TransactionalCard
      title={t('auth.forgotPassword.title')}
      description={t('auth.forgotPassword.subtitle')}
      back={back}
    >
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <TextInput
            label={t('auth.form.email')}
            placeholder="email@example.com"
            autoComplete="email"
            {...form.getInputProps('email')}
          />
          <Button type="submit" fullWidth loading={isLoading}>
            {t('auth.forgotPassword.submit')}
          </Button>
        </Stack>
      </form>
    </TransactionalCard>
  )
}
