import type { BrowserContext, Locator, Page } from '@playwright/test'
import type { RideDto } from '../src/api/dto'
import { loginWithPassword } from './support/api'
import { freshAddress, newUser, roleSession, signIn } from './support/data'
import {
  LOCAL_HOST,
  LOCAL_NAME,
  PINNED_HOST,
  PINNED_NAME,
  centralAuthorize,
  centralCallback,
  centralSessionOn,
  centralStart,
  hostDocument,
  onHost,
  originOf,
  pinnedAlias,
  pinnedTeam,
  refreshOn,
  signInOn,
} from './support/domains'
import { expect, test, unique } from './support/fixtures'
import { headerControls, mailLinkTo, signOutFromHeader } from './support/flow-account'
import { mailbox, otpCodeIn, waitForNewMail } from './support/mailpit'
import { newRide } from './support/rides'
import { OLD_SESSION_COOKIE, SESSION_COOKIE } from './support/stack'
import { hydrated } from './support/ui'

/**
 * Signing in on a team's own domain (docs/LEDGER_*.md API-269, WEB-317): `pin-e2e.localhost` is an
 * alias of `localhost` pinned to a team, and nobody signs in there any more. « Se connecter » sends
 * the browser to the alias's `/api/auth/central/start`, which hands it to the main site's
 * `/connexion/site`; the member signs in (or confirms, if already signed in) and the code goes back
 * to the alias's `/api/auth/central/callback`, which opens a session of the alias and returns to the
 * page the sign-in started from.
 *
 * `localhost` and `pin-e2e.localhost` are two sites for `SameSite` (`localhost` is a public suffix),
 * so the stack reproduces the cross-site case of a real club. The binding cookie is the
 * `__Host-`-prefixed one: Chromium accepts it from `http://*.localhost` (checked, the first test
 * reads it back).
 */

const MAIN_ORIGIN = originOf(LOCAL_HOST)
const ALIAS_ORIGIN = originOf(PINNED_HOST)
const SIGN_IN_TITLE = `Se connecter à ${PINNED_NAME}`
const PASSWORD = 'e2e-password'

let ride: RideDto
let ridePath: string

test.beforeAll(async () => {
  await pinnedAlias()
  const team = await pinnedTeam()
  ride = await newRide(await roleSession('admin'), team.slug, unique('Sortie centrale'), {
    visibility: 'PUBLIC',
  })
  ridePath = `/sorties/${ride.slug}`
})

/** The alias's sign-in, as a link or a typed address does it: the document request is redirected. */
const aliasLogin = (extra = '') =>
  `${ALIAS_ORIGIN}/connexion?next=${encodeURIComponent(ridePath)}${extra}`

const cookieOn = async (context: BrowserContext, host: string, name: string) =>
  (await context.cookies()).find((c) => c.domain === host && c.name === name)

/** The account behind the alias session of the browser, or null when it holds none. */
async function aliasSessionOf(context: BrowserContext) {
  const cookie = await cookieOn(context, PINNED_HOST, SESSION_COOKIE)
  return cookie ? refreshOn(PINNED_HOST, cookie.value) : null
}

/** The central screen, once the alias has handed the browser over. */
async function onCentralScreen(page: Page) {
  await expect(page).toHaveURL(new RegExp(`^${MAIN_ORIGIN}/connexion/site\\?`))
  return page.getByRole('main')
}

