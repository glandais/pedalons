import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useTranslation, Trans } from 'react-i18next'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { IconFingerprint, IconUserPlus, IconLock, IconMail } from '@tabler/icons-react'
import {
  Stack,
  Text,
  Button,
  Anchor,
  TextInput,
  PasswordInput,
  Divider,
  Checkbox,
  type TitleOrder,
} from '@mantine/core'
import { startAuthentication, browserSupportsWebAuthn } from '@simplewebauthn/browser'
import { useAuth } from '@/hooks/useAuth'
import { useAuthStore } from '@/store/authStore'
import { paths } from '@/config/paths'
import { apiErrorCode } from '@/lib/apiError'
import {
  loginWithPassword,
  register as registerUser,
} from '@/api/endpoints/authentication/authentication'
import { ErrorCode } from '@/api/dto'
import type { AuthResponse, CentralReturnRequest } from '@/api/dto'
import type { TranslationKey } from '@/lib/i18nUtils'
import { TransactionalCardContent } from '@/components/common/TransactionalCard'
import { OtpLogin } from './OtpLogin'
import { safeNextPath } from '@/lib/safeNextPath'
import { getMainSite } from '@/config/appConfig'
import { centralStartUrl, aliasNextPath } from '@/lib/centralSignIn'

/** The codes the sign-in and sign-up forms word their own way; any other gets its `errors.api.*` message. */
const AUTH_ERROR_KEYS: Partial<Record<ErrorCode, TranslationKey>> = {
  CONTENT_REJECTED: 'auth.errors.CONTENT_REJECTED',
  EMAIL_NOT_VERIFIED: 'auth.errors.EMAIL_NOT_VERIFIED',
  INVALID_CREDENTIALS: 'auth.errors.INVALID_CREDENTIALS',
  LOGIN_RATE_LIMITED: 'auth.errors.LOGIN_RATE_LIMITED',
}

export type LoginFormMode = 'login' | 'register' | 'otp'

export interface LoginFormProps {
  /** Heading of the sign-in step. The register and code steps keep their own text, at the same level. */
  title: ReactNode
  subtitle: ReactNode
  /** Heading level of every step (sign-in, register, code): `1` on the login page, where the form is the page; `2` inside the home hero. */
  titleOrder?: TitleOrder
  /**
   * `redirect` (the login page): once signed in — or when already signed in on arrival — go to
   * `?next=`, the page the visitor came from, or the home.
   * `stay` (the home hero): stay put — the page itself re-renders for the signed-in member.
   */
  afterSignIn?: 'redirect' | 'stay'
  /** Step shown first when the form is uncontrolled — `register` for a « Créer un compte » link. */
  initialMode?: LoginFormMode
  /** Controlled step, for a page that opens the register step from elsewhere (a CTA). */
  mode?: LoginFormMode
  onModeChange?: (mode: LoginFormMode) => void
  /**
   * Called by the three ways of signing in (password, code, passkey) once they succeeded, in place
   * of the redirect — and by them alone. Never from the effect below that notices a session
   * appearing on its own: the main site's central sign-in must not hand a code to a team site
   * without the member having done something on this very page (docs/LEDGER_*.md API-269, WEB-317).
   */
  onSignedIn?: () => void
  /** A team site to go back to once the e-mailed link of an account creation is followed. */
  centralReturn?: CentralReturnRequest
  /**
   * Target of « Mot de passe oublié ? », when it must carry the central sign-in context; `null`
   * hides the link: that page is closed to a signed-in member (docs/LEDGER_*.md API-275).
   */
  forgotPasswordTo?: string | null
  /** `false` where only an existing member signs in: no way to the account creation step. */
  allowRegister?: boolean
}

/**
 * The sign-in form — password, passkey, e-mailed code, and the account creation step — shared by
 * `LoginPage` and the visitor home hero. All of the auth logic lives here, once: the two places
 * differ only by their heading and by what happens after a successful sign-in (`afterSignIn`).
 */
