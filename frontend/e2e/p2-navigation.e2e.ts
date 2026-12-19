import type { Page } from '@playwright/test'
import { newRide } from './support/rides'
import { newTeam, newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { entityCard, hydrated, pageHydrated } from './support/ui'

/**
 * docs/LEDGER_*.md WEB-7, « Transverse » of the P2 ideas that were not retained: the phone's
 * navigation (the burger's drawer, its « Administration » entry according to the role, the
 * breadcrumb's « Plus » menu) and the scroll position coming back on « Retour ».
 */

const main = (page: Page) => page.getByRole('main')
const breadcrumb = (page: Page) => page.getByRole('navigation', { name: "Fil d'Ariane" })
const burger = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /^(Ouvrir|Fermer) le menu$/ })

/** The drawer: the navigation holding the language select, which the page's other landmarks lack. */
const drawer = (page: Page) =>
  page.getByRole('navigation').filter({ has: page.getByRole('combobox') })

test.describe('the phone’s drawer', () => {
  test.skip(({ isMobile }) => !isMobile, 'the burger exists below the `sm` breakpoint only')

  test('the burger opens and closes it, a link takes the user away and closes it', async ({
    page,
    context,
  }) => {
    const user = await newUser(unique('Tiroir'))
    await signIn(context, user)
    await page.goto('/')
    await pageHydrated(page)

    const toggle = burger(page)
    await expect(toggle).toHaveAccessibleName('Ouvrir le menu')
    await expect(
      drawer(page).getByRole('link', { name: 'Équipes', exact: true })
    ).not.toBeInViewport()

    await hydrated(toggle)
    await toggle.click()
    await expect(toggle).toHaveAccessibleName('Fermer le menu')
    const equipes = drawer(page).getByRole('link', { name: 'Équipes', exact: true })
    await expect(equipes).toBeInViewport()
    // The member's own entries: profile, notifications, sign out.
    await expect(drawer(page).getByRole('link', { name: user.user.displayName })).toBeVisible()
    await expect(drawer(page).getByRole('link', { name: 'Notifications' })).toBeVisible()
    await expect(drawer(page).getByRole('button', { name: 'Se déconnecter' })).toBeVisible()

    // The burger, still on screen above the drawer, closes it (docs/LEDGER_*.md WEB-358)…
    await toggle.click()
    await expect(toggle).toHaveAccessibleName('Ouvrir le menu')
    await expect(equipes).not.toBeInViewport()

    // … and so does Escape.
    await toggle.click()
    await expect(equipes).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(toggle).toHaveAccessibleName('Ouvrir le menu')
    await expect(equipes).not.toBeInViewport()

    // A link navigates and leaves the drawer closed on the new page.
    await toggle.click()
    await expect(equipes).toBeInViewport()
    await equipes.click()
    await expect(page).toHaveURL(/\/equipes$/)
    await expect(main(page).getByRole('heading', { level: 1, name: 'Équipes' })).toBeVisible()
    await expect(toggle).toHaveAccessibleName('Ouvrir le menu')
    await expect(equipes).not.toBeInViewport()
  })

  test('« Administration » is in the drawer of a platform administrator only', async ({
    browser,
  }) => {
    const member = await newUser(unique('Tiroir simple'))
    const admin = await roleSession('admin')

    for (const [who, expected] of [
      [member, false],
      [admin, true],
    ] as const) {
      const context = await browser.newContext({
        ...test.info().project.use,
      })
      try {
        await signIn(context, who)
        const page = await context.newPage()
        await page.goto('/')
        await pageHydrated(page)
        await hydrated(burger(page))
        await burger(page).click()
        // The drawer is open and filled: the member's own entries are there either way.
        await expect(drawer(page).getByRole('link', { name: 'Notifications' })).toBeVisible()
        const entry = drawer(page).getByRole('link', { name: 'Administration', exact: true })
        if (expected) {
          await expect(entry).toBeVisible()
          await entry.click()
          await expect(page).toHaveURL(/\/plateforme(\/|$)/)
          await expect(burger(page)).toHaveAccessibleName('Ouvrir le menu')
        } else {
          await expect(entry).toHaveCount(0)
          // …and the platform administration sends them away.
          await page.goto('/plateforme')
          await expect(page).not.toHaveURL(/\/plateforme(\/|$)/)
          await expect(
            main(page).getByRole('heading', { name: 'Administration de la plateforme' })
          ).toHaveCount(0)
        }
      } finally {
        await context.close()
      }
    }
  })
})