/** The e-mailed link whole, its `site` hint kept (`mailLinkTo` stops at the token). */
function fullMailLink(text: string, path: string): string {
  const token = mailLinkTo(text, path)
  const match = text.slice(text.indexOf(token)).match(/^[^\s"<>]+/)
  return (match ? match[0] : token).replaceAll('&amp;', '&')
}

async function typePassword(main: Locator, email: string, password: string) {
  const submit = main.getByRole('button', { name: 'Se connecter', exact: true })
  await hydrated(submit)
  await main.getByRole('textbox', { name: 'Adresse e-mail' }).fill(email)
  await main.getByRole('textbox', { name: 'Mot de passe' }).fill(password)
  await submit.click()
}

test('signing in from the alias goes through the main site and comes back to the same page', async ({
  page,
  context,
  isMobile,
}) => {
  const user = await newUser(unique('Centrale'))
  await page.goto(`${ALIAS_ORIGIN}${ridePath}`)
  await expect(page.getByRole('main').getByRole('heading', { name: ride.name })).toBeVisible()

  const controls = await headerControls(page, isMobile)
  const link = controls.getByRole('link', { name: 'Se connecter' })
  await hydrated(link)
  await link.click()

  const main = await onCentralScreen(page)
  await expect(main.getByRole('heading', { name: SIGN_IN_TITLE })).toBeVisible()
  // The binding cookie was set on the alias and accepted by the browser, whatever its prefix.
  expect(await cookieOn(context, PINNED_HOST, '__Host-central_signin')).toMatchObject({
    httpOnly: true,
    secure: true,
    path: '/',
  })

  await typePassword(main, user.user.email, PASSWORD)
  await expect(page).toHaveURL(`${ALIAS_ORIGIN}${ridePath}`)
  await expect(page.getByRole('main').getByRole('heading', { name: ride.name })).toBeVisible()

  // A session on each site, the binding cookie gone.
  expect((await aliasSessionOf(context))?.user.id).toBe(user.user.id)
  expect(await cookieOn(context, LOCAL_HOST, SESSION_COOKIE)).toBeTruthy()
  expect(await cookieOn(context, PINNED_HOST, '__Host-central_signin')).toBeUndefined()
  if (!isMobile)
    await expect(
      page.getByRole('banner').getByRole('button', { name: user.user.displayName })
    ).toBeVisible()
})

test('already signed in on the main site: « Continuer en tant que », never a silent sign-in', async ({
  page,
  context,
}) => {
  const user = await newUser(unique('Continuer'))
  await signIn(context, user)
  await page.goto(aliasLogin())

  const main = await onCentralScreen(page)
  await expect(main.getByRole('heading', { name: `Continuer sur ${PINNED_NAME}` })).toBeVisible()
  await expect(main.getByText(user.user.email)).toBeVisible()
  // No form, and no session on the alias until the click.
  await expect(main.getByRole('textbox', { name: 'Mot de passe' })).toHaveCount(0)
  expect(await aliasSessionOf(context)).toBeNull()

  await main.getByRole('button', { name: `Continuer en tant que ${user.user.displayName}` }).click()
  await expect(page).toHaveURL(`${ALIAS_ORIGIN}${ridePath}`)
  expect((await aliasSessionOf(context))?.user.id).toBe(user.user.id)
})

test('« Annuler » goes back to the page the sign-in started from, signed out', async ({
  page,
  context,
}) => {
  const user = await newUser(unique('Annuler'))
  await signIn(context, user)
  await page.goto(aliasLogin())
  const main = await onCentralScreen(page)
  await main.getByRole('button', { name: 'Annuler', exact: true }).click()

  await expect(page).toHaveURL(`${ALIAS_ORIGIN}${ridePath}`)
  expect(await aliasSessionOf(context)).toBeNull()
  expect(await cookieOn(context, PINNED_HOST, '__Host-central_signin')).toBeUndefined()
})

test('« Utiliser un autre compte » closes the main-site session and shows the form', async ({
  page,
  context,
}) => {
  const user = await newUser(unique('Autre compte'))
  await signIn(context, user)
  await page.goto(aliasLogin())
  const main = await onCentralScreen(page)
  await main.getByRole('button', { name: /Utiliser un autre compte/ }).click()

  await expect(main.getByRole('heading', { name: SIGN_IN_TITLE })).toBeVisible()
  await expect(main.getByRole('textbox', { name: 'Mot de passe' })).toBeVisible()
  expect(await cookieOn(context, LOCAL_HOST, SESSION_COOKIE)).toBeUndefined()
})

test('a code by e-mail, asked for on the main-site screen, signs the alias in', async ({
  page,
  context,
}) => {
  const user = await newUser(unique('Code central'))
  await page.goto(aliasLogin())
  const main = await onCentralScreen(page)

  const byMail = main.getByRole('button', { name: 'Connexion par e-mail' })
  await hydrated(byMail)
  await byMail.click()
  await main.getByRole('textbox', { name: 'Adresse e-mail' }).fill(user.user.email)
  const seen = await mailbox(user.user.email)
  await main.getByRole('button', { name: 'Envoyer le code' }).click()
  const boxes = main.locator('input[autocomplete="one-time-code"]')
  await expect(boxes).toHaveCount(6)
  const code = otpCodeIn(await waitForNewMail(user.user.email, seen))
  await boxes.first().click()
  await page.keyboard.type(code)

  await expect(page).toHaveURL(`${ALIAS_ORIGIN}${ridePath}`)
  expect((await aliasSessionOf(context))?.user.id).toBe(user.user.id)
})

test('an account created from the alias: the e-mailed link leads back to the alias', async ({
  page,
  context,
}) => {
  const email = freshAddress('central signup')
  const displayName = unique('Inscrite centrale')
  await page.goto(aliasLogin('&mode=register'))
  const main = await onCentralScreen(page)
  await expect(main.getByRole('heading', { name: 'Créer un compte' })).toBeVisible()

  await main.getByRole('textbox', { name: 'Adresse e-mail' }).fill(email)
  await main.getByRole('textbox', { name: 'Nom affiché' }).fill(displayName)
  await main.getByRole('checkbox').check()
  const seen = await mailbox(email)
  await main.getByRole('button', { name: 'Créer un compte' }).click()

  // Any browser would do: the link is the main site's, the way back is in the token.
  await page.goto(mailLinkTo(await waitForNewMail(email, seen), '/verify-email'))
  await main.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(PASSWORD)
  await main.getByRole('textbox', { name: 'Confirmer le mot de passe' }).fill(PASSWORD)
  await main.getByRole('button', { name: 'Activer mon compte' }).click()
  await main.getByRole('button', { name: 'Plus tard' }).click()

  // The session of the main site is open: one click, then the alias, on the page it started from.
  await expect(main.getByRole('heading', { name: `Continuer sur ${PINNED_NAME}` })).toBeVisible()
  await main.getByRole('button', { name: `Continuer en tant que ${displayName}` }).click()
  await expect(page).toHaveURL(`${ALIAS_ORIGIN}${ridePath}`)
  expect((await aliasSessionOf(context))?.user.email).toBe(email)
})

test('a forgotten password, reset from the main-site screen, leads back to the alias', async ({
  page,
  context,
}) => {
  const user = await newUser(unique('Oubli central'))
  const newPassword = 'e2e-new-password'
  await page.goto(aliasLogin())
  const main = await onCentralScreen(page)

  const forgot = main.getByRole('link', { name: 'Mot de passe oublié ?' })
  await hydrated(forgot)
  await forgot.click()
  const send = main.getByRole('button', { name: 'Envoyer le lien' })
  await hydrated(send)
  await main.getByRole('textbox', { name: 'Adresse e-mail' }).fill(user.user.email)
  const seen = await mailbox(user.user.email)
  await send.click()
  await expect(main.getByRole('heading', { name: 'E-mail envoyé' })).toBeVisible()

  await page.goto(mailLinkTo(await waitForNewMail(user.user.email, seen), '/reset-password'))
  const submit = main.getByRole('button', { name: 'Réinitialiser le mot de passe' })
  await hydrated(submit)
  await main.getByRole('textbox', { name: 'Nouveau mot de passe' }).fill(newPassword)
  await main.getByRole('textbox', { name: 'Confirmer le mot de passe' }).fill(newPassword)
  await submit.click()

  await expect(main.getByRole('heading', { name: `Continuer sur ${PINNED_NAME}` })).toBeVisible()
  await main.getByRole('button', { name: `Continuer en tant que ${user.user.displayName}` }).click()
  await expect(page).toHaveURL(`${ALIAS_ORIGIN}${ridePath}`)
  expect((await aliasSessionOf(context))?.user.id).toBe(user.user.id)
})

test('a dead reset link still leads back to the alias, signed in on the main site or not', async ({
  page,
  context,
}) => {
  // docs/LEDGER_*.md API-291: the link names its site (`site=alias:…`), the page asks /restart.
  const user = await newUser(unique('Lien mort central'))
  const newPassword = 'e2e-new-password'
  await page.goto(aliasLogin())
  let main = await onCentralScreen(page)
  const forgot = main.getByRole('link', { name: 'Mot de passe oublié ?' })
  await hydrated(forgot)
  await forgot.click()
  const send = main.getByRole('button', { name: 'Envoyer le lien' })
  await hydrated(send)
  await main.getByRole('textbox', { name: 'Adresse e-mail' }).fill(user.user.email)
  const seen = await mailbox(user.user.email)
  await send.click()
  await expect(main.getByRole('heading', { name: 'E-mail envoyé' })).toBeVisible()
  const link = fullMailLink(await waitForNewMail(user.user.email, seen), '/reset-password')
  expect(link).toContain('site=alias')

  // Served once…
  for (let i = 0; i < 2; i++) {
    await page.goto(link)
    main = page.getByRole('main')
    const submit = main.getByRole('button', { name: 'Réinitialiser le mot de passe' })
    await hydrated(submit)
    await main.getByRole('textbox', { name: 'Nouveau mot de passe' }).fill(newPassword)
    await main.getByRole('textbox', { name: 'Confirmer le mot de passe' }).fill(newPassword)
    await submit.click()
    if (i === 0) {
      await expect(
        main.getByRole('heading', { name: `Continuer sur ${PINNED_NAME}` })
      ).toBeVisible()
    }
  }

  // …then dead: the page offers a new link on the alias, through the alias's own start.
  const again = main.getByRole('link', { name: `Demander un nouveau lien sur ${PINNED_NAME}` })
  await hydrated(again)
  const restartUrl = (await again.getAttribute('href'))!
  await again.click()
  // The reset signed in on the main site: no new link needed, « Continuer » leads to the alias.
  await expect(
    page.getByRole('main').getByRole('heading', { name: `Continuer sur ${PINNED_NAME}` })
  ).toBeVisible()

  // Without a session, the same button leads to the forgotten-password form.
  await context.clearCookies()
  await page.goto(restartUrl)
  // The form first: the sign-in screen it is handed over from has the same context in its URL.
  await expect(
    page.getByRole('main').getByRole('button', { name: 'Envoyer le lien' })
  ).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`^${MAIN_ORIGIN}/[^?]+\\?client_id=alias`))
  expect(page.url()).not.toContain('mode=forgot')
})

