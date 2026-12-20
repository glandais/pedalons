import { ridePath } from '../support/rides'
import { test } from './capture'

/** The captures of « Modifier ou annuler une sortie » (content/edit-ride.*.md). */
test('edit-ride', async ({ page, club, label, signInAs, shot, openMenu }) => {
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
})
