import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router-dom'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT }) }
})
const server = vi.hoisted(() => ({
  version: undefined as { apiVersion: string; commit?: string } | undefined,
}))
vi.mock('@/api/endpoints/server-version/server-version', () => ({
  useGetVersion: () => ({ data: server.version }),
}))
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
})