export function LoginForm({
  title,
  subtitle,
  titleOrder = 1,
  afterSignIn = 'redirect',
  initialMode = 'login',
  mode: controlledMode,
  onModeChange,
  onSignedIn,
  centralReturn,
  forgotPasswordTo,
  allowRegister = true,
}: LoginFormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated } = useAuth()
  const { setAccessToken, setUser } = useAuthStore()
  const redirects = afterSignIn === 'redirect'

  const fromLocation = location.state?.from
  // `?next=` comes from outside the router: the backend sends a visitor without a session there
  // from a download link (a data export), the API client after a session ended mid-page. A browser
  // path — loaded as such, which also keeps it right on a pinned host. Same-origin paths only.
  const next = redirects ? safeNextPath(new URLSearchParams(location.search).get('next')) : null
  const redirectTo =
    next ?? (fromLocation ? `${fromLocation.pathname}${fromLocation.search || ''}` : paths.home())
  const leaving = useRef(false)
  const goToRedirect = useCallback(() => {
    if (!redirects) return
    if (next) {
      if (!leaving.current) window.location.assign(next)
      leaving.current = true
    } else {
      navigate(redirectTo)
    }
  }, [navigate, next, redirectTo, redirects])

  // After a sign-in typed on this form: the caller's own next step, else the usual redirect.
  const signedIn = () => (onSignedIn ? onSignedIn() : goToRedirect())

  const [ownMode, setOwnMode] = useState<LoginFormMode>(initialMode)
  const mode = controlledMode ?? ownMode
  const setMode = (value: LoginFormMode) => {
    setOwnMode(value)
    onModeChange?.(value)
  }
  const [isLoading, setIsLoading] = useState(false)
  const [passkeySupported, setPasskeySupported] = useState(false)

  useEffect(() => {
    setPasskeySupported(browserSupportsWebAuthn())
  }, [])

  const loginForm = useForm({
    initialValues: { email: '', password: '' },
    validate: {
      email: (v) =>
        !v || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? t('auth.validation.email') : null,
      password: (v) => (!v ? t('auth.validation.required') : null),
    },
  })

  const registerForm = useForm({
    initialValues: {
      email: '',
      displayName: '',
      acceptTerms: false,
    },
    validate: {
      email: (v) =>
        !v || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? t('auth.validation.email') : null,
      displayName: (v) =>
        !v || v.length < 2
          ? t('auth.validation.displayNameMin')
          : v.length > 100
            ? t('auth.validation.displayNameMax')
            : null,
      acceptTerms: (v) => (v ? null : t('auth.validation.acceptTerms')),
    },
  })

  useEffect(() => {
    if (isAuthenticated) {
      goToRedirect()
    }
  }, [isAuthenticated, goToRedirect])

  const handlePasskeyLogin = async () => {
    setIsLoading(true)
    try {
      const optionsResponse = await fetch('/api/auth/passkeys/authentication-options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })

      if (!optionsResponse.ok) {
        notifications.show({ message: t('auth.errors.passkeyFailed'), color: 'red' })
        return
      }

      const options = await optionsResponse.json()
      const assertion = await startAuthentication({ optionsJSON: options })

      const authResponse = await fetch('/api/auth/passkeys/authenticate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(assertion),
      })

      if (authResponse.ok) {
        const data = await authResponse.json()
        setAccessToken(data.accessToken)
        setUser(data.user)
        signedIn()
      } else {
        // 403 PASSKEY_USER_VERIFICATION_REQUIRED: the device did not verify the person (SEC-60).
        const body = await authResponse.json().catch(() => null)
        notifications.show({
          message:
            body?.code === ErrorCode.PASSKEY_USER_VERIFICATION_REQUIRED
              ? t('errors.api.PASSKEY_USER_VERIFICATION_REQUIRED')
              : t('auth.errors.passkeyFailed'),
          color: 'red',
        })
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'NotAllowedError') {
        return
      }
      notifications.show({ message: t('auth.errors.passkeyFailed'), color: 'red' })
    } finally {
      setIsLoading(false)
    }
  }

  const completeLogin = (data: AuthResponse) => {
    if (data.accessToken) setAccessToken(data.accessToken)
    if (data.user) setUser(data.user)
    signedIn()
  }

  const handleLogin = async (values: { email: string; password: string }) => {
    setIsLoading(true)
    try {
      // One message, the form's own: the mutator's toast would come on top of it.
      completeLogin(
        await loginWithPassword(
          { email: values.email, password: values.password },
          { skipErrorToast: true }
        )
      )
    } catch (error: unknown) {
      console.error('Login failed', error)
      const code = apiErrorCode(error)
      notifications.show({
        message:
          code && AUTH_ERROR_KEYS[code]
            ? t(AUTH_ERROR_KEYS[code])
            : t(`errors.api.${code}`, { defaultValue: t('auth.errors.loginFailed') }),
        color: 'red',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleRegister = async (values: {
    email: string
    displayName: string
    acceptTerms: boolean
  }) => {
    setIsLoading(true)
    try {
      await registerUser(
        {
          email: values.email,
          displayName: values.displayName,
          acceptTerms: values.acceptTerms,
          ...(centralReturn && { returnTo: centralReturn }),
        },
        { skipErrorToast: true }
      )
      notifications.show({
        message: t('auth.register.success.checkEmail', { email: values.email }),
        color: 'green',
      })
      setMode('login')
      loginForm.setFieldValue('email', values.email)
    } catch (error: unknown) {
      console.error('Registration failed', error)
      const code = apiErrorCode(error)
      notifications.show({
        message:
          code && AUTH_ERROR_KEYS[code]
            ? t(AUTH_ERROR_KEYS[code])
            : t(`errors.api.${code}`, { defaultValue: t('auth.errors.registrationFailed') }),
        color: 'red',
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Defensive: a team's own domain never signs anyone in itself (docs/LEDGER_*.md API-269, WEB-317).
  // The login page hands over before this renders; no future place may reopen a local form.
  const mainSite = getMainSite()
  if (mainSite) {
    return (
      <TransactionalCardContent title={title} titleOrder={titleOrder} description={subtitle}>
        <Button component="a" href={centralStartUrl(aliasNextPath(location))} fullWidth>
          {t('auth.login.button')}
        </Button>
      </TransactionalCardContent>
    )
  }

  if (mode === 'otp') {
    return (
      <OtpLogin
        initialEmail={loginForm.values.email}
        onSuccess={completeLogin}
        onBack={() => setMode('login')}
        titleOrder={titleOrder}
      />
    )
  }

  if (mode === 'register' && allowRegister) {
    return (
      <TransactionalCardContent
        title={t('auth.register.title')}
        titleOrder={titleOrder}
        description={t('auth.register.subtitle')}
      >
        <form onSubmit={registerForm.onSubmit(handleRegister)}>
          <Stack>
            <TextInput
              label={t('auth.form.email')}
              placeholder="email@example.com"
              name="email"
              autoComplete="email"
              {...registerForm.getInputProps('email')}
            />
            <TextInput
              label={t('auth.form.displayName')}
              placeholder={t('auth.form.displayNamePlaceholder')}
              name="name"
              autoComplete="name"
              {...registerForm.getInputProps('displayName')}
            />
            {/* No password here: it is chosen on the page the mailed link opens, by whoever
                holds the mailbox (docs/LEDGER_*.md SEC-24, audit L4). */}
            {/* Mandatory: the terms carry the zero-tolerance clause on abusive content. The links
                open in a new tab so the half-filled form survives reading them. */}
            <Checkbox
              name="accept-terms"
              label={
                <Trans
                  i18nKey="auth.register.acceptTerms"
                  components={{
                    termsLink: <Anchor href={paths.terms()} target="_blank" inherit />,
                    privacyLink: <Anchor href={paths.privacy()} target="_blank" inherit />,
                  }}
                />
              }
              {...registerForm.getInputProps('acceptTerms', { type: 'checkbox' })}
            />
            <Button
              type="submit"
              fullWidth
              loading={isLoading}
              leftSection={<IconUserPlus size={20} />}
            >
              {t('auth.register.button')}
            </Button>
          </Stack>
        </form>

        <Text size="sm" ta="center">
          {t('auth.register.haveAccount')}{' '}
          <Anchor component="button" onClick={() => setMode('login')}>
            {t('auth.login.title')}
          </Anchor>
        </Text>
      </TransactionalCardContent>
    )
  }

  return (
    <TransactionalCardContent title={title} titleOrder={titleOrder} description={subtitle}>
      <form onSubmit={loginForm.onSubmit(handleLogin)}>
        <Stack>
          <TextInput
            label={t('auth.form.email')}
            placeholder="email@example.com"
            name="email"
            autoComplete="email"
            {...loginForm.getInputProps('email')}
          />
          <PasswordInput
            label={t('auth.form.password')}
            placeholder={t('auth.form.passwordPlaceholder')}
            name="password"
            autoComplete="current-password"
            leftSection={<IconLock size={16} />}
            {...loginForm.getInputProps('password')}
          />
          {forgotPasswordTo !== null && (
            <Anchor
              component={PrefetchLink}
              to={forgotPasswordTo ?? paths.forgotPassword()}
              size="sm"
              ta="right"
            >
              {t('auth.login.forgotPassword')}
            </Anchor>
          )}
          <Button type="submit" fullWidth loading={isLoading}>
            {t('auth.login.button')}
          </Button>
        </Stack>
      </form>

      <Divider label={t('common.or')} labelPosition="center" />

      {passkeySupported && (
        <Button
          variant="default"
          fullWidth
          leftSection={<IconFingerprint size={20} />}
          onClick={handlePasskeyLogin}
          loading={isLoading}
        >
          {t('auth.login.methods.passkey')}
        </Button>
      )}

      <Button
        variant="default"
        fullWidth
        leftSection={<IconMail size={20} />}
        onClick={() => setMode('otp')}
        disabled={isLoading}
      >
        {t('auth.login.methods.otp')}
      </Button>

      {allowRegister && (
        <Text size="sm" ta="center">
          {t('auth.login.noAccount')}{' '}
          <Anchor component="button" onClick={() => setMode('register')}>
            {t('auth.login.methods.register')}
          </Anchor>
        </Text>
      )}

      <Text size="xs" c="dimmed" ta="center">
        <Trans
          i18nKey="auth.login.termsText"
          components={{
            termsLink: <Anchor href={paths.terms()} />,
            privacyLink: <Anchor href={paths.privacy()} />,
          }}
        />
      </Text>
    </TransactionalCardContent>
  )
}
