import { test } from './capture'
import { demoTemplate } from './content'

/** The captures of « Créer une sortie » (content/create-ride.*.md). */
test('create-ride', async ({ page, club, language, label, signInAs, shot, openInTeam }) => {
  // Three groups and their routes are taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1300 })
  const julien = await signInAs('julien')
  const template = await demoTemplate(julien, club.team, language)
  const main = page.getByRole('main')
  // The days the screen offers follow today: today is the demo clubs' June, every run alike.
  await page.clock.setFixedTime(new Date('2027-06-01T08:00:00Z'))

  await openInTeam('/sorties/nouvelle')
  const card = main.getByRole('radio', { name: new RegExp(template.name) })
  await card.click()
  const next = main.getByRole('button', { name: label('rides.base.continue') })
  await shot('create-ride-base', {
    region: [main.getByText(label('rides.base.question.base'), { exact: true }), next],
    highlight: [card, next],
  })

  await next.click()
  const other = main.getByRole('button', { name: label('rides.sheet.answer.other') })
  await other.first().click()
  const panel = page.getByRole('dialog')
  const use = panel.getByRole('button', { name: new RegExp(`^${label('rides.sheet.panel.use')}`) })
  await use.nth(2).waitFor()
  // The whole card of the second route, not only its button.
  const second = use
    .nth(1)
    .locator(
      'xpath=ancestor::*[contains(@class, "mantine-Paper-root") or contains(@class, "mantine-Card-root")][1]'
    )
  await shot('create-ride-route-panel', {
    region: [panel.getByRole('heading', { level: 2 }), panel.getByRole('searchbox'), second],
    highlight: use.nth(1),
    isolate: true,
    // The third card starts right under the second.
    padding: { top: 32, right: 32, bottom: 4, left: 32 },
  })
  await use.nth(1).click()
  // The intermediate group rides the same, the discovery group the lake.
  await main
    .getByRole('button', {
      name: new RegExp(label('rides.sheet.answer.sameAsNoDistance', { name: '.+' })),
    })
    .first()
    .click()
  await other.last().click()
  await use.first().click()
  await panel.waitFor({ state: 'detached' })
  await shot('create-ride-sheet', {
    region: [
      main.getByRole('heading', { name: label('rides.sheet.groups.title') }),
      main.getByRole('button', { name: label('groups.add') }),
      // The blocks: their groups on the left, their route on the right.
      ...(await main
        .locator('.mantine-Paper-root')
        .filter({ has: page.getByRole('heading', { level: 3 }) })
        .all()),
    ],
    highlight: [
      main.getByTestId('sheet-group-0-edit'),
      main.getByRole('button', { name: label('groups.add') }),
    ],
  })
})
