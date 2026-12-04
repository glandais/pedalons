import type { BrowserContext, Locator, Page, TestInfo } from '@playwright/test'
import type {
  PlaceDetailDto,
  PlaceRequest,
  RideTemplateDto,
  RideTemplateRequest,
  RouteRetouchResponse,
  RetouchedRouteDto,
} from '../src/api/dto'
import { encode2 } from '../src/lib/polyline'
import { apiPost, type AuthResponse } from './support/api'
import { signIn } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { newRide } from './support/rides'
import {
  MOVE_END_OFFER,
  editRidePath,
  menuTeam,
  pickerRoutes,
  startPlaceOf,
  stubDepartureWeather,
} from './support/rideRouteMenu'
import { stubBasemap, stubElevation, stubRouter, windingTrack } from './support/routes'
import { hydrated } from './support/ui'

/**
 * The scroll and the focus of the ride sheet (« la feuille de sortie ») and of the screens around
 * it: after each action, once the page has settled (scroll position and height unchanged for
 * 300 ms), the page must not have jumped, the focus must be where a person would look for it, and
 * what the action showed must be in view. Every step also holds the global rules: no sideways
 * scroll, no block (an `overflow: hidden` Paper) scrolled by a focus, and a focus that moved lies
 * in the viewport. The failures of a test are gathered and reported together at its end.
 *
 * Tolerances: 4 px for « did not move » (sub-pixel rounding, the header), 8 px for an element that
 * the browser's scroll anchoring may move by a line. `REVEAL_TOP` is 72: the AppShell header (56
 * or 60) plus air; a revealed element lies in [56, innerHeight - 16].
 */

test.setTimeout(300_000)

const FLAG = 'pedalons-ride-sheet'
const main = (page: Page) => page.getByRole('main')
type Auth = Parameters<typeof signIn>[1]

const TRACK = windingTrack(120)
const [END_LAT, END_LON] = TRACK[TRACK.length - 1]

/** The header of the page: a revealed or focused element must lie under it. */
const HEADER = 56
const NEAR = 4
const ANCHORED = 8

/* ------------------------------------------------------------------------------------------ */
/* The recorder                                                                                */
/* ------------------------------------------------------------------------------------------ */

interface Box {
  top: number
  bottom: number
}

interface Probe {
  y: number
  x: number
  h: number
  scrollWidth: number
  innerWidth: number
  innerHeight: number
  /** Blocks (the sheet's Papers) scrolled by something: should be none. */
  blocksScrolled: string[]
  activeId: string
  activeTestId: string
  activeLabel: string
  activeBox: Box | null
  url: string
}

async function probe(page: Page): Promise<Probe> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    const none = !el || el === document.body
    const r = none ? null : el.getBoundingClientRect()
    return {
      y: Math.round(window.scrollY),
      x: Math.round(window.scrollX),
      h: document.documentElement.scrollHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      blocksScrolled: [...document.querySelectorAll<HTMLElement>('[data-testid^="sheet-block-"]')]
        .filter((b) => b.scrollLeft !== 0 || b.scrollTop !== 0)
        .map((b) => b.dataset.testid ?? ''),
      activeId: none ? '' : el.id,
      activeTestId: none ? '' : (el.dataset.testid ?? ''),
      activeLabel: none ? '' : (el.getAttribute('aria-label') ?? el.textContent ?? '').trim(),
      activeBox: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom) } : null,
      url: location.pathname + location.search,
    }
  })
}

/** Where an element lies in the viewport now (its first match), or null when it is not there. */
async function boxOf(loc: Locator): Promise<Box | null> {
  if ((await loc.count()) === 0) return null
  return loc.first().evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { top: Math.round(r.top), bottom: Math.round(r.bottom) }
  })
}

async function boxOrFail(loc: Locator): Promise<Box> {
  const box = await boxOf(loc)
  expect(box, `${loc} is on the page`).not.toBeNull()
  return box!
}

/** Wholly inside the viewport, under the header. */
async function expectInView(page: Page, box: Box | null, what: string) {
  expect(box, `${what} is on the page`).not.toBeNull()
  const ih = page.viewportSize()?.height ?? 0
  expect(box!.top, `${what}: top under the header`).toBeGreaterThanOrEqual(HEADER)
  expect(box!.bottom, `${what}: bottom above the viewport's bottom`).toBeLessThanOrEqual(ih)
}

async function expectSomeInView(page: Page, box: Box | null, what: string) {
  expect(box, `${what} is on the page`).not.toBeNull()
  const ih = page.viewportSize()?.height ?? 0
  expect(box!.bottom, `${what}: not above the viewport`).toBeGreaterThan(HEADER)
  expect(box!.top, `${what}: not below the viewport`).toBeLessThan(ih)
}

const near = (a: number, b: number, tolerance: number, what: string) =>
  expect(Math.abs(a - b), `${what}: ${a} vs ${b} (±${tolerance})`).toBeLessThanOrEqual(tolerance)

/**
 * Polls until the page is quiet: scroll position and document height unchanged for 300 ms, measured
 * in the page itself, frame by frame (a smooth scroll of 300 ms is then over).
 */
async function settle(page: Page) {
  try {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const read = () =>
            `${Math.round(window.scrollY)}|${document.documentElement.scrollHeight}`
          let last = read()
          let since = performance.now()
          const begun = since
          const tick = () => {
            const now = performance.now()
            const state = read()
            if (state !== last) {
              last = state
              since = now
            }
            if (now - since >= 300 || now - begun > 6_000) resolve()
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        })
    )
  } catch {
    // The page navigated meanwhile: whatever comes next waits for its own readiness
  }
}

/** What a check sees. */
interface Measure<C> {
  page: Page
  before: Probe
  after: Probe
  /** window.scrollY after minus before. */
  dY: number
  actedAfter: Box | null
  appearedAfter: Box | null
  cap: C
}

interface StepOptions<C> {
  /** What the person acts on: centered first unless `keepScroll`. */
  acted?: Locator
  /** What shows or changes as a result. */
  appeared?: () => Locator
  pre?: () => Promise<void>
  keepScroll?: boolean
  /** Read right before the action (after the centering), handed to the check. */
  capture?: () => Promise<C>
  check?: (m: Measure<C>) => Promise<void>
  /** The action moves the focus: it must end up inside the viewport. */
  focusMoves?: boolean
  /** The page must not have moved. */
  still?: boolean
}