test('a dead activation link offers to sign up again on the alias', async ({ page }) => {
  const email = freshAddress('central dead signup')
  await page.goto(aliasLogin('&mode=register'))
  const main = await onCentralScreen(page)
  await main.getByRole('textbox', { name: 'Adresse e-mail' }).fill(email)
  await main.getByRole('textbox', { name: 'Nom affiché' }).fill(unique('Inscrite morte'))
  await main.getByRole('checkbox').check()
  let seen = await mailbox(email)
  await main.getByRole('button', { name: 'Créer un compte' }).click()
  const first = fullMailLink(await waitForNewMail(email, seen), '/verify-email')
  expect(first).toContain('site=alias')

  // A second sign-up invalidates the first link.
  await page.goto(aliasLogin('&mode=register'))
  const again = await onCentralScreen(page)
  await again.getByRole('textbox', { name: 'Adresse e-mail' }).fill(email)
  await again.getByRole('textbox', { name: 'Nom affiché' }).fill(unique('Inscrite morte'))
  await again.getByRole('checkbox').check()
  seen = await mailbox(email)
  await again.getByRole('button', { name: 'Créer un compte' }).click()
  await waitForNewMail(email, seen)

  await page.goto(first)
  const restart = page
    .getByRole('main')
    .getByRole('link', { name: `Recommencer l'inscription sur ${PINNED_NAME}` })
  await hydrated(restart)
  await restart.click()
  const back = await onCentralScreen(page)
  await expect(back.getByRole('heading', { name: 'Créer un compte' })).toBeVisible()
})

