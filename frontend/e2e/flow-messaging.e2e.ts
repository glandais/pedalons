import type { Page } from '@playwright/test'
import type { AdminTeamAttributesRequest, TeamDetailDto } from '../src/api/dto'
import { apiPatch, type AuthResponse } from './support/api'
import { addMember, newTeam, newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { itemAbout, teamQueue, teamQueuePath } from './support/moderation'
import { groupId, joinGroup, newRide, postComments, readComments, ridePath } from './support/rides'
import { hydrated, pageAs, toasts } from './support/ui'

/**
 * Internal messaging, lot 1 (docs/LEDGER_*.md MSG-2): the platform turns it on for a team, whose
 * rides then have a discussion in place of the comments — those already written included — and a
 * channel per group that only its people read. What someone writes reaches an open page by itself;
 * the header counts it; the older clients still read it all as comments. A report carries the few
 * messages before. Turned off, the comments are back, the group's messages are not among them.
 */

test.setTimeout(180_000)
// A message arrives by the change stream, held in every other spec (support/fixtures.ts).
test.use({ changeStream: true, changeStreamDefault: true })

const COMMENT = 'Quelqu’un a une chambre à air en trop ?'
const discussion = (page: Page) => page.getByTestId('ride-discussion')
const field = (page: Page) => discussion(page).getByRole('textbox')
const messages = (page: Page) => page.getByTestId('message')

async function write(page: Page, text: string) {
  await hydrated(field(page))
  await field(page).fill(text)
  await page.getByRole('button', { name: 'Envoyer' }).click()
  await expect(messages(page).filter({ hasText: text })).toBeVisible()
  await expect(page.getByTestId('pending-message')).toHaveCount(0)
}

async function setMessaging(team: TeamDetailDto, messagingEnabled: boolean) {
  const attributes: AdminTeamAttributesRequest = { messagingEnabled }
  await apiPatch(await roleSession('admin'), `/api/admin/teams/${team.id}/attributes`, attributes)
}

async function world(label: string) {
  const [owner, lea, tom] = await Promise.all([
    newUser(unique('Organisatrice')),
    newUser(unique('Léa')),
    newUser(unique('Tom')),
  ])
  const team = await newTeam(owner, unique(label))
  await addMember(team.slug, lea)
  await addMember(team.slug, tom)
  const ride = await newRide(owner, team.slug, unique('Sortie bavarde'), {
    groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }],
  })
  return { owner, lea, tom, team, ride }
}

const groupPath = (teamSlug: string, ride: Parameters<typeof groupId>[0], name: string) =>
  `${ridePath(teamSlug, ride.slug)}/groupes/${groupId(ride, name)}`

test('a ride’s discussion takes the comments over, live, and gives them back', async ({
  browser,
  context,
  page,
}) => {
  const { lea, tom, team, ride } = await world('Équipe bavarde')
  await postComments(lea, team.slug, ride.slug, [COMMENT])

  await test.step('the platform turns messaging on, on the team’s plan page', async () => {
    const admin = await pageAs(browser, await roleSession('admin'))
    await admin.page.goto(`/equipes/${team.slug}/admin/parametres/offre`)
    const messaging = admin.page.getByTestId('team-messaging')
    await hydrated(messaging)
    await messaging.setChecked(true)
    await admin.page
      .getByRole('main')
      .locator('form')
      .getByRole('button', { name: 'Enregistrer' })
      .click()
    await expect(toasts(admin.page)).toContainText('Équipe mise à jour avec succès')
    await admin.context.close()
  })

  await signIn(context, lea)
  const stream = page.waitForResponse((r) => r.url().endsWith('/api/me/changes'))
  await page.goto(`${ridePath(team.slug, ride.slug)}?vue=tous`)
  await expect(messages(page).filter({ hasText: COMMENT })).toBeVisible()
  await expect(discussion(page).getByTestId('message-readers')).toContainText(
    "Lisible par toute l'équipe (3 personnes)"
  )
  expect((await stream).status()).toBe(200)

  const other = await pageAs(browser, tom)
  await test.step('what Tom writes reaches Léa’s open page, with no reload', async () => {
    await other.page.goto(`${ridePath(team.slug, ride.slug)}?vue=tous`)
    await write(other.page, 'Oui, une de 28')
    await expect(messages(page).filter({ hasText: 'Oui, une de 28' })).toBeVisible({
      timeout: 15_000,
    })
  })

  await test.step('the header counts what is unread, and the page of messages leads to it', async () => {
    await page.goto('/')
    await write(other.page, 'Je la mets dans la sacoche')
    await page.goto('/messages')
    const link = page
      .getByRole('navigation', { name: 'Vos conversations' })
      .getByRole('link', { name: new RegExp(ride.name) })
    await expect(link).toContainText('Je la mets dans la sacoche', { timeout: 15_000 })
    await hydrated(link)
    await link.click()
    await expect(page).toHaveURL(/\/messages\/[0-9a-z]+$/)
    await expect(messages(page).filter({ hasText: 'Je la mets dans la sacoche' })).toBeVisible()
    // Read: the list has nothing unread left.
    await expect(link.getByLabel(/non lu/)).toHaveCount(0, { timeout: 15_000 })
  })
  await other.context.close()

  await test.step('an app that only knows comments reads the same discussion', async () => {
    const contents = (await readComments(tom, team.slug, ride.slug)).items.map((c) => c.content)
    expect(contents).toEqual(
      expect.arrayContaining([COMMENT, 'Oui, une de 28', 'Je la mets dans la sacoche'])
    )
  })

  await test.step('turned off, the comments are back with what was written since', async () => {
    await setMessaging(team, false)
    await page.goto(`${ridePath(team.slug, ride.slug)}?vue=tous`)
    await expect(page.getByText('Je la mets dans la sacoche')).toBeVisible()
    await expect(discussion(page)).toHaveCount(0)
  })
})