class Recorder {
  failures: string[] = []
  log: string[] = []
  n = 0
  constructor(
    readonly page: Page,
    readonly project: string
  ) {}

  /** Puts `loc` in the middle of the viewport (what a person scrolled to it would have). */
  async center(loc: Locator) {
    await loc.first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await settle(this.page)
  }

  async scrollToFraction(fraction: number) {
    await this.page.evaluate((f) => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo(0, Math.round(max * f))
    }, fraction)
    await settle(this.page)
  }

  async scrollToY(y: number) {
    await this.page.evaluate((top) => window.scrollTo(0, top), y)
    await settle(this.page)
  }

  private fail(action: string, e: unknown) {
    const message = String((e as Error)?.message ?? e).split('\n')[0]
    this.failures.push(`${this.n}. ${action}: ${message}`)
  }

  async step<C = undefined>(action: string, opts: StepOptions<C>, fn: () => Promise<unknown>) {
    const { page } = this
    this.n += 1
    if (opts.pre) await opts.pre()
    if (opts.acted && !opts.keepScroll && (await opts.acted.count()) > 0) {
      await this.center(opts.acted)
    }
    await settle(page)
    const before = await probe(page)
    const cap = (await opts.capture?.()) as C
    await fn()
    await settle(page)
    const after = await probe(page)
    const m: Measure<C> = {
      page,
      before,
      after,
      dY: after.y - before.y,
      actedAfter: opts.acted ? await boxOf(opts.acted) : null,
      appearedAfter: opts.appeared ? await boxOf(opts.appeared()) : null,
      cap,
    }
    this.log.push(
      `${this.n}. ${action} | y ${before.y}->${after.y} (d ${m.dY}) | focus ${
        after.activeId || after.activeTestId || '-'
      } | ${after.url}`
    )
    const rules: [string, () => void][] = [
      ['no sideways scroll', () => expect(after.x).toBe(0)],
      [
        'document not wider than the window',
        () => expect(after.scrollWidth).toBeLessThanOrEqual(after.innerWidth),
      ],
      ['no block scrolled by a focus', () => expect(after.blocksScrolled).toEqual([])],
    ]
    if (opts.focusMoves) {
      rules.push([
        'the focus is in view',
        () => {
          expect(after.activeBox, 'something has the focus').not.toBeNull()
          expect(after.activeBox!.top).toBeGreaterThanOrEqual(HEADER)
          expect(after.activeBox!.bottom).toBeLessThanOrEqual(after.innerHeight)
        },
      ])
    }
    if (opts.still) rules.push(['the page did not move', () => near(after.y, before.y, NEAR, 'y')])
    for (const [name, rule] of rules) {
      try {
        rule()
      } catch (e) {
        this.fail(`${action} [${name}]`, e)
      }
    }
    if (opts.check) {
      try {
        await opts.check(m)
      } catch (e) {
        this.fail(action, e)
      }
    }
  }

  /** Called at the end of a test, whatever happened: the walk, then every failure at once. */
  async flush(testInfo: TestInfo) {
    const text = `\n=== scroll [${this.project}] ${testInfo.title}\n${this.log.join('\n')}\n${
      this.failures.length ? `FAILURES\n${this.failures.join('\n')}\n` : ''
    }`
    console.log(text)
    await testInfo.attach('scroll-walk.txt', { body: text, contentType: 'text/plain' })
  }

  verify() {
    expect(this.failures, 'the scroll and the focus of every action').toEqual([])
  }
}

async function recorder(page: Page, testInfo: TestInfo) {
  page.setDefaultTimeout(10_000)
  return new Recorder(page, testInfo.project.name)
}

/* ------------------------------------------------------------------------------------------ */
/* Data and stubs                                                                              */
/* ------------------------------------------------------------------------------------------ */

const finishPlaceAt = (admin: AuthResponse, teamSlug: string, label: string, dLat = 0) =>
  apiPost<PlaceDetailDto>(admin, `/api/teams/${teamSlug}/places`, {
    name: unique(label),
    address: '2 rue du Café, Chartres',
    startPlace: false,
    endPlace: true,
    geometry: { type: 'Point', coordinates: [END_LON, END_LAT + dLat] },
  } satisfies PlaceRequest)

function candidate(kind: 'MOVE_END' | 'SHORTEN', end: [number, number]): RetouchedRouteDto {
  const line = [...TRACK.map(([lat, lon]) => [lon, lat]), end]
  const lons = line.map((c) => c[0])
  const lats = line.map((c) => c[1])
  return {
    polyline: encode2(line),
    distanceM: kind === 'MOVE_END' ? 8_100 : 5_000,
    ascentM: 40,
    descentM: 40,
    kind,
    variant: 'BEST',
    keptShare: 0.9,
    unmatchedM: 0,
    endSnapM: 20,
    changed: {
      fromM: 5_900,
      toM: 5_900,
      newM: 2_200,
      startIndex: 118,
      endIndex: 120,
      teamShare: 0,
      unpavedShare: 0,
      crossings: 0,
    },
    bounds: {
      minLon: Math.min(...lons),
      maxLon: Math.max(...lons),
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
    },
  }
}

/** The retouch of any route: an offer that resizes and moves the finish, one proposal of each kind. */
async function stubEngine(page: Page, end: [number, number]) {
  await page.route('**/api/teams/*/routes/*/retouch', async (route) => {
    const request = route.request()
    if (request.method() === 'GET') {
      await route.fulfill({
        json: {
          ...MOVE_END_OFFER(),
          originalDistanceM: 12_000,
          minDistanceKm: 5,
          minChangeKm: 1,
        },
      })
      return
    }
    const body = request.postDataJSON() as { end?: unknown } | undefined
    const moves = !!body?.end
    const response: RouteRetouchResponse = {
      operation: moves ? 'MOVE_END' : 'RESIZE',
      originalDistanceM: 12_000,
      originalAscentM: 60,
      originalDescentM: 60,
      targetDistanceM: moves ? undefined : 5_000,
      candidates: [candidate(moves ? 'MOVE_END' : 'SHORTEN', end)],
    }
    await route.fulfill({ json: response })
  })
}

async function commonStubs(page: Page, end?: [number, number]) {
  await stubBasemap(page)
  await stubDepartureWeather(page, 'NOT_YET_AVAILABLE')
  await stubElevation(page)
  await stubRouter(page)
  if (end) await stubEngine(page, end)
}

const chip = (page: Page, testId: string) =>
  page.getByTestId(testId).locator('xpath=following-sibling::label')

