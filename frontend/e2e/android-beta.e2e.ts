import { newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { mailbox, mailsTo, waitForNewMail } from './support/mailpit'
import { hydrated, pageAs } from './support/ui'

/**
 * The closed test of the Android app (docs/LEDGER_*.md API-299): a member asks for it on the apps
 * page, the team is told by e-mail, and the platform admin follows up — the Google group ticked by
 * hand, then the link, here sent at once rather than an hour later.
 */

const TEAM = 'dev@pedalons.fr'
const PLAY_BUTTON = 'Télécharger sur le Play Store'

test('a visitor is not offered the Android beta', async ({ page }) => {
  await page.goto('/applications')
  const main = page.getByRole('main')
  await expect(main.getByRole('link', { name: "Télécharger sur l'App Store" })).toBeVisible()
  await expect(main.getByRole('button', { name: PLAY_BUTTON })).toHaveCount(0)
})

test('a member asks for the Android app, the team is told, and the admin sends the link', async ({
  browser,
  page,
  context,
}) => {
  const member = await newUser(unique('Testeur'))
  const email = member.user.email
  await signIn(context, member)

  await page.goto('/applications')
  const button = page.getByRole('main').getByRole('button', { name: PLAY_BUTTON })
  await hydrated(button)
  await button.click()
  await expect(page.getByText('Demande enregistrée')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Demande enregistrée')).toBeVisible()
  await expect(button).toHaveCount(0)

  await expect
    .poll(
      async () =>
        (await mailsTo(TEAM)).filter((mail) => mail.parts.some((part) => part.includes(email))),
      { timeout: 20_000 }
    )
    .toEqual([
      expect.objectContaining({
        headers: expect.objectContaining({ from: expect.stringContaining('contact@pedalons.fr') }),
      }),
    ])

  const { context: adminContext, page: admin } = await pageAs(browser, await roleSession('admin'))
  try {
    await admin.goto('/plateforme/beta-android')
    const row = admin.getByTestId('android-beta-row').filter({ hasText: email })
    await expect(row).toContainText('Non envoyé')
    const send = row.getByRole('button', { name: 'Envoyer maintenant' })
    await expect(send).toBeDisabled()

    const group = row.getByRole('checkbox')
    await hydrated(group)
    await group.click()
    await expect(group).toBeChecked()
    await expect(row).toContainText('Envoi prévu')

    const seen = await mailbox(email)
    await send.click()
    const text = await waitForNewMail(email, seen)
    expect(text).toContain('https://play.google.com/store/apps/details?id=fr.pedalons.mobile')
    expect(text).toContain('https://play.google.com/apps/testing/fr.pedalons.mobile')
    await expect(row.getByRole('button', { name: 'Renvoyer le lien' })).toBeVisible()
    await expect(row).toContainText('Envoyé')

    await page.reload()
    await expect(page.getByRole('main').getByRole('link', { name: PLAY_BUTTON })).toHaveAttribute(
      'href',
      'https://play.google.com/store/apps/details?id=fr.pedalons.mobile'
    )
  } finally {
    await adminContext.close()
  }
})
