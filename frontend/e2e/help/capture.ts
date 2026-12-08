import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Locator, type Page } from '@playwright/test'
import type catalogue from '../../src/locales/fr/common.json'
import { apiPatch, loginWithPassword, type AuthResponse } from '../support/api'
import { signIn } from '../support/data'
import { test as base } from '../support/fixtures'
import { pageHydrated } from '../support/ui'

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
  /** Margin kept around the region, in CSS pixels. */
  padding?: number
}

interface HelpFixtures {
  language: Language
  club: DemoClub
  /** The label `key` of the site, in the language being captured: a renamed key is a type error. */
  label: (key: keyof typeof catalogue, params?: Record<string, string>) => string
  /** Signs the page in as a demo account, in the language being captured and in light mode. */
  signInAs: (account: 'julien' | 'viewer') => Promise<Session>
  shot: (id: string, options: ShotOptions) => Promise<void>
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
async function settled(page: Page) {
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

/** Scrolls the page so that `region` sits in the middle of what the sticky header leaves. */
async function centre(page: Page, region: Locator[]) {
  const boxes = await Promise.all(region.map(boxOf))
  const top = Math.min(...boxes.map((b) => b.y))
  const bottom = Math.max(...boxes.map((b) => b.y + b.height))
  const header = 60
  await page.evaluate(
    (by) => window.scrollBy({ top: by, behavior: 'instant' }),
    (top + bottom) / 2 - (page.viewportSize()!.height + header) / 2
  )
}

export const test = base.extend<HelpFixtures>({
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
  shot: async ({ page, language }, provide) => {
    await provide(async (id, { region, highlight, padding = 8 }) => {
      await centre(page, list(region))
      await settled(page)
      const boxes = await Promise.all(list(region).map(boxOf))
      const rings = await Promise.all(list(highlight).map(boxOf))
      const viewport = page.viewportSize()!
      const left = Math.max(0, Math.min(...boxes.map((b) => b.x)) - padding)
      const top = Math.max(0, Math.min(...boxes.map((b) => b.y)) - padding)
      const right = Math.min(viewport.width, Math.max(...boxes.map((b) => b.x + b.width)) + padding)
      const bottom = Math.min(
        viewport.height,
        Math.max(...boxes.map((b) => b.y + b.height)) + padding
      )
      for (const box of [...boxes, ...rings]) {
        if (box.y < 0 || box.y + box.height > viewport.height) {
          throw new Error(`${id}: does not fit in the window (${JSON.stringify(box)})`)
        }
      }
      const file = repoFile(`.e2e/help-captures/${id}.site.${language}`)
      mkdirSync(dirname(file), { recursive: true })
      await page.screenshot({ path: `${file}.png`, animations: 'disabled', caret: 'hide' })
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

function demo(): Demo {
  try {
    return JSON.parse(readFileSync(repoFile('.e2e/demo.json'), 'utf8')) as Demo
  } catch {
    throw new Error('no demo clubs yet: node scripts/help-captures.mjs seed')
  }
}