/** A team and a published ride with five groups: A and B on one route, C on another, D and E bare. */
async function longRide(label: string) {
  const { admin, team, organizer } = await menuTeam(label)
  const start = await startPlaceOf(admin, team.slug)
  const near = await finishPlaceAt(admin, team.slug, 'Café de la Gare')
  const far = await finishPlaceAt(admin, team.slug, 'Café du Port', 0.02)
  const routes = await pickerRoutes(organizer, team.slug)
  const names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].map((n) => unique(n))
  // Past rides that finished at the two places: they become the finish shortcuts
  for (const [place, days] of [
    [near, 20],
    [far, 10],
  ] as const) {
    await newRide(organizer, team.slug, unique('Sortie passée'), {
      dateTime: wallTimeOf(Date.now() - days * 24 * 3600 * 1000),
      startPlaceId: start.id,
      endPlaceId: place.id,
    })
  }
  const ride = await newRide(organizer, team.slug, unique('Sortie longue'), {
    startPlaceId: start.id,
    endPlaceId: far.id,
    groups: [
      { name: names[0], routeSlug: routes.road.slug },
      { name: names[1], routeSlug: routes.road.slug },
      { name: names[2], routeSlug: routes.gravel.slug },
      { name: names[3] },
      { name: names[4] },
    ],
  })
  return { admin, team, organizer, start, near, far, routes, names, ride }
}

async function openEdit(
  rec: Recorder,
  context: BrowserContext,
  organizer: Auth,
  teamSlug: string,
  rideSlug: string
) {
  const page = rec.page
  await context.addInitScript((key) => localStorage.setItem(key, '1'), FLAG)
  await signIn(context, organizer)
  await rec.step(
    'open the edit page (goto)',
    { appeared: () => page.getByTestId('sheet-add-group') },
    async () => {
      await page.goto(editRidePath(teamSlug, rideSlug))
      const add = page.getByTestId('sheet-add-group')
      await expect(add).toBeVisible()
      await hydrated(add)
      await expect(page.getByTestId('sheet-group-4')).toBeVisible()
    }
  )
}

/* ------------------------------------------------------------------------------------------ */
/* 1. The base screen, to the sheet, the first draft                                           */
/* ------------------------------------------------------------------------------------------ */

async function baseTeam(label: string) {
  const { admin, team, organizer } = await menuTeam(label)
  const start = await startPlaceOf(admin, team.slug)
  const routes = await pickerRoutes(organizer, team.slug)
  const DAY = 24 * 3600 * 1000
  const templateName = unique('Sortie du dimanche')
  await apiPost<RideTemplateDto>(organizer, `/api/teams/${team.slug}/ride-templates`, {
    name: templateName,
    markdown: '',
    visibility: 'TEAM',
    status: 'PUBLISHED',
    nextNumber: 12,
    groups: [
      { name: unique('Rapides') },
      { name: unique('Tranquilles') },
      { name: unique('Cool') },
    ],
  } satisfies RideTemplateRequest)
  // Seven recent rides: two pages of five. The most recent one has five groups on routes.
  const longName = unique('Sortie longue refaite')
  await newRide(organizer, team.slug, longName, {
    dateTime: wallTimeOf(Date.now() - DAY),
    startPlaceId: start.id,
    groups: [
      { name: unique('Alpha'), routeSlug: routes.road.slug },
      { name: unique('Bravo'), routeSlug: routes.road.slug },
      { name: unique('Charlie'), routeSlug: routes.gravel.slug },
      { name: unique('Delta') },
      { name: unique('Echo') },
    ],
  })
  for (let i = 2; i <= 7; i++) {
    await newRide(organizer, team.slug, unique(`Sortie passée ${i}`), {
      dateTime: wallTimeOf(Date.now() - i * DAY),
      startPlaceId: start.id,
    })
  }
  return { team, organizer, templateName, longName }
}

async function openBase(rec: Recorder, context: BrowserContext, organizer: Auth, teamSlug: string) {
  const page = rec.page
  await context.addInitScript((key) => localStorage.setItem(key, '1'), FLAG)
  await signIn(context, organizer)
  await commonStubs(page)
  await rec.step(
    'base screen (goto)',
    { appeared: () => page.getByTestId('base-screen') },
    async () => {
      await page.goto(`/equipes/${teamSlug}/sorties/nouvelle`)
      await expect(main(page).getByRole('button', { name: 'Continuer' })).toBeVisible()
      await hydrated(main(page).getByRole('button', { name: 'Continuer' }))
    }
  )
}

const viewportH = (page: Page) => page.viewportSize()?.height ?? 0
const lineOf = (page: Page, i: number) => page.getByTestId(`sheet-group-${i}`)
const editId = (i: number) => `sheet-group-${i}-edit-button`

/** « Continuer » lands on the top of the sheet, however the base screen was scrolled. */
async function expectAtTop(m: Measure<unknown>) {
  expect(m.after.y, 'scrollY once the sheet has rendered').toBeLessThanOrEqual(1)
  expect(m.after.x).toBe(0)
}

/** The base screen's list of recent rides: its heading lands under the header after a page change. */
async function expectRecentHeadingAtTop(page: Page) {
  const heading = await boxOrFail(page.getByTestId('ride-base-recent').getByRole('heading').first())
  expect(heading.top, 'heading under the header').toBeGreaterThanOrEqual(HEADER)
  expect(heading.top, 'heading near the top').toBeLessThanOrEqual(100)
}

/**
 * A group added: its « Nom du groupe » has the focus and is in view; its line is in view too,
 * unless the block is taller than the screen (then the field the focus is on wins).
 */
async function expectLineIfItFits(page: Page, i: number, name: Box) {
  const line = await boxOrFail(lineOf(page, i))
  const band = viewportH(page) - 16 - (HEADER + 16)
  if (name.bottom - line.top <= band) expect(line.top).toBeGreaterThanOrEqual(HEADER)
}

/** « Modifier le groupe »: the focus stays on the button (a disclosure), the fields appear in view. */
async function openGroup(rec: Recorder, i: number, label: string, atBottom = false) {
  const { page } = rec
  const edit = page.getByTestId(`sheet-group-${i}-edit`)
  const name = page.locator(`#sheet-group-${i}-name`)
  await rec.step(
    label,
    {
      acted: edit,
      appeared: () => name,
      keepScroll: atBottom,
      // The line is in the bottom quarter of the viewport: the fields open below the screen
      pre: atBottom
        ? async () => {
            await edit.evaluate((el) =>
              window.scrollBy(0, el.getBoundingClientRect().top - 0.85 * window.innerHeight)
            )
            await settle(page)
          }
        : undefined,
    },
    () => edit.click()
  )
}

