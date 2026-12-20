import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { matchRoutes } from 'react-router-dom'
import type { TFunction } from 'i18next'
import type { ConfigDto } from '@/api/dto'
import fr from '@/locales/fr/common.json'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string) => (fr as Record<string, string>)[key] ?? key,
    i18n: { language: 'fr' },
  }),
}))
vi.mock('@/config/locale-context', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/config/locale-context')>()),
  getCurrentLocale: () => 'fr',
}))
vi.mock('./HelpContact', () => ({ HelpContact: () => null }))

import { seedAppConfig } from '@/config/appConfig'
import { buildRoutes } from '@/config/RouteGenerator'
import { buildSitemapXml } from '@/lib/sitemap'
import { HelpArticlePage } from './HelpArticlePage'
import { HelpHomePage } from './HelpHomePage'
import { searchHelp } from './helpSearch'

/** The page on AI assistants exists only where an MCP server runs (docs/LEDGER_*.md MCP-5). */

const URL = 'https://mcp.club.example/mcp'
const PATH = '/aide/assistants-ia'
const TITLE = 'Brancher un assistant IA'
const t = ((key: string) => (fr as Record<string, string>)[key] ?? key) as unknown as TFunction

const server = (mcpUrl?: string) => seedAppConfig({ mcpUrl } as ConfigDto)
const leaf = (path: string) => {
  const matches = matchRoutes(buildRoutes(new QueryClient()), path)
  return matches?.[matches.length - 1]?.route.path
}
const show = (page: React.ReactNode, path: string) =>
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
const found = () => searchHelp('chatgpt', 'fr', t).map((r) => r.page.id)

afterEach(() => {
  cleanup()
  server()
})

describe('with a server', () => {
  beforeEach(() => server(URL))

  it('gives the address of this deployment, and nothing of the variable', () => {
    const { container } = show(<HelpArticlePage />, PATH)
    expect(screen.getByRole('heading', { level: 1, name: TITLE })).toBeTruthy()
    expect(container.textContent).toContain(URL)
    expect(container.textContent).not.toContain('{{')
  })

  it('is routed, listed, found and in the sitemap', () => {
    expect(leaf(PATH)).not.toBe('*')
    show(<HelpHomePage />, '/aide')
    expect(screen.getByText(TITLE)).toBeTruthy()
    expect(found()).toEqual(['ai-assistants'])
    expect(buildSitemapXml([], 'https://x.fr')).toContain(PATH)
  })

  it('never shows the variable in a search excerpt: the index is shared between hosts', () => {
    for (const query of ['mcpurl', 'adresse assistant', 'connecte']) {
      const text = searchHelp(query, 'fr', t).flatMap((r) => r.excerpt.map((s) => s.text))
      expect(text.join(''), query).not.toContain('{{')
    }
  })
})

describe('without one', () => {
  it('is a 404, and appears nowhere, though the index was built with it', () => {
    server(URL)
    expect(found()).toEqual(['ai-assistants'])
    server()
    expect(leaf(PATH)).toBe('*')
    expect(leaf('/help/ai-assistants')).toBe('*')
    expect(leaf('/aide/applications-externes')).not.toBe('*')
    show(<HelpHomePage />, '/aide')
    expect(screen.queryByText(TITLE)).toBeNull()
    expect(found()).not.toContain('ai-assistants')
    expect(buildSitemapXml([], 'https://x.fr')).not.toContain(PATH)
  })
})