test('a callback without its cookie opens nothing and says so', async ({ page, context }) => {
  await page.goto(`${ALIAS_ORIGIN}/api/auth/central/callback?code=x&state=y`)
  await expect(page).toHaveURL(`${ALIAS_ORIGIN}/connexion?signin_error=expired&next=%2F`)
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: "La connexion n'a pas abouti" })).toBeVisible()
  await expect(main.getByRole('link', { name: 'Recommencer' })).toBeVisible()
  expect(await aliasSessionOf(context)).toBeNull()
})

test('a code is good once: the second callback fails', async () => {
  const user = await newUser(unique('Rejeu'))
  const start = await centralStart(PINNED_HOST)
  const redirectUri = await centralAuthorize(PINNED_HOST, start, user)
  const first = await centralCallback(PINNED_HOST, redirectUri, start.cookie)
  expect(first.status).toBe(302)
  expect(first.refreshToken).toBeTruthy()
  const second = await centralCallback(PINNED_HOST, redirectUri, start.cookie)
  expect(second.status).toBe(302)
  expect(second.location).toContain('signin_error=expired')
  expect(second.refreshToken).toBeUndefined()
})

test('on an alias, signing in by password or passkey is refused', async () => {
  const user = await newUser(unique('Refus'))
  const refused = async (path: string, data: unknown) =>
    onHost(PINNED_HOST, undefined, async (api) => {
      const response = await api.post(path, { data })
      return { status: response.status(), body: (await response.json()) as { code?: string } }
    })
  for (const [path, data] of [
    ['/api/auth/login', { email: user.user.email, password: PASSWORD }],
    ['/api/auth/passkeys/authentication-options', {}],
  ] as const) {
    const answer = await refused(path, data)
    expect(answer.status, path).toBe(403)
    expect(answer.body.code, path).toBe('SIGN_IN_ON_MAIN_SITE')
  }
})

