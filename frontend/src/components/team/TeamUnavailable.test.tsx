import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import type { ComponentProps } from 'react'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { ApiClientError } from '@/lib/apiError'
import { paths } from '@/config/paths'
import { TeamUnavailable } from './TeamUnavailable'

type Query = ComponentProps<typeof TeamUnavailable>['query']

const query = (over: Partial<Query> = {}): Query => ({
  isPending: false,
  isPaused: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...over,
})
const failed = (status: number) =>
  query({ isError: true, error: new ApiClientError(status, { code: 'X' } as never) })

function renderIt(team: Query) {
  render(
    <MantineProvider>
      <MemoryRouter initialEntries={['/equipe']}>
        <Routes>
          <Route path="/equipe" element={<TeamUnavailable query={team} />} />
          <Route path={paths.teams()} element={<p>liste des équipes</p>} />
        </Routes>
      </MemoryRouter>
    </MantineProvider>
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('TeamUnavailable', () => {
  it('says « Pas de connexion » of a read held back offline (WEB-395)', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderIt(query({ isPending: true, isPaused: true }))
    expect(screen.getByRole('heading', { name: 'Pas de connexion' })).toBeTruthy()
    expect(screen.queryByText('liste des équipes')).toBeNull()
  })

  it('offers « Réessayer » on a server failure', () => {
    const team = failed(500)
    renderIt(team)
    expect(screen.getByRole('heading', { name: 'Chargement impossible' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(team.refetch).toHaveBeenCalled()
  })

  it('sends to the team list for a team that does not exist', () => {
    renderIt(failed(404))
    expect(screen.getByText('liste des équipes')).toBeTruthy()
  })
})
