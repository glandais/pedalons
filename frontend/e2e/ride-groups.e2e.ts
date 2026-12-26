import type { Page } from '@playwright/test'
import { addMember, newTeam, newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { groupId, joinGroup, newRide, openRide, ridePath } from './support/rides'
import { newRoute, showMap, stubBasemap, windingTrack, type GpxPoint } from './support/routes'
import { hydrated } from './support/ui'

/**
 * The groups of a ride on the ride's own page (docs/LEDGER_*.md WEB-310): a bar of links, « Tous » then
 * one per group, and ONE map for every view — choosing a group, changing it or going back never
 * remounts MapLibre. A ride of two groups on two routes, so each group draws a trace of its own.
 */

/** `PUBLIC`: the team, its routes and its ride, for a visitor without a session. */
async function world(visibility: 'TEAM' | 'PUBLIC' = 'TEAM') {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Groupes sur la page'), { visibility })
  const viewer = await newUser(unique('Lectrice'))
  const rider = await newUser(unique('Cycliste'))
  await addMember(team.slug, viewer)
  await addMember(team.slug, rider)
  const north = await newRoute(owner, team.slug, unique('Boucle nord'), windingTrack(200), {
    visibility,
  })
  const south = await newRoute(
    owner,
    team.slug,
    unique('Boucle sud'),
    windingTrack(200).map(([lat, lon, ele]): GpxPoint => [lat - 0.05, lon, ele]),
    { visibility }
  )
  const [first, second] = [unique('Chill'), unique('Rapide')]
  const ride = await newRide(owner, team.slug, unique('Sortie deux groupes'), {
    visibility,
    groups: [
      { name: first, routeSlug: north.slug },
      { name: second, routeSlug: south.slug },
    ],
  })
  return { team, viewer, rider, ride, first, second }
}

/** Keeps a handle on the map's canvas element: a remounted map is another node. */
async function markCanvas(page: Page) {
  const canvas = page.locator('canvas.maplibregl-canvas')
  await expect(canvas).toHaveCount(1, { timeout: 20_000 })
  await canvas.evaluate((el) => {
    ;(window as unknown as { __probe?: Element }).__probe = el
  })
}

/** Still the very canvas `markCanvas` held, and still the only one. */
async function expectSameCanvas(page: Page) {
  await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(1)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __probe?: Element }).__probe ===
          document.querySelector('canvas.maplibregl-canvas')
      )
    )
    .toBe(true)
}

const barItem = (page: Page, name: string) =>
  page.getByTestId('group-bar-item').filter({ hasText: name })
const barAll = (page: Page) => page.getByTestId('group-bar-all')
const groupTitle = (page: Page, name: string) =>
  page.getByRole('main').getByRole('heading', { level: 2, name, exact: true })

test.beforeEach(async ({ page }) => {
  await stubBasemap(page)
})

test('choosing a group, changing it and going back keep the same map on screen', async ({
  page,
  context,
}) => {
  const { team, viewer, ride, first, second } = await world()
  await signIn(context, viewer)
  await openRide(page, team.slug, ride)
  await showMap(page)
  await markCanvas(page)
  await expect(barAll(page)).toHaveAttribute('aria-current', 'true')
  // Not registered, on « Tous »: no group to send to a GPS unit.
  await expect(page.getByTestId('gps-button')).toHaveCount(0)

  // « Tous » to a group: a new entry, the group's own address.
  await hydrated(barItem(page, first))
  await barItem(page, first).click()
  await expect(page).toHaveURL(new RegExp(`${ridePath(team.slug, ride.slug)}/groupes/[^/?]+`))
  await expect(barItem(page, first)).toHaveAttribute('aria-current', 'true')
  await expect(groupTitle(page, first)).toBeVisible()
  // « GPS » sits in the chosen group's panel, beside its name.
  await expect(page.getByTestId('group-panel').getByTestId('gps-button')).toBeVisible()
  await expectSameCanvas(page)

  // From one group to the other: the entry is replaced.
  await barItem(page, second).click()
  await expect(barItem(page, second)).toHaveAttribute('aria-current', 'true')
  await expect(groupTitle(page, second)).toBeVisible()
  await expect(groupTitle(page, first)).toHaveCount(0)
  await expectSameCanvas(page)

  // So « back » leaves the groups for the ride's « Tous », not for the first group.
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`${ridePath(team.slug, ride.slug)}\\?vue=tous$`))
  await expect(barAll(page)).toHaveAttribute('aria-current', 'true')
  await expect(page.getByTestId('ride-groups')).toBeVisible()
  await expectSameCanvas(page)

  // « Forward » brings the last group back, still on the same map (2026-12-18).
  await page.goForward()
  await expect(page).toHaveURL(new RegExp(`${ridePath(team.slug, ride.slug)}/groupes/[^/?]+`))
  await expect(barItem(page, second)).toHaveAttribute('aria-current', 'true')
  await expect(groupTitle(page, second)).toBeVisible()
  await expectSameCanvas(page)

  // The group's address, opened from scratch, is the ride on that group.
  const groupId = ride.groups.find((g) => g.name === second)!.id
  await page.goto(`${ridePath(team.slug, ride.slug)}/groupes/${groupId}`)
  await expect(barItem(page, second)).toHaveAttribute('aria-current', 'true')
  await expect(groupTitle(page, second)).toBeVisible()
})

