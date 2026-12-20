import { apiPatch } from '../support/api'
import { signIn } from '../support/data'
import { PINNED_HOST, originOf, pinnedAlias } from '../support/domains'
import { expect, test } from './capture'
import { signInCardAccount } from './content'

/**
 * The captures of « Créer un compte et se connecter » (content/sign-in.*.md). Needs no demo club:
 * the account of the last picture is made by `signInCardAccount`, the team site is the stack's
 * pinned alias (made by the e2e suite's own setup), its name and address put right in answers.ts.
 */
test('sign-in', async ({ page, context, language, label, shot }) => {
  await page.goto('/connexion')
  const signUp = page
    .getByRole('main')
    .getByText(label('auth.login.methods.register'), { exact: true })
  const card = page
    .locator('.mantine-Paper-root')
    .filter({ has: page.getByRole('textbox').first() })
  await shot('sign-in-login', {
    region: card,
    padding: 0,
    highlight: [
      signUp,
      page.getByRole('button', { name: label('auth.login.methods.passkey') }),
      page.getByRole('button', { name: label('auth.login.methods.otp') }),
      page.getByRole('button', { name: label('auth.login.button'), exact: true }),
    ],
  })

  await signUp.click()
  // The same person as the « Continuer en tant que » card of the language.
  const [email, displayName] =
    language === 'fr'
      ? ['camille.martin@example.com', 'Camille Martin']
      : ['alex.morgan@example.com', 'Alex Morgan']
  await page.getByRole('textbox', { name: label('auth.form.email') }).fill(email)
  await page.getByRole('textbox', { name: label('auth.form.displayName') }).fill(displayName)
  await page.getByRole('checkbox').first().check()
  await shot('sign-in-register', {
    region: card,
    padding: 0,
    highlight: page.getByRole('button', { name: label('auth.register.button'), exact: true }),
  })

  // « Se connecter » on a team's own site: the alias hands the browser over to the main site.
  await pinnedAlias()
  const fromTeamSite = async () => {
    await page.goto(`${originOf(PINNED_HOST)}/connexion?next=%2F`)
    await expect(page).toHaveURL(/\/connexion\/site\?/)
    // Playwright routes the first request of a redirect chain only: the main site's page came with
    // the stack's own state (« Pédalons E2E »). Loaded again, it is drawn like production.
    await page.reload()
  }
  await fromTeamSite()
  const form = page.getByTestId('central-login-form')
  await expect(form.getByRole('textbox', { name: label('auth.form.email') })).toBeVisible()
  await shot('sign-in-team-site', { region: form, padding: 0 })

  // Already signed in on the main site: a card asks before anything is opened on the team's site.
  // Nothing is clicked, so no session of the alias outlives the run.
  const account = await signInCardAccount(language)
  await apiPatch(account, '/api/users/me/preferences', { language, theme: 'LIGHT' })
  await signIn(context, account)
  await fromTeamSite()
  const confirm = page.getByTestId('central-login-confirm')
  await shot('sign-in-continue-as', {
    region: confirm,
    padding: 0,
    highlight: confirm.getByRole('button', {
      name: label('auth.central.continueAs', { name: account.user.displayName }),
    }),
  })
})