test('a group’s channel is read by its people and the organizers only', async ({
  browser,
  context,
  page,
}) => {
  const { owner, lea, tom, team, ride } = await world('Équipe à canaux')
  await setMessaging(team, true)
  await joinGroup(lea, team.slug, ride, 'Groupe A')
  const secret = 'Rendez-vous derrière la gare'

  await test.step('at 390 px, a rider writes to their group', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    // Only an organizer or the captain opens it: a rider waits for the first message.
    const organizer = await pageAs(browser, owner)
    await organizer.page.goto(groupPath(team.slug, ride, 'Groupe A'))
    await write(organizer.page, 'Bienvenue dans le groupe')
    await organizer.context.close()

    await signIn(context, lea)
    await page.goto(groupPath(team.slug, ride, 'Groupe A'))
    await expect(messages(page).filter({ hasText: 'Bienvenue dans le groupe' })).toBeVisible()
    await write(page, secret)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow, 'nothing overflows a phone').toBeLessThanOrEqual(0)
  })

  await test.step('another member of the team sees the door, not the messages', async () => {
    const { context: aside, page: other } = await pageAs(browser, tom)
    const served = await (await other.goto(groupPath(team.slug, ride, 'Groupe A')))?.text()
    expect(served).not.toContain(secret)
    await expect(discussion(other).getByText('Réservé : Groupe A')).toBeVisible()
    await expect(other.getByText(secret)).toHaveCount(0)

    // In the group, they read it; the channel says who reads.
    const join = discussion(other).getByRole('button', { name: 'Rejoindre' })
    await hydrated(join)
    await join.click()
    await expect(messages(other).filter({ hasText: secret })).toBeVisible()

    // The ride's own discussion stays at hand, and has none of it.
    await discussion(other).locator('label').filter({ hasText: "Toute l'équipe" }).click()
    await expect(messages(other)).toHaveCount(0)
    await aside.close()
  })

  await test.step('no comment ever carries a group’s message', async () => {
    const comments = async (who: AuthResponse) =>
      JSON.stringify(await readComments(who, team.slug, ride.slug))
    expect(await comments(lea)).not.toContain(secret)
    await setMessaging(team, false)
    expect(await comments(owner)).not.toContain(secret)
  })
})

test('a reported message reaches the organizers with the ones before it', async ({
  browser,
  context,
  page,
}) => {
  const { owner, lea, tom, team, ride } = await world('Équipe modérée')
  await setMessaging(team, true)
  const rude = 'Tu roules comme une enclume'

  const { context: aside, page: other } = await pageAs(browser, tom)
  await other.goto(`${ridePath(team.slug, ride.slug)}?vue=tous`)
  await write(other, 'Qui vient dimanche ?')
  await write(other, rude)
  await aside.close()

  await signIn(context, lea)
  await page.goto(`${ridePath(team.slug, ride.slug)}?vue=tous`)
  const target = messages(page).filter({ hasText: rude })
  const menu = target.getByRole('button', { name: /Actions sur le message/ })
  await hydrated(menu)
  await menu.click()
  await page.getByRole('menuitem', { name: 'Signaler' }).click()
  const dialog = page.getByRole('dialog', { name: 'Signaler ce message' })
  await expect(dialog).toContainText('les cinq qui le précèdent')
  await dialog.getByRole('radio', { name: 'Harcèlement' }).check()
  await dialog.getByRole('button', { name: 'Envoyer' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Message que vous avez signalé')).toBeVisible()
  await expect(page.getByText(rude)).toHaveCount(0)

  const item = (await teamQueue(owner, team.slug)).items.find((i) => i.targetType === 'MESSAGE')
  expect(item?.quote?.map((m) => m.text)).toEqual(['Qui vient dimanche ?', rude])

  const moderator = await pageAs(browser, owner)
  await moderator.page.goto(teamQueuePath(team.slug))
  await expect(moderator.page.getByTestId('reported-message')).toContainText(rude)
  const remove = moderator.page.getByRole('button', { name: 'Supprimer le contenu' })
  await hydrated(remove)
  await remove.click()
  await moderator.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Supprimer le contenu' })
    .click()
  await expect(moderator.page.getByTestId('reported-message')).toHaveCount(0)
  await moderator.context.close()
  expect(itemAbout(await teamQueue(owner, team.slug), item!.targetId)).toBeUndefined()
})

test('on a phone, a correction that grows keeps « Enregistrer » in sight', async ({
  context,
  page,
}) => {
  const { lea, team, ride } = await world('Équipe qui corrige')
  await setMessaging(team, true)
  // The height a phone leaves above its open keyboard.
  await page.setViewportSize({ width: 390, height: 465 })
  await signIn(context, lea)
  await page.goto(ridePath(team.slug, ride.slug))
  await write(page, 'Rendez-vous à 8 h')
  for (const n of [2, 3, 4, 5, 6]) await write(page, `Encore un détail, le numéro ${n}`)

  const last = messages(page).last()
  await last.getByRole('button', { name: 'Actions sur votre message' }).click()
  await page.getByRole('menuitem', { name: 'Modifier' }).click()
  const save = messages(page).getByRole('button', { name: 'Enregistrer' })
  await expect(save).toBeInViewport({ ratio: 0.95 })

  const longer = 'Un détail qui prend plusieurs lignes, parce que la bulle est étroite. '.repeat(3)
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.insertText(longer)
  await expect(save).toBeInViewport({ ratio: 0.95 })
  await save.click()
  await expect(save).toHaveCount(0)
  await expect(messages(page).last()).toContainText('parce que la bulle est étroite')
})