async function checkOpened(rec: Recorder, i: number, before: number | null) {
  const { page } = rec
  const p = await probe(page)
  expect(p.activeId, 'the focus stays on the disclosure button').toBe(editId(i))
  const name = await boxOrFail(page.locator(`#sheet-group-${i}-name`))
  expect(name.bottom, 'the name field is in view').toBeLessThanOrEqual(viewportH(page) - 16)
  expect(name.top).toBeGreaterThanOrEqual(HEADER)
  if (before !== null) expect(p.y, 'opening never scrolls up').toBeGreaterThanOrEqual(before - NEAR)
}

/** « Terminé »: the focus goes back to « Modifier le groupe », the line is minimally in view. */
function doneOf(i: number) {
  return {
    capture: async (page: Page) => {
      const line = await boxOrFail(lineOf(page, i))
      return {
        top: line.top,
        inView: line.top >= HEADER && line.bottom <= viewportH(page),
      }
    },
    check: async (page: Page, m: Measure<{ top: number; inView: boolean }>) => {
      expect(m.after.activeId, 'the focus is on « Modifier le groupe »').toBe(editId(i))
      const line = await boxOrFail(lineOf(page, i))
      if (m.cap.inView) near(line.top, m.cap.top, NEAR, 'the line did not move')
      else {
        expect(line.top, 'the line is aligned under the header').toBeGreaterThanOrEqual(68)
        expect(line.top).toBeLessThanOrEqual(80)
      }
      const edit = await boxOrFail(page.locator(`#${editId(i)}`))
      expect(edit.top, 'never centred: not the middle of the screen').toBeGreaterThanOrEqual(HEADER)
      expect(edit.bottom).toBeLessThanOrEqual(viewportH(page) - 16)
    },
  }
}

async function doneStep(rec: Recorder, i: number, label: string) {
  const { page } = rec
  const done = doneOf(i)
  const button = page.getByTestId(`sheet-group-${i}-done`)
  await rec.step(
    label,
    {
      acted: button,
      focusMoves: true,
      capture: () => done.capture(page),
      check: (m) => done.check(page, m),
    },
    () => button.click()
  )
}

/** The block that holds the focused element. */
async function activeBlockBox(page: Page): Promise<Box | null> {
  return page.evaluate(() => {
    const r = document.activeElement
      ?.closest('[data-testid^="sheet-block-"]')
      ?.getBoundingClientRect()
    return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom) } : null
  })
}

/** The block of a group: its first group's index is the test id's number. */
async function blockTopOf(page: Page, first: number) {
  return (await boxOrFail(page.getByTestId(`sheet-block-${first}`))).top
}

