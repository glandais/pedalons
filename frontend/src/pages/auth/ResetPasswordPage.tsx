import { useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { TransactionalCard } from '@/components/common/TransactionalCard'
import { useTranslation } from 'react-i18next'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { IconLock, IconX } from '@tabler/icons-react'
import { Stack, Button, PasswordInput } from '@mantine/core'
import { useAuthStore } from '../../store/authStore'
import { paths } from '@/config/paths'
import { resetPassword as resetPasswordApi } from '@/api/endpoints/authentication/authentication'
import { apiErrorCode } from '@/lib/apiError'
import { readSiteHint } from '@/lib/centralSignIn'
import { useTeamSiteRestart } from '@/components/auth/useTeamSiteRestart'

export function ResetPasswordPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  // Asked from a team site: a dead link still offers to start again there (docs/LEDGER_*.md API-291).
  const site = readSiteHint(searchParams.toString())
  const { setAccessToken, setUser } = useAuthStore()

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<'invalid' | null>(null)

  const form = useForm({
    initialValues: { newPassword: '', confirmPassword: '' },
    validate: {
      newPassword: (v) => (!v || v.length < 8 ? t('auth.validation.passwordMin') : null),
      confirmPassword: (v, values) =>
        v !== values.newPassword ? t('auth.validation.passwordMismatch') : null,
    },
  })

  const back = { label: t('auth.forgotPassword.backToLogin'), to: paths.login() }
  const dead = !token || error === 'invalid'
  const restart = useTeamSiteRestart(site, 'forgot', dead)

  if (dead) {
    return (
      <TransactionalCard
        icon={<IconX size={48} color="var(--mantine-color-red-6)" />}
        title={t('auth.resetPassword.error.title')}
        description={t('auth.resetPassword.error.message')}
        actions={
          <>
            {restart && (
              <Button component="a" href={restart.url} fullWidth data-testid="restart-on-team-site">
                {t('auth.resetPassword.error.requestNewOnSite', { site: restart.siteName })}
              </Button>
            )}
            <Button
              component={PrefetchLink}
              to={paths.forgotPassword()}
              fullWidth
              variant={restart ? 'subtle' : 'filled'}
            >
              {t('auth.resetPassword.error.requestNew')}
            </Button>
          </>
        }
        back={back}
      />
    )
  }

  const handleResetPassword = async (values: { newPassword: string }) => {
    setIsLoading(true)
    try {
      // The page says what went wrong itself: the mutator's toast would only repeat it.
      const data = await resetPasswordApi(
        { token, newPassword: values.newPassword },
        { skipErrorToast: true }
      )
      if (data.accessToken) setAccessToken(data.accessToken)
      if (data.user) setUser(data.user)
      // Started from a team site: carry on there (the main site signs it in, one click).
      if (data.continueTo) {
        window.location.assign(data.continueTo.url)
      } else {
        navigate(paths.home())
      }
    } catch (err: unknown) {
      console.error('Reset password failed', err)
      const code = apiErrorCode(err)
      if (code === 'TOKEN_INVALID') {
        setError('invalid')
      } else {
        notifications.show({ message: t('auth.errors.resetPasswordFailed'), color: 'red' })
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <TransactionalCard
      title={t('auth.resetPassword.title')}
      description={t('auth.resetPassword.subtitle')}
      back={back}
    >
      <form onSubmit={form.onSubmit(handleResetPassword)}>
        <Stack>
          <PasswordInput
            label={t('auth.form.newPassword')}
            placeholder={t('auth.form.passwordPlaceholder')}
            autoComplete="new-password"
            leftSection={<IconLock size={16} />}
            {...form.getInputProps('newPassword')}
          />
          <PasswordInput
            label={t('auth.form.confirmPassword')}
            placeholder={t('auth.form.confirmPasswordPlaceholder')}
            autoComplete="new-password"
            leftSection={<IconLock size={16} />}
            {...form.getInputProps('confirmPassword')}
          />
          <Button type="submit" fullWidth loading={isLoading}>
            {t('auth.resetPassword.submit')}
          </Button>
        </Stack>
      </form>
    </TransactionalCard>
  )
}
