import type { Page } from '@playwright/test'
import type { PushReachDto } from '../src/api/dto'
import { addMember, newTeam, newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { joinGroup, newRide, readRide, ridePath } from './support/rides'
import { clientNavigate, openActionsMenu } from './support/ui'

/**
 * How many people a push notification reaches (docs/LEDGER_*.md NOTIF-34): in the cancellation of a
 * ride, and on the members page. The e2e stack has no Firebase, so the real answer is « push
 * unavailable » and every answer with a figure is stubbed with `page.route` — which only sees the
 * browser's reads, hence the client-side navigation to the members page.
 */

test.use({ viewport: { width: 390, height: 844 } })

const RIDE_REACH = '**/api/teams/*/rides/*/cancellation-reach'
const MEMBERS_REACH = '**/api/teams/*/members/push-reach'

async function teamWithRide() {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Joignabilité'))
  const organizer = await newUser(unique('Organisatrice'))
  const member = await newUser(unique('Membre'))
  await addMember(team.slug, organizer, 'ORGANIZER')
  await addMember(team.slug, member)
  const ride = await newRide(organizer, team.slug, unique('Sortie à annuler'))
  await joinGroup(member, team.slug, ride, 'Groupe A')
  return { owner, team, organizer, ride }
}

const stubReach = (page: Page, url: string, reach: PushReachDto) =>
  page.route(url, (route) => route.fulfill({ json: reach }))

async function openCancellation(page: Page, path: string) {
  await page.goto(path)
  const menu = await openActionsMenu(page)
  await menu.getByRole('menuitem', { name: 'Annuler la sortie' }).click()
  return page.getByRole('dialog', { name: 'Annuler la sortie' })
}

test('the cancellation says how many people a push reaches, and copies the message', async ({
  page,
  context,
}) => {
  const { team, organizer, ride } = await teamWithRide()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await signIn(context, organizer)
  await stubReach(page, RIDE_REACH, { available: true, total: 38, reachable: 30 })

  const dialog = await openCancellation(page, ridePath(team.slug, ride.slug))
  const figures = dialog.getByTestId('push-reach')
  await expect(
    figures.getByText('Au moins 30 personnes sur 38 devraient recevoir une notification push.')
  ).toBeVisible()
  await expect(
    figures.getByText("Les autres ne le verront qu'en ouvrant le site ou l'app.")
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Copier ce message' }).click()
  await expect(dialog.getByRole('button', { name: 'Message copié' })).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain(`La sortie « ${ride.name} » (`)
  expect(copied).toContain(') est annulée.')
  // Nothing overflows the phone's width, the dialog nor the page under it
  for (const scroller of [dialog, page.locator('html')]) {
    const overflow = await scroller.evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  }
  // A second opening reads the number again
  await dialog.getByRole('button', { name: 'Garder la sortie' }).click()
  await expect(dialog).toBeHidden()
  await stubReach(page, RIDE_REACH, { available: true, total: 38, reachable: 20 })
  const menu = await openActionsMenu(page)
  await menu.getByRole('menuitem', { name: 'Annuler la sortie' }).click()
  await expect(dialog.getByTestId('push-reach')).toContainText('Au moins 20 personnes')
})

for (const [answer, response] of [
  ['failed', { status: 500, json: {} }],
  ['withheld', { json: { available: true, total: 6 } satisfies PushReachDto }],
] as const) {
  test(`the confirm button does not move when a ${answer} count arrives late`, async ({
    page,
    context,
  }) => {
    const { team, organizer, ride } = await teamWithRide()
    await signIn(context, organizer)
    const gate = Promise.withResolvers<void>()
    await page.route(RIDE_REACH, async (route) => {
      await gate.promise
      await route.fulfill(response)
    })

    const dialog = await openCancellation(page, ridePath(team.slug, ride.slug))
    const confirm = dialog.getByRole('button', { name: 'Annuler la sortie' })
    await expect(dialog.getByTestId('push-reach-loading')).toBeVisible()
    // Waits for the opening transition to be over, without clicking
    await confirm.click({ trial: true })
    const before = await confirm.boundingBox()
    gate.resolve()
    await expect(dialog.getByTestId('push-reach-loading')).toHaveCount(0)
    expect(await confirm.boundingBox()).toEqual(before)
  })
}

test('a failed count never holds the cancellation back', async ({ page, context }) => {
  const { team, organizer, ride } = await teamWithRide()
  await signIn(context, organizer)
  await page.route(RIDE_REACH, (route) => route.fulfill({ status: 500, json: {} }))

  const dialog = await openCancellation(page, ridePath(team.slug, ride.slug))
  await expect(dialog.getByRole('button', { name: 'Copier ce message' })).toBeVisible()
  await expect(dialog.getByTestId('push-reach')).toBeEmpty()
  await dialog.getByRole('button', { name: 'Annuler la sortie' }).click()
  await expect(dialog).toBeHidden()
  await expect
    .poll(async () => (await readRide(organizer, team.slug, ride.slug)).status)
    .toBe('CANCELLED')
})

test('an administrator reads the figure of the members page', async ({ page, context }) => {
  const { owner, team } = await teamWithRide()
  await signIn(context, owner)
  await stubReach(page, MEMBERS_REACH, { available: true, total: 60, reachable: 40 })

  await clientNavigate(page, `/equipes/${team.slug}/admin/membres`)
  await expect(
    page.getByRole('heading', {
      name: 'Au moins 40 membres sur 60 reçoivent les notifications push',
    })
  ).toBeVisible()
  await expect(page.getByRole('button', { name: "Copier le lien d'aide" })).toBeVisible()
})

test('an organizer has no members block, and never asks for it', async ({ page, context }) => {
  const { team, organizer } = await teamWithRide()
  await signIn(context, organizer)
  let asked = 0
  await page.route(MEMBERS_REACH, (route) => {
    asked += 1
    return route.fulfill({ json: { available: true, total: 60, reachable: 40 } })
  })

  await clientNavigate(page, `/equipes/${team.slug}/admin/membres`)
  // Sent away from the administration pages
  await expect(page).not.toHaveURL(/admin\/membres/)
  await expect(page.getByText('reçoivent les notifications push')).toHaveCount(0)
  expect(asked).toBe(0)
})
