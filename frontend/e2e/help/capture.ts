import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Locator, type Page } from '@playwright/test'
import type catalogue from '../../src/locales/fr/common.json'
import { apiPatch, loginWithPassword, type AuthResponse } from '../support/api'
import { signIn } from '../support/data'
import { stack } from '../support/stack'
import { test as base } from '../support/fixtures'
import { hydrated, pageHydrated } from '../support/ui'
import { answerTo, answersFor } from './answers'

/**
 * The tools of a help-centre scenario on the site: a demo account, the labels of the language being
 * captured, and `shot`, which leaves a raw picture and its crop for `scripts/help-captures.mjs
 * build` to turn into the page's picture. See README.md next to this file.
 */

const repoFile = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url))

type Language = 'fr' | 'en'

interface DemoClub {
  team: string
  name: string
  /** The Saturday ride; `groups` are its groups' ids: fast, intermediate, discovery. */
  ride: string
  groups: [string, string, string]
  /** The two-stage trip; the viewer is not in it. */
  trip: string
  /** The month's post, then the jerseys' one. */
  posts: [string, string]
  /** By their key in `seed.py`: `lac`, `forclaz`… */
  routes: Record<string, string>
  /** The public club anyone may join; the viewer is not in it. */
  openTeam: string
  /** What finds it alone in the list of teams. */
  openTeamSearch: string
}

/** What `mobile/screenshots/seed.py --target e2e` wrote. */
interface Demo {
  accounts: Record<string, { id: string; email: string; password: string; name: string }>
  clubs: Record<Language, DemoClub>
}

type Session = AuthResponse & { password: string }

export interface ShotOptions {
  /** What the picture shows: the box around these elements. */
  region: Locator | Locator[]
  /** The controls the step names, each ringed. */
  highlight?: Locator | Locator[]
  /** Margin kept around the region, in CSS pixels: one for every side, or per side. */
  padding?: number | { top?: number; right?: number; bottom?: number; left?: number }
  /** Left out of the picture, without moving anything: what the crop would cut through. */
  hide?: Locator | Locator[]
  /**
   * A dialog alone: the page behind it, and the overlay that darkens it, are left out, so that the
   * rounded corners show no dark corner.
   */
  isolate?: boolean
}

interface HelpFixtures {
  language: Language
  club: DemoClub
  /** The label `key` of the site, in the language being captured: a renamed key is a type error. */
  label: (key: keyof typeof catalogue, params?: Record<string, string>) => string
  /** Signs the page in as a demo account, in the language being captured and in light mode. */
  signInAs: (account: 'julien' | 'viewer') => Promise<Session>
  shot: (id: string, options: ShotOptions) => Promise<void>
  /** Opens the management menu of a detail page (the chevron next to « Modifier »); the menu. */
  openMenu: () => Promise<Locator>
  /** Opens a page of the demo team that its reader's role opens (its settings, the generator). */
  openInTeam: (path: string) => Promise<void>
}

const list = <T>(value: T | T[] | undefined): T[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value]

async function boxOf(locator: Locator) {
  await expect(locator).toBeVisible()
  const box = await locator.boundingBox()
  if (!box) throw new Error(`no box for ${locator.toString()}`)
  return box
}

/** Fonts and pictures in, map tiles included: what a still picture must not catch half loaded. */
export async function settled(page: Page) {
  await pageHydrated(page)
  await page.evaluate(async () => {
    await document.fonts.ready
    const visible = [...document.images].filter((image) => {
      const { top, bottom, width } = image.getBoundingClientRect()
      return width > 0 && bottom > 0 && top < innerHeight
    })
    await Promise.all(visible.map((image) => image.decode().catch(() => undefined)))
  })
  // Playwright's own pointer would leave the last clicked control in its hover state.
  await page.mouse.move(0, 0)
  await page.waitForTimeout(500)
}

/**
 * Scrolls the page so that `region` sits in the middle of what the sticky header leaves. True when
 * the page moved.
 */