test.describe('scroll: the base screen to the sheet', () => {
  test('from a recent ride: choices, pagination, Continuer, name, first draft, address', async ({
    context,
    page,
  }, testInfo) => {
    const rec = await recorder(page, testInfo)
    const { team, organizer, templateName, longName } = await baseTeam('base récente')
    await openBase(rec, context, organizer, team.slug)
    try {
      const templateRadio = main(page).getByRole('radio').filter({ hasText: templateName })
      const recentRows = page.getByTestId('ride-base-recent').getByRole('radio')
      const longRadio = main(page).getByRole('radio', { name: `${longName} ·` })
      const cont = main(page).getByRole('button', { name: 'Continuer' })

      await rec.step(
        'base: choose the template (radio card)',
        { acted: templateRadio, still: true },
        () => templateRadio.click()
      )
      await rec.step(
        'base: choose a recent ride (4th of the page)',
        { acted: recentRows.nth(3), still: true },
        () => recentRows.nth(3).click()
      )
      const next = page.getByRole('button', { name: 'Page suivante' })
      await rec.step(
        'base: recent rides, next page',
        { acted: next, check: () => expectRecentHeadingAtTop(page) },
        () => next.click()
      )
      const prev = page.getByRole('button', { name: 'Page précédente' })
      await rec.step(
        'base: recent rides, previous page',
        { acted: prev, check: () => expectRecentHeadingAtTop(page) },
        () => prev.click()
      )
      const blank = main(page).getByText('Sortie vierge').first()
      await rec.step('base: choose blank', { acted: blank, still: true }, () => blank.click())
      await rec.step('base: choose the long recent ride', { acted: longRadio, still: true }, () =>
        longRadio.click()
      )

      // From the bottom of the page: where Continuer is
      await rec.step(
        'base: Continuer (recent ride, 5 groups) -> the sheet at the top',
        { acted: cont, check: expectAtTop },
        async () => {
          await cont.click()
          await expect(page.getByTestId('sheet-add-group')).toBeVisible()
          await hydrated(page.getByTestId('sheet-add-group'))
        }
      )

      const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
      const name = unique('Sortie de la feuille')
      await rec.step('sheet: type the name (fill)', { acted: title, still: true }, () =>
        title.fill(name)
      )
      await rec.step(
        'sheet: leave the name field with the page scrolled to 50% (first draft POST, address change)',
        {
          acted: title,
          keepScroll: true,
          pre: () => rec.scrollToFraction(0.5),
          // Visual stability: the content below the name does not move on the screen
          capture: async () => (await boxOrFail(page.getByTestId('sheet-add-group'))).top,
          check: async (m) => {
            near(
              (await boxOrFail(page.getByTestId('sheet-add-group'))).top,
              m.cap,
              NEAR,
              '« Ajouter un groupe » did not move on the screen'
            )
            expect(m.after.url).toMatch(/\/sorties\/[^/]+\/modifier$/)
          },
        },
        async () => {
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
          await expect(page).toHaveURL(/\/sorties\/[^/]+\/modifier$/, { timeout: 15_000 })
        }
      )
      const footer = page.getByTestId('sheet-footer-state')
      await rec.step(
        'sheet: change the name again (autosave PUT after the pause)',
        { acted: title },
        async () => {
          await title.fill(`${name} bis`)
          await expect(footer).toContainText('attente')
          await expect(footer).toContainText('Enregistré à', { timeout: 20_000 })
        }
      )
      const edit = page.getByRole('button', { name: "Modifier l'URL" })
      const slugField = page.locator('input:focus')
      const save = page.getByRole('button', { name: 'Enregistrer', exact: true })
      await rec.step(
        'sheet: « Modifier l’URL » (the address field opens, autofocus)',
        { acted: edit, still: true },
        async () => {
          await edit.click()
          await expect(slugField).toBeVisible()
        }
      )
      const newSlug = unique('adresse')
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '')
      await rec.step('sheet: type the new address', { keepScroll: true, still: true }, () =>
        slugField.fill(newSlug)
      )
      await rec.step(
        'sheet: save the new address (flush, slug PUT, address change)',
        { acted: save.first() },
        async () => {
          await save.first().click()
          await expect(page).toHaveURL(new RegExp(`/sorties/${newSlug}/modifier$`), {
            timeout: 15_000,
          })
        }
      )
      // The draft now exists: the footer shows autosave states; change a group name from mid-page
      await openGroup(rec, 2, 'draft: open group 3 (« Modifier le groupe »)')
      await checkOpened(rec, 2, null)
      const g2name = page.locator('#sheet-group-2-name')
      await rec.step(
        'draft: rename group 3 (autosave, footer states)',
        { acted: g2name, still: true },
        async () => {
          await g2name.fill(unique('Renommé'))
          await expect(footer).toContainText('attente')
          await expect(footer).toContainText('Enregistré à', { timeout: 20_000 })
        }
      )
      rec.verify()
    } finally {
      await rec.flush(testInfo)
    }
  })

  test('blank: Continuer from the bottom of the base screen, name, first draft, a group added', async ({
    context,
    page,
  }, testInfo) => {
    const rec = await recorder(page, testInfo)
    const { team, organizer } = await baseTeam('base vierge')
    await openBase(rec, context, organizer, team.slug)
    try {
      const blank = main(page).getByText('Sortie vierge').first()
      await rec.step('base: choose blank', { acted: blank, still: true }, () => blank.click())
      const cont = main(page).getByRole('button', { name: 'Continuer' })
      await rec.step(
        'base: Continuer (blank) -> the sheet at the top',
        { acted: cont, check: expectAtTop },
        async () => {
          await cont.click()
          await expect(page.getByTestId('sheet-add-group')).toBeVisible()
          await hydrated(page.getByTestId('sheet-add-group'))
        }
      )
      const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
      await rec.step('sheet: type the name', { acted: title, still: true }, () =>
        title.fill(unique('Sortie vierge'))
      )
      await rec.step(
        'sheet: leave the name field at the top (first draft POST, address change)',
        { acted: title, still: true },
        async () => {
          await title.blur()
          await expect(page).toHaveURL(/\/sorties\/[^/]+\/modifier$/, { timeout: 15_000 })
        }
      )
      const add = page.getByTestId('sheet-add-group')
      await rec.step(
        'draft: add a group',
        {
          acted: add,
          focusMoves: true,
          check: async (m) => {
            expect(m.after.activeId, "the new group's « Nom du groupe » has the focus").toBe(
              'sheet-group-1-name'
            )
            const name = await boxOrFail(page.locator('#sheet-group-1-name'))
            expect(name.bottom).toBeLessThanOrEqual(viewportH(page) - 16)
            await expectLineIfItFits(page, 1, name)
            expect(m.after.y, 'the page does not jump to the top').toBeGreaterThanOrEqual(
              m.before.y - NEAR
            )
          },
        },
        () => add.click()
      )
      rec.verify()
    } finally {
      await rec.flush(testInfo)
    }
  })

  test('from the template: Continuer, « Changer de base », Continuer again (warm cache)', async ({
    context,
    page,
  }, testInfo) => {
    const rec = await recorder(page, testInfo)
    const { team, organizer, templateName } = await baseTeam('base modèle')
    await openBase(rec, context, organizer, team.slug)
    try {
      const templateRadio = main(page).getByRole('radio').filter({ hasText: templateName })
      await rec.step('base: choose the template', { acted: templateRadio, still: true }, () =>
        templateRadio.click()
      )
      const cont = main(page).getByRole('button', { name: 'Continuer' })
      await rec.step(
        'base: Continuer (template, 3 groups) -> the sheet at the top',
        { acted: cont, check: expectAtTop },
        async () => {
          await cont.click()
          await expect(page.getByTestId('sheet-add-group')).toBeVisible()
          await hydrated(page.getByTestId('sheet-add-group'))
        }
      )
      // « Changer de base » is a PUSH on the same path: the base screen starts at the top
      const change = main(page).getByRole('link', { name: 'Changer de base' })
      await rec.step(
        'sheet scrolled down: « Changer de base » -> the base screen at the top',
        {
          acted: change,
          keepScroll: true,
          pre: () => rec.scrollToY(300),
          check: expectAtTop,
        },
        async () => {
          await change.click()
          await expect(main(page).getByRole('button', { name: 'Continuer' })).toBeVisible()
          await hydrated(main(page).getByRole('button', { name: 'Continuer' }))
        }
      )
      // The lists are in the cache now: no loading page collapses the document on the way
      await rec.step('base again: choose the template', { acted: templateRadio, still: true }, () =>
        templateRadio.click()
      )
      await rec.step(
        'base again, scrolled down: Continuer (warm cache) -> the sheet at the top',
        {
          acted: cont,
          keepScroll: true,
          pre: () => rec.scrollToY(400),
          check: expectAtTop,
        },
        async () => {
          await cont.click()
          await expect(page.getByTestId('sheet-add-group')).toBeVisible()
          await hydrated(page.getByTestId('sheet-add-group'))
        }
      )
      rec.verify()
    } finally {
      await rec.flush(testInfo)
    }
  })
})

/* ------------------------------------------------------------------------------------------ */
/* 2. The edit page: groups, panel, answers, finish, publish, switching                        */
/* ------------------------------------------------------------------------------------------ */

const FAR_END = (far: PlaceDetailDto): [number, number] => {
  const [lon, lat] = far.geometry?.coordinates ?? []
  return [lon!, lat!]
}

async function openLong(rec: Recorder, context: BrowserContext, label: string) {
  const data = await longRide(label)
  await commonStubs(rec.page, FAR_END(data.far))
  await openEdit(rec, context, data.organizer, data.team.slug, data.ride.slug)
  return data
}

const arrow = (page: Page, dir: 'up' | 'down') => page.locator(`[id$="-move-${dir}"]`)
const panelOf = (page: Page) => page.locator('.mantine-Drawer-content')