test('signing out of the alias leaves the main site signed in; signing out of every device closes both', async ({
  page,
  context,
  isMobile,
}) => {
  const user = await newUser(unique('Deconnexion'))
  await signIn(context, user)
  await signInOn(context, PINNED_HOST, user)
  await page.goto(`${ALIAS_ORIGIN}${ridePath}`)

  await signOutFromHeader(page, isMobile, user.user.displayName)
  await expect(page).toHaveURL(`${ALIAS_ORIGIN}/`)
  await expect(page.getByText("Ce site n'a plus de session ouverte.")).toBeVisible()
  expect(await aliasSessionOf(context)).toBeNull()
  // The main site's session is untouched.
  const main = await cookieOn(context, LOCAL_HOST, SESSION_COOKIE)
  expect(await refreshOn(LOCAL_HOST, main!.value)).not.toBeNull()

  // « Déconnecter tous les appareils », from the alias, closes the main site's session too.
  await signInOn(context, PINNED_HOST, user)
  await page.goto(`${ALIAS_ORIGIN}/profil/securite`)
  const button = page
    .getByRole('main')
    .getByRole('button', { name: 'Déconnecter tous les appareils' })
  await hydrated(button)
  await button.click()
  const dialog = page.getByRole('dialog', { name: 'Déconnecter tous les appareils ?' })
  await dialog.getByRole('button', { name: 'Déconnecter tous les appareils' }).click()
  await expect(page).toHaveURL(`${ALIAS_ORIGIN}/`)
  const again = await cookieOn(context, LOCAL_HOST, SESSION_COOKIE)
  expect(again ? await refreshOn(LOCAL_HOST, again.value) : null).toBeNull()
})

test('on an alias the profile sends passkeys to the main site', async ({ page, context }) => {
  const user = await newUser(unique('Cles'))
  await signInOn(context, PINNED_HOST, user)
  await page.goto(`${ALIAS_ORIGIN}/profil/securite`)
  const main = page.getByRole('main')
  await expect(
    main.getByText(
      `Les clés d'accès se gèrent sur ${LOCAL_NAME}, qui sert aussi à vous connecter ici.`
    )
  ).toBeVisible()
  await expect(
    main.getByRole('link', { name: `Gérer mes clés d'accès sur ${LOCAL_NAME}` })
  ).toHaveAttribute('href', `${MAIN_ORIGIN}/profil/securite`)
  await expect(main.getByRole('button', { name: "Ajouter une clé d'accès" })).toHaveCount(0)
})

test('the pages only the main site serves are handed over, and a token of the alias is worth nothing there', async () => {
  const location = async (path: string) => {
    const document = await hostDocument(PINNED_HOST, path)
    expect(document.status, path).toBe(302)
    return document.headers['location']
  }
  expect(await location('/karoo?code=X')).toBe(`${MAIN_ORIGIN}/karoo?code=X`)
  expect(await location('/plateforme')).toBe(`${MAIN_ORIGIN}/plateforme`)
  expect(await location('/inscription')).toBe('/api/auth/central/start?next=%2F&mode=register')

  // The access token of an alias session names the alias: the main site refuses it.
  const user = await newUser(unique('Jeton alias'))
  const session = await refreshOn(PINNED_HOST, await centralSessionOn(PINNED_HOST, user))
  expect(session).not.toBeNull()
  const status = (host: string) =>
    onHost(host, session!, async (api) => (await api.get('/api/users/me')).status())
  expect(await status(PINNED_HOST)).toBe(200)
  expect(await status(LOCAL_HOST)).toBe(401)
})

/**
 * The session cookie became `__Host-refresh_token` (docs/LEDGER_*.md SEC-61): a neighbouring
 * subdomain can set a plain cookie with `Domain=`, never a `__Host-` one. The plain name is still
 * read on the main host for the 30 days of the transition, never on an alias.
 */