async function centre(page: Page, region: Locator[]) {
  const boxes = await Promise.all(region.map(boxOf))
  const top = Math.min(...boxes.map((b) => b.y))
  const bottom = Math.max(...boxes.map((b) => b.y + b.height))
  const header = 60
  return page.evaluate(
    (by) => {
      const before = window.scrollY
      window.scrollBy({ top: by, behavior: 'instant' })
      return Math.abs(window.scrollY - before) > 1
    },
    (top + bottom) / 2 - (page.viewportSize()!.height + header) / 2
  )
}

/**
 * The site as production answers it (answers.ts), and drawn by the browser alone: the server would
 * otherwise render the stack's own answers. Without its state block the client starts from nothing,
 * as under `pnpm dev`.
 */
async function likeProduction(page: Page, helpPage: string, language: Language) {
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    // Another site of the stack (a team's alias) is the browser's alone: Node resolves no
    // `*.localhost`, and the alias only redirects to the main site. So are the API's own redirects
    // (an alias's sign-in), cookies included.
    if (
      request.resourceType() !== 'document' ||
      url.host !== new URL(stack.baseURL).host ||
      url.pathname.startsWith('/api/')
    )
      return route.fallback()
    // A redirect is left to the browser: followed here, its target's page would be drawn under the
    // first address (an alias's `/connexion`), and Chromium aborts a navigation answered by a
    // fulfilled 3xx. The request goes out again as it is: a page's redirect carries no state.
    const response = await route.fetch({ maxRedirects: 0 })
    if (response.status() >= 300 && response.status() < 400) return route.fallback()
    const body = (await response.text())
      .replace(/<script type="application\/json" id="ssr-[\s\S]*?<\/script>/g, '')
      .replace(/<div id="root">[\s\S]*<\/div>/, '<div id="root"></div>')
    await route.fulfill({ response, body })
  })
  const answers = answersFor(helpPage, language)
  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const answer = answerTo(answers, `${request.method()} ${new URL(request.url()).pathname}`)
    if (!answer) return route.fallback()
    if ('replace' in answer) return route.fulfill({ json: answer.replace() })
    const response = await route.fetch()
    if (!response.ok()) return route.fulfill({ response })
    await route.fulfill({ response, json: answer.change((await response.json()) as never) })
  })
}

