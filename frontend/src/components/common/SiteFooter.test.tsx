import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router-dom'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  const { FrenchTrans } = await import('@/test/frenchTrans')
  return { useTranslation: () => ({ t: frenchT }), Trans: FrenchTrans }
})
const server = vi.hoisted(() => ({
  version: undefined as { apiVersion: string; commit?: string } | undefined,
}))
vi.mock('@/api/endpoints/server-version/server-version', () => ({
  useGetVersion: () => ({ data: server.version }),
}))
const site = vi.hoisted(() => ({ main: null as { name: string; url: string } | null }))
vi.mock('@/config/appConfig', () => ({ getMainSite: () => site.main }))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
const openFeedback = vi.hoisted(() => vi.fn())
vi.mock('@/lib/feedback/feedbackStore', () => ({ openFeedback }))
vi.mock('@/components/common/PrefetchLink', async () => {
  const { Link } = await import('react-router-dom')
  return { PrefetchLink: Link }
})

import { SiteFooter } from './SiteFooter'

function renderFooter() {
  render(
    <MantineProvider>
      <MemoryRouter>
        <SiteFooter />
      </MemoryRouter>
    </MantineProvider>
  )
}

/** The entries listed under a heading, in order. */
function under(heading: string) {
  return within(screen.getByRole('list', { name: heading }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
}

afterEach(() => {
  server.version = undefined
  site.main = null
  openFeedback.mockClear()
})

// docs/LEDGER_*.md WEB-418
describe('the site footer', () => {
  it('sorts every link under its heading', () => {
    renderFooter()
    expect(under('Découvrir')).toEqual(['Fonctionnalités', 'Applications'])
    expect(under('Assistance')).toEqual(["Centre d'aide", 'Contact', 'Signaler un problème'])
    expect(under('Informations légales')).toEqual([
      'Politique de confidentialité',
      "Conditions d'utilisation",
    ])
  })

  it('opens the bug report', () => {
    renderFooter()
    fireEvent.click(screen.getByRole('button', { name: 'Signaler un problème' }))
    expect(openFeedback).toHaveBeenCalledOnce()
  })

  it('names the version once known, with its commit when there is one', () => {
    server.version = { apiVersion: '1.2.3', commit: 'abc1234' }
    renderFooter()
    expect(screen.getByText('v1.2.3 (abc1234)')).toBeDefined()
  })

  it('shows the tagline, and no link to itself, on the main site', () => {
    renderFooter()
    expect(screen.getByText('Sorties, parcours et voyages des équipes cyclistes.')).toBeDefined()
    expect(screen.queryByRole('link', { name: 'Pédalons' })).toBeNull()
  })

  // docs/LEDGER_*.md WEB-426
  it("links to the main site on a team's own domain, in place of the tagline", () => {
    site.main = { name: 'Pédalons', url: 'https://www.example.org' }
    renderFooter()
    const link = screen.getByRole('link', { name: 'Pédalons' })
    expect(link.getAttribute('href')).toBe('https://www.example.org')
    expect(link.parentElement?.textContent).toBe("Un site d'équipe sur Pédalons")
    expect(screen.queryByText('Sorties, parcours et voyages des équipes cyclistes.')).toBeNull()
  })
})
