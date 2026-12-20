import { test } from './capture'
import { seedAd } from './content'

/** The captures of « Publier ou répondre à une annonce » (content/ads.*.md). */
test('ads', async ({ page, club, language, label, signInAs, shot }) => {
  // The form is taller than the usual window, from its type to its location.
  await page.setViewportSize({ width: 1120, height: 1700 })
  const julien = await signInAs('julien')
  const ad = await seedAd(julien, club.team, language)
  const main = page.getByRole('main')

  // The form, as it opens on a saved ad: every field filled in.
  await page.goto(`/equipes/${club.team}/annonces/${ad.slug}/modifier`)
  const type = main.getByRole('radiogroup', { name: label('ads.create.adTypeLabel') })
  const price = main.getByRole('textbox', { name: label('ads.create.priceLabel') })
  const where = main.getByRole('textbox', { name: label('ads.create.locationDescriptionLabel') })
  // A saved location reads as its coordinates, with a button to take it off.
  const spot = main.getByText(/^-?\d+\.\d{6}, -?\d+\.\d{6}$/)
  const place = spot.locator('xpath=ancestor::*[contains(@class, "mantine-Paper-root")][1]')
  await where.waitFor()
  // The whole form, so that no field is cut on its right: from its title to its buttons.
  await shot('ads-editor', {
    region: main.locator('form').first(),
    highlight: [type, price, where, place],
    // The page's title is just above.
    padding: { top: 2, right: 20, bottom: 20, left: 20 },
  })

  await signInAs('viewer')
  await page.goto(`/equipes/${club.team}/annonces/${ad.slug}`)
  const approximate = main.getByText(label('ads.detail.locationApproximate'))
  await approximate.waitFor()
  await shot('ads-sector', {
    region: [
      main.getByRole('heading', { level: 1 }),
      approximate,
      page.locator('canvas.maplibregl-canvas').first(),
    ],
    highlight: page.locator('canvas.maplibregl-canvas').first(),
  })

  await main.getByRole('button', { name: label('ads.contact.button') }).click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByRole('textbox')
    .fill(
      language === 'fr'
        ? 'Bonjour, le vélo est-il toujours disponible ? Je peux passer samedi après la sortie.'
        : 'Hello, is the bike still for sale? I could come by on Saturday after the ride.'
    )
  await shot('ads-contact', {
    region: dialog,
    highlight: dialog.locator('.mantine-Alert-root').filter({
      hasText: label('ads.contact.disclosure'),
    }),
    isolate: true,
    padding: 16,
  })
})