test.describe('scroll: the edit page', () => {
  test('groups: open and close, rename, move through blocks, add, remove', async ({
    context,
    page,
  }, testInfo) => {
    const rec = await recorder(page, testInfo)
    await openLong(rec, context, 'groupes')
    try {
      const edit3 = page.getByTestId('sheet-group-3-edit')
      const fields3 = page.locator('#sheet-group-3-name')
      let y = 0
      await rec.step(
        '« Modifier le groupe » (group 4 of 5, in the bottom quarter of the screen)',
        {
          acted: edit3,
          appeared: () => fields3,
          keepScroll: true,
          pre: async () => {
            await edit3.evaluate((el) =>
              window.scrollBy(0, el.getBoundingClientRect().top - 0.85 * window.innerHeight)
            )
            await settle(page)
          },
          capture: async () => {
            y = (await probe(page)).y
          },
          check: async () => {
            const p = await probe(page)
            expect(p.activeId, 'the focus stays on the disclosure button').toBe(editId(3))
            const name = await boxOrFail(fields3)
            expect(name.bottom, 'the name field is in view').toBeLessThanOrEqual(
              viewportH(page) - 16
            )
            expect(p.y, 'opening never scrolls up').toBeGreaterThanOrEqual(y - NEAR)
          },
        },
        () => edit3.click()
      )
      await rec.step('type in « Nom du groupe »', { acted: fields3, still: true }, () =>
        fields3.fill(unique('Delta renommé'))
      )
      await doneStep(rec, 3, '« Terminé »')

      // Move the group through the blocks: up twice (crosses a one-group block, then a two-group one)
      await openGroup(rec, 3, 'reopen group 4')
      // [direction pressed, index the group lands on, arrow that has the focus then]
      const moves = [
        ['up', 2, 'up', 'move up (crosses the block of group 3)'],
        ['up', 0, 'down', 'move up again (crosses the block of groups 1-2; no further up)'],
        ['down', 2, 'down', 'move down (arrow)'],
        ['down', 3, 'down', 'move down again'],
        ['down', 4, 'up', 'move down once more (back to the end; no further down)'],
      ] as const
      for (const [dir, landed, again, label] of moves) {
        await rec.step(
          label,
          {
            acted: arrow(page, dir),
            focusMoves: true,
            capture: async () => (await boxOrFail(arrow(page, dir))).top,
            check: async (m) => {
              expect(m.after.activeId, 'the focus is on the arrow that can still move').toBe(
                `sheet-group-${landed}-move-${again}`
              )
              const now = await boxOrFail(page.locator(`#${m.after.activeId}`))
              near(now.top, m.cap, NEAR, 'the arrow stays at the same screen height')
              await expectInView(page, now, 'the arrow')
            },
          },
          () => arrow(page, dir).click()
        )
      }
      await doneStep(rec, 4, '« Terminé » (panel opened by the move)')

      // Add
      const add = page.getByTestId('sheet-add-group')
      await rec.step(
        'add a group (centered on « Ajouter un groupe »)',
        {
          acted: add,
          focusMoves: true,
          check: async (m) => {
            expect(m.after.activeId, "the new group's « Nom du groupe » has the focus").toBe(
              'sheet-group-5-name'
            )
            const name = await boxOrFail(page.locator('#sheet-group-5-name'))
            expect(name.bottom).toBeLessThanOrEqual(viewportH(page) - 16)
            await expectLineIfItFits(page, 5, name)
            expect(m.after.y, 'the page does not jump to the top').toBeGreaterThanOrEqual(
              m.before.y - NEAR
            )
          },
        },
        () => add.click()
      )
      const newName = page.locator('#sheet-group-5-name')
      await rec.step('name the new group', { acted: newName, still: true }, () =>
        newName.fill(unique('Foxtrot'))
      )
      await doneStep(rec, 5, '« Terminé » on the new group')

      // Remove the last group: the one before takes the focus
      const edit5 = page.getByTestId('sheet-group-5-edit')
      await openGroup(rec, 5, 'open the new group again')
      void edit5
      const remove = page.getByTestId('sheet-group-5-remove')
      await rec.step(
        '« Retirer le groupe » (confirm dialog opens in view)',
        {
          acted: remove,
          still: true,
          check: async () => {
            const dialog = await boxOrFail(page.getByRole('dialog'))
            await expectInView(page, dialog, 'the dialog')
          },
        },
        () => remove.click()
      )
      const confirm = page.getByRole('dialog').getByRole('button', { name: 'Retirer le groupe' })
      await rec.step(
        'confirm the removal of the last group (dialog closes, group goes)',
        {
          acted: confirm,
          keepScroll: true,
          focusMoves: true,
          check: async (m) => {
            expect(m.after.activeId, "the previous group's « Modifier le groupe »").toBe(editId(4))
          },
        },
        () => confirm.click()
      )
      // Remove a group in the middle
      await openGroup(rec, 1, 'open group 2')
      const remove1 = page.getByTestId('sheet-group-1-remove')
      await rec.step('« Retirer le groupe » on group 2', { acted: remove1, still: true }, () =>
        remove1.click()
      )
      await rec.step(
        'confirm the removal of group 2 (blocks renumber): no jump to the far end',
        {
          acted: confirm,
          keepScroll: true,
          focusMoves: true,
          check: async (m) => {
            expect(m.dY, 'never moves down to « Ajouter un groupe »').toBeLessThanOrEqual(NEAR)
            expect(m.after.activeId, 'the neighbour that took its place').toBe(editId(1))
          },
        },
        () => confirm.click()
      )
      rec.verify()
    } finally {
      await rec.flush(testInfo)
    }
  })

  test('routes: panel, choosing, « Le même que », variant, « Changer pour les N groupes », closing', async ({
    context,
    page,
  }, testInfo) => {
    const rec = await recorder(page, testInfo)
    const { routes, names } = await openLong(rec, context, 'parcours')
    try {
      // The variant answer on the last, bare group
      await hydrated(page.getByTestId('sheet-answer-4-variant-0-5'))
      const five = chip(page, 'sheet-answer-4-variant-0-5')
      await rec.step(
        'answers: a distance chip (one retouch proposal)',
        {
          acted: five,
          still: true,
          check: async () => {
            const proposal = await boxOrFail(page.getByTestId('sheet-answer-4-variant-proposal'))
            await expectInView(page, proposal, 'the proposal')
          },
        },
        () => five.click()
      )
      const use = page.getByTestId('sheet-answer-4-variant-use')
      await rec.step(
        '« Utiliser cette variante » (route created, answers turn into a route)',
        {
          acted: use,
          capture: () => blockTopOf(page, 4),
          check: async (m) =>
            // Scroll anchoring may move the page by the lines that grew above: the block holds
            near(
              await blockTopOf(page, 4),
              m.cap,
              ANCHORED,
              'the block did not move on the screen'
            ),
        },
        async () => {
          await use.click()
          await expect(page.getByTestId('sheet-route-4-lineage')).toBeVisible({ timeout: 15_000 })
        }
      )

      // « Le même que … » on group 4: it joins a block, the page follows it
      const same = page.getByTestId('sheet-answers-3').locator('[data-testid*="-same-"]').first()
      await rec.step(
        '« Le même que … » (group 4 joins a block)',
        {
          acted: same,
          focusMoves: true,
          check: async (m) => {
            expect(m.after.activeId).toMatch(/^sheet-group-\d+-edit-button$/)
            expect(m.after.activeLabel, "the moved group's button").toContain(names[3])
            const index = m.after.activeId.match(/\d+/)![0]
            await expectInView(page, await boxOf(lineOf(page, Number(index))), 'the moved group')
          },
        },
        () => same.click()
      )

      // The panel: from « Changer pour les N groupes »
      const change0 = page.getByTestId('sheet-route-0-change')
      const openPanel = (label: string) =>
        rec.step(
          label,
          { acted: change0, appeared: () => panelOf(page), still: true },
          async () => {
            await change0.click()
            await expect(panelOf(page)).toBeVisible()
          }
        )
      await openPanel('« Changer pour les N groupes » (panel opens)')
      await rec.step('panel: wind filter to « any »', { keepScroll: true, still: true }, () =>
        page.getByTestId('sheet-panel-wind').selectOption('')
      )
      await rec.step(
        'panel: distance chip 40 (empty list)',
        { keepScroll: true, still: true },
        () => chip(page, 'sheet-panel-distance-40').click()
      )
      await rec.step('panel: distance chip « any »', { keepScroll: true, still: true }, () =>
        chip(page, 'sheet-panel-distance-any').click()
      )
      const useMixed = page.getByTestId(`sheet-panel-use-${routes.mixed.slug}`)
      await rec.step(
        'panel: choose a route (panel closes, block takes it)',
        {
          acted: useMixed,
          keepScroll: true,
          focusMoves: true,
          capture: async () => (await boxOrFail(change0)).top,
          check: async (m) => {
            // The block took a new route: the opener is gone, the block's « Changer » has the
            // focus, and stands where the one that opened the panel stood
            expect(m.after.activeTestId).toMatch(/^sheet-route-\d+-change$/)
            near(
              m.after.activeBox!.top,
              m.cap,
              ANCHORED,
              'the new « Changer » stands where the old was'
            )
            await expectSomeInView(page, await activeBlockBox(page), 'the block')
            expect(Math.abs(m.dY), 'no jump').toBeLessThan(300)
          },
        },
        async () => {
          await useMixed.click()
          await expect(panelOf(page)).toBeHidden()
        }
      )
      // Close with Escape: the focus goes back to the opener, nothing moves
      await openPanel('panel: reopen (« Changer pour les N groupes »)')
      await rec.step(
        'panel: close with Escape',
        {
          keepScroll: true,
          still: true,
          check: async (m) => expect(m.after.activeTestId).toBe('sheet-route-0-change'),
        },
        async () => {
          await page.keyboard.press('Escape')
          await expect(panelOf(page)).toBeHidden()
        }
      )
      await openPanel('panel: reopen again')
      await rec.step(
        'panel: close with its X button',
        {
          keepScroll: true,
          still: true,
          check: async (m) => expect(m.after.activeTestId).toBe('sheet-route-0-change'),
        },
        async () => {
          await panelOf(page).locator('button.mantine-Drawer-close').click()
          await expect(panelOf(page)).toBeHidden()
        }
      )

      // « … » → give a group of a block a route of its own
      const more = page.getByTestId('sheet-group-1-more')
      await rec.step(
        'group « … » menu (another route for one group of a block)',
        { acted: more, still: true },
        () => more.click()
      )
      await rec.step(
        'group « … » → « Donner un autre parcours » (panel opens)',
        { keepScroll: true, still: true },
        async () => {
          await page.getByTestId('sheet-group-1-other-route').click()
          await expect(panelOf(page)).toBeVisible()
        }
      )
      const useRoad = page.getByTestId(`sheet-panel-use-${routes.road.slug}`)
      await page.getByTestId('sheet-panel-wind').selectOption('')
      await rec.step(
        'panel (group alone): choose a route',
        {
          acted: useRoad,
          keepScroll: true,
          focusMoves: true,
          check: async (m) => {
            expect(m.after.activeTestId).toMatch(/^sheet-route-\d+-change$/)
            await expectSomeInView(page, await activeBlockBox(page), 'the block')
            // The group moved to the block of its new route: the page follows it, never past it
          },
        },
        async () => {
          await useRoad.click()
          await expect(panelOf(page)).toBeHidden()
        }
      )

      // Remove a route from a block
      const remove0 = page.getByTestId('sheet-route-2-remove')
      await rec.step('remove the route of a block (answers come back)', { acted: remove0 }, () =>
        remove0.click()
      )
      // The panel from « Un autre parcours » on a bare group (answers)
      const otherAns = page.getByTestId(/^sheet-answer-\d+-other$/).first()
      await rec.step(
        'answers: « Un autre parcours » (panel opens)',
        { acted: otherAns, still: true },
        async () => {
          await otherAns.click()
          await expect(panelOf(page)).toBeVisible()
        }
      )
      await rec.step('panel: close with Escape', { keepScroll: true, still: true }, async () => {
        await page.keyboard.press('Escape')
        await expect(panelOf(page)).toBeHidden()
      })
      rec.verify()
    } finally {
      await rec.flush(testInfo)
    }
  })

  test('finish and realign', async ({ context, page }, testInfo) => {
    const rec = await recorder(page, testInfo)
    const { near: nearPlace, far } = await openLong(rec, context, 'arrivée')
    try {
      await rec.step(
        'finish: choose another recent finish (shortcut chip)',
        { acted: chip(page, `sheet-finish-recent-${nearPlace.id}`), still: true },
        () => chip(page, `sheet-finish-recent-${nearPlace.id}`).click()
      )
      await rec.step(
        'finish: « Retour au départ »',
        { acted: chip(page, 'sheet-finish-back'), still: true },
        () => chip(page, 'sheet-finish-back').click()
      )
      await rec.step(
        'finish: the far finish again (routes end away, realign offered)',
        { acted: chip(page, `sheet-finish-recent-${far.id}`), still: true },
        () => chip(page, `sheet-finish-recent-${far.id}`).click()
      )
      const realign = page.getByTestId('sheet-route-0-realign')
      const finishLine = page.getByTestId('sheet-route-0-finish')
      await rec.step(
        '« Recaler l’arrivée » (proposal appears): the finish line stays, the focus follows',
        {
          acted: realign,
          focusMoves: true,
          capture: async () => (await boxOrFail(finishLine)).top,
          check: async (m) => {
            near(
              (await boxOrFail(finishLine)).top,
              m.cap,
              NEAR,
              'the finish line did not move on the screen'
            )
            expect(m.after.activeTestId, 'the focus is on « Voir et accepter »').toBe(
              'sheet-route-0-finish-accept'
            )
            const proposal = await boxOrFail(page.getByTestId('sheet-route-0-finish-proposal'))
            await expectInView(page, proposal, 'the proposal')
          },
        },
        async () => {
          await realign.click()
          await expect(page.getByTestId('sheet-route-0-finish-proposal')).toBeVisible({
            timeout: 15_000,
          })
        }
      )
      const keep = page.getByTestId('sheet-route-0-finish-keep')
      await rec.step(
        'proposal: « Garder tel quel »',
        {
          acted: keep,
          still: true,
          focusMoves: true,
          check: async (m) => {
            expect(m.after.activeId || m.after.activeTestId, 'the focus is not lost').not.toBe('')
          },
        },
        () => keep.click()
      )
      rec.verify()
    } finally {
      await rec.flush(testInfo)
    }
  })

  test('publish: invalid form, valid form, discard, close, entering from the ride page', async ({
    context,
    page,
  }, testInfo) => {
    const rec = await recorder(page, testInfo)
    const { organizer, ride } = await openLong(rec, context, 'publier')
    try {
      const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
      const publish = page.getByTestId('sheet-publish')
      await rec.step(
        'invalid: clear the title (« Publier » disabled)',
        { acted: title, still: true },
        async () => {
          await title.fill('')
          await expect(publish).toBeDisabled()
        }
      )
      await rec.step('valid again: retype the title', { acted: title, still: true }, () =>
        title.fill(unique('Titre modifié'))
      )
      const discard = page.getByTestId('sheet-discard')
      await rec.step(
        '« Annuler les modifications » (from the bottom)',
        { acted: discard, still: true },
        () => discard.click()
      )
      // dirty again, then close
      await rec.step('dirty: retype the title', { acted: title, still: true }, () =>
        title.fill(unique('Titre de nouveau modifié'))
      )
      const close = page.getByTestId('sheet-close')
      await rec.step(
        '« Fermer » with unsaved changes (leave guard in view, the focus inside)',
        {
          acted: close,
          still: true,
          check: async () => {
            await expectInView(page, await boxOf(page.getByRole('dialog')), 'the guard')
            const inside = await page.evaluate(
              () => !!document.activeElement?.closest('[role="dialog"]')
            )
            expect(inside, 'the focus is inside the guard').toBe(true)
          },
        },
        () => close.click()
      )
      await rec.step(
        'leave guard: Escape (stay, the focus back on « Fermer »)',
        {
          keepScroll: true,
          still: true,
          check: async (m) => expect(m.after.activeTestId).toBe('sheet-close'),
        },
        () => page.keyboard.press('Escape')
      )
      await rec.step(
        '« Publier les modifications » (valid form, from the bottom) -> the ride at the top',
        { acted: publish, check: expectAtTop },
        async () => {
          await publish.click()
          await expect(page).toHaveURL(new RegExp(`/sorties/${ride.slug}$`), { timeout: 20_000 })
        }
      )
      // Entering the sheet from the ride page, scrolled
      await signIn(context, organizer)
      const edit = main(page).getByRole('link', { name: 'Modifier', exact: true })
      await rec.step(
        'ride page: scrolled, click « Modifier » (back to the sheet at the top)',
        {
          acted: edit,
          pre: () => rec.scrollToFraction(0.5),
          keepScroll: true,
          check: expectAtTop,
        },
        async () => {
          await edit.click()
          await expect(page.getByTestId('sheet-add-group')).toBeVisible()
        }
      )
      rec.verify()
    } finally {
      await rec.flush(testInfo)
    }
  })

  test('switching forms both ways', async ({ context, page }, testInfo) => {
    const rec = await recorder(page, testInfo)
    await openLong(rec, context, 'bascule')
    try {
      const leave = page.getByTestId('ride-sheet-leave')
      await rec.step(
        '« Revenir à l’ancien formulaire » (clean, from the middle): at the top',
        {
          acted: leave,
          check: async (m) => {
            await expectAtTop(m)
            expect(m.after.activeTestId, 'the focus is on the toggle').toBe('ride-sheet-try')
          },
        },
        () => leave.click()
      )
      const tryIt = page.getByTestId('ride-sheet-try')
      await hydrated(tryIt)
      await rec.step(
        '« Essayer la nouvelle feuille » (from the old form): at the top',
        {
          acted: tryIt,
          check: async (m) => {
            await expectAtTop(m)
            expect(m.after.activeTestId, 'the focus is on the toggle').toBe('ride-sheet-leave')
          },
        },
        async () => {
          await tryIt.click()
          await expect(page.getByTestId('sheet-add-group')).toBeVisible()
        }
      )
      const title = main(page).getByRole('textbox', { name: 'Titre de la sortie' })
      await rec.step('dirty: retype the title', { acted: title, still: true }, () =>
        title.fill(unique('Titre non enregistré'))
      )
      await hydrated(page.getByTestId('ride-sheet-leave'))
      await rec.step(
        '« Revenir à l’ancien formulaire » when dirty (confirm dialog in view)',
        {
          acted: page.getByTestId('ride-sheet-leave'),
          check: async () =>
            expectInView(page, await boxOf(page.getByRole('dialog')), 'the confirmation'),
        },
        () => page.getByTestId('ride-sheet-leave').click()
      )
      const dialog = page.getByRole('dialog')
      await rec.step(
        'switch dialog: confirm -> the old form at the top',
        { keepScroll: true, check: expectAtTop },
        async () => {
          await dialog.getByRole('button').last().click()
          await expect(page.getByTestId('ride-sheet-try')).toBeVisible()
        }
      )
      rec.verify()
    } finally {
      await rec.flush(testInfo)
    }
  })
})
