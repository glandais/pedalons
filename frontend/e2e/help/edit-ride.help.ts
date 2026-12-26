import type { RideDto, RideStoriesResponse, RollCallDto } from '../../src/api/dto'
import { ridePath } from '../support/rides'
import { test } from './capture'

/** The captures of « Modifier ou annuler une sortie » (content/edit-ride.*.md). */
test('edit-ride', async ({ page, language, club, label, signInAs, shot, openMenu }) => {
  await signInAs('julien')
  const main = page.getByRole('main')

  // A change to a published ride waits for « Publier les modifications »: none is published here.
  await page.goto(`${ridePath(club.team, club.ride)}/modifier`)
  const visibility = main.getByRole('radiogroup', { name: label('visibility.label') })
  await visibility.getByRole('radio').nth(1).check()
  const unpublished = main.getByText(label('rides.sheet.footer.unpublished'), { exact: true })
  const publish = main.getByRole('button', { name: label('rides.sheet.footer.publishChanges') })
  const discard = main.getByRole('button', { name: label('rides.sheet.footer.discard') })
  await unpublished.waitFor()
  await shot('edit-ride-sheet', {
    region: [main.getByText(label('visibility.label'), { exact: true }), publish],
    highlight: [unpublished, publish, discard],
  })
  await discard.click()

  await page.goto(ridePath(club.team, club.ride))
  const menu = await openMenu()
  await shot('edit-ride-menu', {
    region: [main.getByRole('heading', { level: 1 }), menu],
    highlight: menu,
    // The menu ends across the page's next line.
    hide: main
      .locator('.mantine-Group-root')
      .filter({ hasText: new RegExp(`^${label('endPlace')}`) }),
  })

  // The confirmation of the cancellation, its figures answered as production would (answers.ts).
  // Never confirmed: the next step loads the page again.
  await page.goto(ridePath(club.team, club.ride))
  await (
    await openMenu()
  )
    .getByRole('menuitem', { name: label('rides.detail.actions.cancel') })
    .click()
  const cancel = page.getByRole('dialog')
  const copy = cancel.getByRole('button', { name: label('rides.reach.copy') })
  await cancel
    .getByText(label('rides.reach.push', { reachable: '10', total: '14' }), { exact: true })
    .waitFor()
  await shot('edit-ride-cancel', { region: cancel, highlight: copy, isolate: true })

  // « Après la sortie » opens once a group has left, and the demo ride is a year ahead: its first
  // group is answered as gone, with no text yet. Nothing is saved on the stack.
  const api = `**/api/teams/${club.team}/rides/${club.ride}`
  const [group] = club.groups
  await page.route(api, async (route) => {
    const response = await route.fetch()
    const ride = (await response.json()) as RideDto
    for (const g of ride.groups ?? []) {
      if (g.id === group) g.startAt = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    }
    await route.fulfill({ response, json: ride })
  })
  await page.route(`${api}/stories`, (route) =>
    route.fulfill({
      json: { groups: [{ groupId: group, canEdit: true }] } satisfies RideStoriesResponse,
    })
  )
  await page.goto(`${ridePath(club.team, club.ride)}?vue=tous`)
  await main.getByRole('button', { name: label('rides.story.add') }).click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByRole('textbox', { name: label('rides.story.turnout') })
    .fill(
      language === 'fr'
        ? '8 + 5, le groupe s’est séparé au col'
        : '8 + 5, the group split at the pass'
    )
  await dialog
    .getByRole('textbox', { name: label('rides.story.text') })
    .fill(
      language === 'fr'
        ? 'Vent de face à l’aller, café au retour. Tout le monde est rentré avant midi.'
        : 'Headwind on the way out, coffee on the way back. Everyone was home before noon.'
    )
  await shot('edit-ride-story', { region: dialog, isolate: true })

  // « Pointer les personnes » opens three hours before a group leaves, for a team that turned it on:
  // the first group is answered as leaving in an hour, with a window and a faked list. Nothing is
  // ticked, and anything but the reading of that list is refused.
  await page.unroute(api)
  await page.unroute(`${api}/stories`)
  const startAt = Date.now() + 3600 * 1000
  const closesAt = new Date(startAt + 30 * 24 * 3600 * 1000).toISOString()
  const names =
    language === 'fr'
      ? ['Camille Martin', 'Dominique Roux', 'Sacha Petit', 'Alix Morel', 'Charlie Fabre']
      : ['Alex Morgan', 'Jamie Reed', 'Sam Carter', 'Robin Hayes', 'Charlie Lane']
  const people = names.map((displayName, i) => ({
    user: { id: `000000000000${i}`, displayName },
    present: i < 3,
  }))
  await page.route(api, async (route) => {
    const response = await route.fetch()
    const ride = (await response.json()) as RideDto
    for (const g of ride.groups ?? []) {
      if (g.id !== group) continue
      g.startAt = new Date(startAt).toISOString()
      g.countParticipants = people.length
      g.leader = people[0].user
      g.rollCall = { opensAt: new Date(startAt - 3 * 3600 * 1000).toISOString(), closesAt }
    }
    await route.fulfill({ response, json: ride })
  })
  await page.route(`${api}/groups/${group}/roll-call`, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: { people, presentCount: 3, closesAt } satisfies RollCallDto })
      : route.abort()
  )
  await page.goto(`${ridePath(club.team, club.ride)}/groupes/${group}`)
  await main.getByRole('button', { name: label('rides.rollCall.open') }).click()
  await dialog.getByRole('checkbox').first().waitFor()
  await shot('edit-ride-roll-call', { region: dialog, isolate: true })
})
