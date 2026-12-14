import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { LoginForm, type LoginFormMode } from '@/components/auth/LoginForm'
import { TransactionalCardShell } from '@/components/common/TransactionalCard'
import { useAppName } from '../../hooks/useAppName'
import { useAuth } from '@/hooks/useAuth'
import { Anchor, Loader, Stack, Text } from '@mantine/core'
import type { MainSiteDto } from '@/api/dto'
import { getMainSite } from '@/config/appConfig'
import { isSigningOut } from '@/store/authStore'
import { aliasNextPath, centralSignInErrorKey, centralStartUrl } from '@/lib/centralSignIn'
import { CentralSignInError } from '@/components/auth/CentralSignInError'
import { usePageLabel } from '@/store/pageLabelStore'

/**
 * On a team's own domain (an alias) nobody signs in here: the page hands the browser to the main
 * site, through `/api/auth/central/start`, and shows why the hand-over failed when it comes back with
 * `?signin_error=` (docs/LEDGER_*.md API-269, WEB-317). A document request is redirected by the
 * server render before this renders; this is the navigation of the router.
 */
function AliasLoginPage({ mainSite }: { mainSite: MainSiteDto }) {
  const { t } = useTranslation()
  const location = useLocation()
  const { isAuthenticated } = useAuth()
  const params = new URLSearchParams(location.search)
  const error = centralSignInErrorKey(params.get('signin_error'))
  const next = aliasNextPath(location)
  const register = location.state?.mode === 'register' || params.get('mode') === 'register'
  const start = centralStartUrl(next, register ? 'register' : undefined)
  const target = error ? null : isAuthenticated ? next : start

  useEffect(() => {
    if (target && !isSigningOut()) window.location.replace(target)
  }, [target])

  if (error) {
    return <CentralSignInError error={error} next={next} mainName={mainSite.name} />
  }
  return (
    <TransactionalCardShell>
      <Stack align="center" gap="md">
        <Loader size="lg" />
        <Text>{t('auth.central.redirecting', { mainName: mainSite.name })}</Text>
        <Anchor href={start} size="sm">
          {t('auth.central.redirectButton', { mainName: mainSite.name })}
        </Anchor>
      </Stack>
    </TransactionalCardShell>
  )
}

/**
 * The sign-in page of the main site. The form itself — password, passkey, e-mailed code, account creation and the
 * `?next=` redirect — is `LoginForm`, shared with the visitor home hero.
 */
function MainLoginPage() {
  const { t } = useTranslation()
  const appName = useAppName()
  const location = useLocation()
  // « Créer un compte » links open the register step directly: router state from inside the app
  // (`{ mode: 'register' }`), `?mode=register` from outside it.
  const initialMode: LoginFormMode =
    location.state?.mode === 'register' ||
    new URLSearchParams(location.search).get('mode') === 'register'
      ? 'register'
      : 'login'

  // The tab names the step shown: the route only knows « Connexion »
  const [mode, setMode] = useState<LoginFormMode>(initialMode)
  const [seenInitialMode, setSeenInitialMode] = useState(initialMode)
  if (seenInitialMode !== initialMode) {
    setSeenInitialMode(initialMode)
    setMode(initialMode)
  }
  usePageLabel(
    mode === 'register'
      ? t('auth.register.pageTitle')
      : mode === 'otp'
        ? t('auth.otp.title')
        : undefined
  )

  return (
    <TransactionalCardShell>
      <LoginForm
        key={initialMode}
        initialMode={initialMode}
        onModeChange={setMode}
        title={t('welcome', { appName })}
        subtitle={t('auth.login.subtitle')}
        titleOrder={1}
        afterSignIn="redirect"
      />
    </TransactionalCardShell>
  )
}

export function LoginPage() {
  const mainSite = getMainSite()
  return mainSite ? <AliasLoginPage mainSite={mainSite} /> : <MainLoginPage />
}