export const test = base.extend<HelpFixtures>({
  // A scenario is named after its help page.
  page: async ({ page }, provide, testInfo) => {
    await likeProduction(page, testInfo.title, testInfo.project.name as Language)
    await provide(page)
  },
  // oxlint-disable-next-line no-empty-pattern
  language: async ({}, provide, testInfo) => {
    await provide(testInfo.project.name as Language)
  },
  club: async ({ language }, provide) => {
    await provide(demo().clubs[language])
  },
  label: async ({ language }, provide) => {
    const labels = JSON.parse(
      readFileSync(repoFile(`frontend/src/locales/${language}/common.json`), 'utf8')
    ) as Record<string, string>
    await provide((key, params = {}) =>
      labels[key].replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
        if (!(name in params)) throw new Error(`${key}: no value for {{${name}}}`)
        return params[name]
      })
    )
  },
  signInAs: async ({ context, language }, provide) => {
    await provide(async (account) => {
      const { email, password } =
        demo().accounts[account === 'viewer' ? `viewer-${language}` : account]
      const session = { ...(await loginWithPassword(email, password)), password }
      await apiPatch(session, '/api/users/me/preferences', { language, theme: 'LIGHT' })
      await signIn(context, session)
      return session
    })
  },
  // From the team's page: loaded on its own without the server's state, such a page sends its reader
  // away before it knows their role.
  openInTeam: async ({ page, club }, provide) => {
    await provide(async (path) => {
      await page.goto(`/equipes/${club.team}`)
      await pageHydrated(page)
      await page.evaluate((to) => {
        history.pushState(null, '', to)
        dispatchEvent(new PopStateEvent('popstate'))
      }, `/equipes/${club.team}${path}`)
    })
  },
  openMenu: async ({ page, label }, provide) => {
    await provide(async () => {
      const chevron = page
        .getByRole('main')
        .getByRole('button', { name: label('aria.manageActions'), exact: true })
      await hydrated(chevron)
      await chevron.click()
      return page.getByRole('menu')
    })
  },
  shot: async ({ page, language }, provide) => {
    await provide(async (id, { region, highlight, padding = 8, hide, isolate }) => {
      await centre(page, list(region))
      await settled(page)
      // The page may have grown while it settled (a ride sheet's routes): framed again, then.
      if (await centre(page, list(region))) await settled(page)
      // A field left focused would keep its blue border under the ring.
      await page.evaluate(() => {
        const field = document.activeElement
        if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.blur()
      })
      const sides =
        typeof padding === 'number'
          ? { top: padding, right: padding, bottom: padding, left: padding }
          : { top: 8, right: 8, bottom: 8, left: 8, ...padding }
      const css = [
        // Never empty: addStyleTag refuses it.
        '/**/',
        isolate
          ? '#root{visibility:hidden!important}.mantine-Modal-overlay,.mantine-Drawer-overlay{background:transparent!important;backdrop-filter:none!important}'
          : '',
      ]
      const hidden = [...list(hide)]
      // The sticky header, when the crop reaches under it, would leave a line of itself.
      const header = page.locator('.mantine-AppShell-header')
      const headerBox = (await header.count()) > 0 ? await header.first().boundingBox() : null
      const reachesHeader = async () => {
        const tops = await Promise.all(list(region).map(async (r) => (await boxOf(r)).y))
        return headerBox !== null && Math.min(...tops) - sides.top < headerBox.y + headerBox.height
      }
      if (await reachesHeader()) css.push('.mantine-AppShell-header{visibility:hidden!important}')
      for (const locator of hidden) {
        await locator.evaluateAll((nodes) =>
          nodes.forEach((node) => ((node as HTMLElement).style.visibility = 'hidden'))
        )
      }
      const style = await page.addStyleTag({ content: css.join('') })
      const boxes = await Promise.all(list(region).map(boxOf))
      const rings = await Promise.all(list(highlight).map(boxOf))
      const viewport = page.viewportSize()!
      const left = Math.max(0, Math.min(...boxes.map((b) => b.x)) - sides.left)
      const top = Math.max(0, Math.min(...boxes.map((b) => b.y)) - sides.top)
      const right = Math.min(
        viewport.width,
        Math.max(...boxes.map((b) => b.x + b.width)) + sides.right
      )
      const bottom = Math.min(
        viewport.height,
        Math.max(...boxes.map((b) => b.y + b.height)) + sides.bottom
      )
      for (const box of [...boxes, ...rings]) {
        if (box.y < 0 || box.y + box.height > viewport.height) {
          throw new Error(`${id}: does not fit in the window (${JSON.stringify(box)})`)
        }
      }
      // `check` captures beside, so as not to mix with a run waiting for `build`.
      const raw = process.env.HELP_CAPTURES_RAW ?? repoFile('.e2e/help-captures')
      const file = resolve(raw, `${id}.site.${language}`)
      mkdirSync(dirname(file), { recursive: true })
      await page.screenshot({ path: `${file}.png`, animations: 'disabled', caret: 'hide' })
      // Put back, for what the scenario does next.
      await style.evaluate((node) => (node as Element).remove())
      for (const locator of hidden) {
        await locator.evaluateAll((nodes) =>
          nodes.forEach((node) => ((node as HTMLElement).style.visibility = ''))
        )
      }
      writeFileSync(
        `${file}.json`,
        JSON.stringify({
          scale: 2,
          crop: { x: left, y: top, width: right - left, height: bottom - top },
          rings,
        })
      )
    })
  },
})

export { expect }

export function demo(): Demo {
  try {
    return JSON.parse(readFileSync(repoFile('.e2e/demo.json'), 'utf8')) as Demo
  } catch {
    throw new Error('no demo clubs yet: node scripts/help-captures.mjs seed')
  }
}