const plainCookie = (host: string, value: string) => ({
  name: OLD_SESSION_COOKIE,
  value,
  domain: host,
  path: '/',
  httpOnly: true,
  secure: true,
  sameSite: 'Lax' as const,
})

test('a browser holding only the old cookie on the main host stays signed in and moves to the new one', async ({
  page,
  context,
  isMobile,
}) => {
  const user = await newUser(unique('Ancien cookie'))
  const { refreshToken } = await loginWithPassword(user.user.email, user.password)
  await context.addCookies([plainCookie(LOCAL_HOST, refreshToken)])

  await page.goto(`${MAIN_ORIGIN}/`)
  await hydrated(page.getByRole('main'))
  if (!isMobile)
    await expect(
      page.getByRole('banner').getByRole('button', { name: user.user.displayName })
    ).toBeVisible()

  const current = await cookieOn(context, LOCAL_HOST, SESSION_COOKIE)
  expect(current).toMatchObject({ httpOnly: true, secure: true, path: '/' })
  expect((await refreshOn(LOCAL_HOST, current!.value))?.user.id).toBe(user.user.id)
  expect(await cookieOn(context, LOCAL_HOST, OLD_SESSION_COOKIE)).toBeUndefined()
})

test('with both cookies, the __Host- session wins over a planted one', async ({
  page,
  context,
  isMobile,
}) => {
  const victim = await newUser(unique('Victime'))
  const attacker = await newUser(unique('Attaquant'))
  await signIn(context, victim)
  const planted = await loginWithPassword(attacker.user.email, attacker.password)
  await context.addCookies([plainCookie(LOCAL_HOST, planted.refreshToken)])

  await page.goto(`${MAIN_ORIGIN}/`)
  await hydrated(page.getByRole('main'))
  if (!isMobile) {
    await expect(
      page.getByRole('banner').getByRole('button', { name: victim.user.displayName })
    ).toBeVisible()
    await expect(
      page.getByRole('banner').getByRole('button', { name: attacker.user.displayName })
    ).toHaveCount(0)
  }
  const current = await cookieOn(context, LOCAL_HOST, SESSION_COOKIE)
  expect((await refreshOn(LOCAL_HOST, current!.value))?.user.id).toBe(victim.user.id)
})

test('on an alias, a planted plain cookie holding a valid session of that alias signs nobody in', async ({
  page,
  context,
  isMobile,
}) => {
  const user = await newUser(unique('Cookie planté'))
  const token = await centralSessionOn(PINNED_HOST, user)
  expect(await refreshOn(PINNED_HOST, token)).not.toBeNull()
  await context.addCookies([plainCookie(PINNED_HOST, token)])

  await page.goto(`${ALIAS_ORIGIN}${ridePath}`)
  await expect(page.getByRole('main').getByRole('heading', { name: ride.name })).toBeVisible()
  const controls = await headerControls(page, isMobile)
  const link = controls.getByRole('link', { name: 'Se connecter' })
  await hydrated(link)
  await expect(link).toBeVisible()
  expect(await cookieOn(context, PINNED_HOST, SESSION_COOKIE)).toBeUndefined()
  expect(await aliasSessionOf(context)).toBeNull()
})

test('on an alias, a __Host- name smuggled in the value of another cookie signs nobody in', async ({
  page,
  context,
  isMobile,
}) => {
  const user = await newUser(unique('Cookie glissé'))
  const token = await centralSessionOn(PINNED_HOST, user)
  expect(await refreshOn(PINNED_HOST, token)).not.toBeNull()
  // The JAX-RS cookie parser also splits on commas: read through it, `x` would yield the session.
  // The plain cookie beside it makes the SSR server relay the Cookie header.
  await context.addCookies([
    { ...plainCookie(PINNED_HOST, `1,${SESSION_COOKIE}=${token}`), name: 'x' },
    plainCookie(PINNED_HOST, 'planted'),
  ])

  await page.goto(`${ALIAS_ORIGIN}${ridePath}`)
  await expect(page.getByRole('main').getByRole('heading', { name: ride.name })).toBeVisible()
  const controls = await headerControls(page, isMobile)
  const link = controls.getByRole('link', { name: 'Se connecter' })
  await hydrated(link)
  await expect(link).toBeVisible()
  expect(await cookieOn(context, PINNED_HOST, SESSION_COOKIE)).toBeUndefined()
})
