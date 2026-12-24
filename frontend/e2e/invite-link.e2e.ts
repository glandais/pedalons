import type { Page } from '@playwright/test'
import { apiContext, loginWithPassword } from './support/api'
import { freshAddress, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { FREE_MEMBER_LIMIT, teamWithMembers } from './support/free-tier'
import { inviteLinkByApi, membershipsOf } from './support/invitations'
import { linkTokenIn, mailbox, waitForNewMail } from './support/mailpit'
import { hydrated } from './support/ui'

/**
 * The team's invitation link, docs/LEDGER_*.md API-340: the admin's dialog, and the page the link
 * opens — signed in, through sign-in and sign-up, dead, full.
 */

const UNKNOWN_TOKEN = 'a'.repeat(43)

async function openLinkDialog(page: Page, teamSlug: string) {
  await page.goto(`/equipes/${teamSlug}/admin/membres`)
  const open = page.getByRole('button', { name: "Lien d'invitation" })
  await hydrated(open)
  await open.click()
  return page.getByRole('dialog', { name: "Lien d'invitation" })
}

async function join(page: Page, teamSlug: string) {
  const button = page.getByRole('button', { name: "Rejoindre l'équipe" })
  await hydrated(button)
  await button.click()
  await expect(page).toHaveURL(new RegExp(`/equipes/${teamSlug}$`))
}

test('an administrator creates the link, reloads, and copies the same one', async ({
  page,
  context,
}) => {
  const owner = await newUser('Link owner')
  const team = await newTeam(owner, unique('Lien creation'))
  await signIn(context, owner)

  let dialog = await openLinkDialog(page, team.slug)
  await dialog.getByRole('button', { name: 'Créer le lien' }).click()
  const field = dialog.getByRole('textbox', { name: "Lien d'invitation" })
  await expect(field).toHaveValue(/\/join\?token=/)
  const url = await field.inputValue()

  dialog = await openLinkDialog(page, team.slug)
  await expect(dialog.getByRole('textbox', { name: "Lien d'invitation" })).toHaveValue(url)
  await expect(dialog.getByRole('button', { name: 'Copier le lien' })).toBeVisible()
})

test('a signed-in person joins a private team by the link and lands on it', async ({
  page,
  context,
}) => {
  const owner = await newUser('Link owner join')
  const team = await newTeam(owner, unique('Lien entree'))
  const invitee = await newUser('Link joiner')
  const { token } = await inviteLinkByApi(owner, team.slug)

  await signIn(context, invitee)
  await page.goto(`/rejoindre?token=${token}`)
  await join(page, team.slug)
  const memberships = await membershipsOf(owner, team.slug, invitee.user.id)
  expect(memberships).toHaveLength(1)
  expect(memberships[0].role).toBe('MEMBER')
})

test('signed out: sign-in, back on the link, join', async ({ page }) => {
  const owner = await newUser('Link owner signin')
  const team = await newTeam(owner, unique('Lien connexion'))
  const invitee = await newUser('Link signs in')
  const { token } = await inviteLinkByApi(owner, team.slug)

  await page.goto(`/join?token=${token}`)
  const signInLink = page.getByRole('link', { name: 'Se connecter ou créer un compte' })
  await hydrated(signInLink)
  await signInLink.click()
  await page.getByLabel('Adresse e-mail').fill(invitee.user.email)
  await page.getByLabel('Mot de passe').fill(invitee.password)
  await page.getByRole('main').getByRole('button', { name: 'Se connecter', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`\\?token=${token}$`))
  await join(page, team.slug)
  expect(await membershipsOf(owner, team.slug, invitee.user.id)).toHaveLength(1)
})

test('sign-up from the link, activation in a second tab, back on the link, join', async ({
  page,
  context,
}) => {
  const owner = await newUser('Link owner signup')
  const team = await newTeam(owner, unique('Lien inscription'))
  const email = freshAddress('link-newcomer')
  const { token } = await inviteLinkByApi(owner, team.slug)

  await page.goto(`/join?token=${token}`)
  const signInLink = page.getByRole('link', { name: 'Se connecter ou créer un compte' })
  await hydrated(signInLink)
  await signInLink.click()
  await page.getByRole('button', { name: 'Créer un compte' }).click()
  await page.getByRole('textbox', { name: 'Adresse e-mail' }).fill(email)
  await page.getByRole('textbox', { name: 'Nom affiché' }).fill('Nouvelle recrue')
  await page.getByRole('checkbox').check()
  const seen = await mailbox(email)
  await page.getByRole('button', { name: 'Créer un compte' }).click()
  const verification = linkTokenIn(await waitForNewMail(email, seen))

  const tab = await context.newPage()
  await tab.goto(`/verifier-email?token=${verification}`)
  const main = tab.getByRole('main')
  await main.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('e2e-password')
  await main.getByRole('textbox', { name: 'Confirmer le mot de passe' }).fill('e2e-password')
  await main.getByRole('button', { name: 'Activer mon compte' }).click()
  const joinButton = main.getByRole('button', { name: "Rejoindre l'équipe" })
  const passkeyPrompt = main.getByRole('heading', { name: 'Sécurisez votre compte' })
  await expect(joinButton.or(passkeyPrompt)).toBeVisible()
  if (await passkeyPrompt.isVisible()) await main.getByRole('button', { name: 'Plus tard' }).click()

  await join(tab, team.slug)
  const me = (await loginWithPassword(email, 'e2e-password')).user.id
  expect(await membershipsOf(owner, team.slug, me)).toHaveLength(1)
})

test('a revoked link and an unknown one show the same page, without the team name', async ({
  page,
  context,
}) => {
  const owner = await newUser('Link owner revoke')
  const team = await newTeam(owner, unique('Lien revoque'))
  const { token } = await inviteLinkByApi(owner, team.slug)

  await signIn(context, owner)
  const dialog = await openLinkDialog(page, team.slug)
  await dialog.getByRole('button', { name: 'Révoquer le lien' }).click()
  const confirm = page.getByRole('dialog', { name: 'Révoquer le lien' })
  await confirm.getByRole('button', { name: 'Révoquer le lien' }).click()
  await expect(dialog.getByRole('button', { name: 'Créer le lien' })).toBeVisible()

  await context.clearCookies()
  for (const dead of [token, UNKNOWN_TOKEN]) {
    await page.goto(`/join?token=${dead}`)
    await expect(page.getByRole('heading', { name: 'Lien indisponible' })).toBeVisible()
    await expect(page.getByText(team.name)).toHaveCount(0)
  }
})

test('a preview robot, reading the page without JavaScript, learns nothing and adds nobody', async () => {
  const owner = await newUser('Link owner robot')
  const team = await newTeam(owner, unique('Lien robot'))
  const { token } = await inviteLinkByApi(owner, team.slug)

  const api = await apiContext()
  try {
    for (const path of ['/join', '/rejoindre']) {
      const response = await api.get(`${path}?token=${token}`)
      expect(response.status()).toBe(200)
      expect(await response.text()).not.toContain(team.name)
    }
  } finally {
    await api.dispose()
  }
  const members = await apiContext(owner.accessToken)
  try {
    const list = await (await members.get(`/api/teams/${team.slug}/members`)).json()
    expect(list.total).toBe(1)
  } finally {
    await members.dispose()
  }
})

test('a full team says so on joining, through either language of the address', async ({
  page,
  context,
}) => {
  test.slow()
  const owner = await newUser('Link owner full')
  const team = await teamWithMembers(owner, unique('Lien complet'), FREE_MEMBER_LIMIT)
  const invitee = await newUser('Link too late')
  const { token } = await inviteLinkByApi(owner, team.slug)

  await signIn(context, invitee)
  for (const path of ['/join', '/rejoindre']) {
    await page.goto(`${path}?token=${token}`)
    const button = page.getByRole('button', { name: "Rejoindre l'équipe" })
    await hydrated(button)
    await button.click()
    await expect(page.getByRole('heading', { name: 'Équipe complète' })).toBeVisible()
  }
  expect(await membershipsOf(owner, team.slug, invitee.user.id)).toHaveLength(0)
})