test('a person who joined a group arrives on it, first in the bar, and « Tous » is one click away', async ({
  page,
  context,
}) => {
  const { team, rider, ride, first, second } = await world()
  await joinGroup(rider, team.slug, ride, second)
  await signIn(context, rider)

  // The bare address opens the reader's own group, without changing the address.
  await page.goto(ridePath(team.slug, ride.slug))
  await expect(page.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()
  await expect(barItem(page, second)).toHaveAttribute('aria-current', 'true')
  await expect(groupTitle(page, second)).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`${ridePath(team.slug, ride.slug)}$`))
  // Their group comes right after « Tous », though it is the ride's second.
  await expect(page.getByTestId('group-bar-item').first()).toContainText(second)
  await expect(page.getByTestId('group-bar-item').last()).toContainText(first)
  await showMap(page)
  await markCanvas(page)
  await expect(page.getByTestId('group-panel').getByTestId('gps-button')).toBeVisible()

  // « Tous » is `?vue=tous`, which the bare address could not say: the cards of the groups.
  await hydrated(barAll(page))
  await barAll(page).click()
  await expect(page).toHaveURL(/\?vue=tous$/)
  await expect(barAll(page)).toHaveAttribute('aria-current', 'true')
  await expect(page.getByTestId('ride-groups')).toBeVisible()
  // Back in the header, for the group the person rides in.
  await expect(page.getByTestId('gps-button')).toBeVisible()
  await expect(page.getByTestId('group-panel')).toHaveCount(0)
  await expectSameCanvas(page)
})

test('joining from a chosen group keeps its address, its view and its map', async ({
  page,
  context,
}) => {
  const { team, viewer, ride, first, second } = await world()
  await signIn(context, viewer)
  await openRide(page, team.slug, ride)
  await showMap(page)
  await markCanvas(page)

  await hydrated(barItem(page, second))
  await barItem(page, second).click()
  await expect(groupTitle(page, second)).toBeVisible()
  const groupAddress = page.url()

  // The panel's « Rejoindre » on a computer, the sticky bar's on a phone: the one on screen.
  await page
    .getByRole('button', { name: 'Rejoindre', exact: true })
    .filter({ visible: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Quitter le groupe' }).filter({ visible: true })
  ).toBeVisible()
  expect(page.url()).toBe(groupAddress)
  await expect(groupTitle(page, second)).toBeVisible()
  // The reader's group, right after « Tous », still the current one, says so.
  await expect(page.getByTestId('group-bar-item').first()).toContainText(second)
  await expect(barItem(page, second)).toHaveAttribute('aria-current', 'true')
  await expect(barItem(page, second)).toContainText("J'y vais")
  await expect(barItem(page, first)).not.toContainText("J'y vais")
  await expectSameCanvas(page)

  // The ride's bare address now opens on that group.
  await page.goto(ridePath(team.slug, ride.slug))
  await expect(barItem(page, second)).toHaveAttribute('aria-current', 'true')
  await expect(groupTitle(page, second)).toBeVisible()
})

test("a group's link, opened without a session, shows that group and changes it in place", async ({
  page,
}) => {
  const { team, ride, first, second } = await world('PUBLIC')
  // An entry before the group's address, to see where « back » goes.
  await page.goto(`/equipes/${team.slug}`)
  await page.goto(`${ridePath(team.slug, ride.slug)}/groupes/${groupId(ride, first)}`)
  await expect(page.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()
  await expect(barItem(page, first)).toHaveAttribute('aria-current', 'true')
  await expect(groupTitle(page, first)).toBeVisible()
  // No registration for a visitor without a session.
  await expect(page.getByRole('button', { name: 'Rejoindre', exact: true })).toHaveCount(0)
  await showMap(page)
  await markCanvas(page)

  // From the group's address, another group replaces the entry.
  await hydrated(barItem(page, second))
  await barItem(page, second).click()
  await expect(page).toHaveURL(
    new RegExp(`${ridePath(team.slug, ride.slug)}/groupes/${groupId(ride, second)}$`)
  )
  await expect(groupTitle(page, second)).toBeVisible()
  await expectSameCanvas(page)

  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}$`))
})

test('on a phone, « Choisir un groupe » leads from « Tous » to the cards, on the same map', async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'the bar is stuck below 64em only')
  const { team, viewer, ride } = await world()
  await signIn(context, viewer)
  await openRide(page, team.slug, ride)
  const address = page.url()
  const choose = page.getByRole('button', { name: 'Choisir un groupe' })
  await hydrated(choose)
  await expect(choose).toBeInViewport()
  await showMap(page)
  await markCanvas(page)

  await choose.click()
  await expect(page.getByRole('heading', { level: 2, name: 'Groupes', exact: true })).toBeFocused()
  const join = page.getByTestId('ride-groups').getByRole('button', { name: 'Rejoindre' }).first()
  await expect(join).toBeInViewport()
  await expect(choose).toBeHidden()
  expect(page.url()).toBe(address)
  await expectSameCanvas(page)

  // Registered, the reader has nothing left to choose.
  await join.click()
  await expect(page.getByTestId('choose-group-bar')).toHaveCount(0)
})