test.describe('« Administration » in the desktop user menu', () => {
  test.skip(({ isMobile }) => isMobile, 'a phone has the drawer instead')

  test('the menu of a platform administrator offers it, a member’s does not', async ({
    browser,
  }) => {
    const member = await newUser(unique('Menu simple'))
    const admin = await roleSession('admin')
    for (const [who, expected] of [
      [member, false],
      [admin, true],
    ] as const) {
      const context = await browser.newContext({ ...test.info().project.use })
      try {
        await signIn(context, who)
        const page = await context.newPage()
        await page.goto('/')
        await pageHydrated(page)
        const trigger = page.getByRole('banner').getByRole('button', { name: who.user.displayName })
        await hydrated(trigger)
        await trigger.click()
        const menu = page.getByRole('menu')
        await expect(menu.getByRole('menuitem', { name: 'Se déconnecter' })).toBeVisible()
        await expect(menu.getByRole('menuitem', { name: 'Administration' })).toHaveCount(
          expected ? 1 : 0
        )
      } finally {
        await context.close()
      }
    }
  })
})

test.describe('the breadcrumb’s « Plus » menu', () => {
  test('the team crumb opens its tabs; on a phone the trail keeps the last two levels', async ({
    page,
    context,
    isMobile,
  }) => {
    const owner = await newUser(unique('Fil propriétaire'))
    const team = await newTeam(owner, unique('Fil d’Ariane'))
    await signIn(context, owner)

    await page.goto(`/equipes/${team.slug}/agenda`)
    const trail = breadcrumb(page)
    await expect(trail.getByText('Agenda', { exact: true }).locator('visible=true')).toBeVisible()
    // « Équipes › équipe › Agenda » on a desktop; below `sm`, « équipe › Agenda ».
    await expect(trail.getByRole('link', { name: 'Équipes', exact: true })).toHaveCount(
      isMobile ? 0 : 1
    )
    await expect(trail.getByRole('link', { name: team.name, exact: true })).toBeVisible()

    // The team's level has its siblings in a menu (the team's tabs), the current page is not a link.
    const more = trail
      .getByRole('link', { name: team.name, exact: true })
      .locator('xpath=following-sibling::button[@aria-label="Plus"]')
    await hydrated(more)
    await more.click()
    const menu = page.getByRole('menu')
    for (const tab of ['Agenda', 'Publications', 'Parcours'])
      await expect(menu.getByRole('menuitem', { name: tab, exact: true })).toBeVisible()
    await menu.getByRole('menuitem', { name: 'Parcours', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/parcours$`))
    await expect(trail.getByText('Parcours', { exact: true }).locator('visible=true')).toBeVisible()
  })
})

test.describe('scroll position on « Retour »', () => {
  test('a list comes back to where it was left, and a new page opens at the top', async ({
    page,
    context,
  }) => {
    const owner = await newUser(unique('Défilement'))
    const team = await newTeam(owner, unique('Défilement'))
    const tag = unique('Sortie défilante')
    const rides = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        newRide(owner, team.slug, `${tag} ${String(i).padStart(2, '0')}`)
      )
    )
    await signIn(context, owner)

    await page.goto(`/equipes/${team.slug}/agenda?type=ride`)
    const main_ = main(page)
    const last = entityCard(main_, rides.at(-1)!.name)
    await expect(last).toBeVisible()
    await pageHydrated(page)
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
      'precondition: the list is taller than the screen'
    ).toBeGreaterThan(300)

    // Down to the last ride, a position away from the top.
    await last.scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
    const left = await page.evaluate(() => window.scrollY)

    await hydrated(last)
    // The DOM's own click: a Playwright click would first scroll the card into view under the
    // header and move the very position this test banks.
    await last.evaluate((el) => (el as HTMLElement).click())
    await expect(page).toHaveURL(new RegExp(`/sorties/`))
    await expect(page.getByRole('heading', { level: 1, name: rides.at(-1)!.name })).toBeVisible()
    // A new page (PUSH) starts at the top.
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)

    // « Retour » (POP) puts the list back where it was.
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`/agenda\\?type=ride$`))
    await expect(last).toBeVisible()
    await expect
      .poll(() => page.evaluate(() => window.scrollY), { message: 'scroll restored on back' })
      .toBeGreaterThan(left - 5)
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(left + 5)
  })
})
