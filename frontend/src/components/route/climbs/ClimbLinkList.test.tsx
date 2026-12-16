import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ClimbRef } from '@/lib/climbSections'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { ClimbLinkList } from './ClimbLinkList'

afterEach(cleanup)

const refs = [
  {
    number: 1,
    trackIndex: 0,
    offset: 0,
    climb: {
      name: 'Col des Essais',
      category: 'CAT2',
      startDistance: 12_400,
      endDistance: 26_000,
      elevationGain: 760,
      averageGradient: 5.6,
    },
  },
  {
    number: 2,
    trackIndex: 1,
    offset: 40_000,
    climb: { startDistance: 30_000, endDistance: 31_000, elevationGain: 80, averageGradient: 8 },
  },
] as unknown as ClimbRef[]

function Arrived() {
  const location = useLocation()
  return <pre data-testid="arrived">{JSON.stringify(location.state)}</pre>
}

function show() {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/tous']}>
          <Routes>
            <Route
              path="/tous"
              element={<ClimbLinkList refs={refs} childId="g1" to={(n) => `/g/g1?montee=${n}`} />}
            />
            <Route path="/g/:id" element={<Arrived />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('ClimbLinkList (WEB-340)', () => {
  it('has a link per climb to the child opened on it, with its figures', () => {
    show()
    const links = screen.getAllByTestId('child-climb-link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/g/g1?montee=1', '/g/g1?montee=2'])
    expect(links[0].textContent).toContain('Col des Essais')
    expect(links[0].textContent).toContain('Cat. 2')
    expect(links[0].textContent).toContain('au 12,4')
    expect(links[1].textContent).toContain('Montée 2')
    // On the second track: counted from the start of the route (MOB-265)
    expect(links[1].textContent).toContain('au 70')
    expect(links[1].getAttribute('data-child')).toBe('g1')
  })

  it('pushes with a kept scroll and the list as origin', () => {
    show()
    fireEvent.click(screen.getAllByTestId('child-climb-link')[0])
    const state = JSON.parse(screen.getByTestId('arrived').textContent ?? '{}')
    expect(state).toEqual({ keepScroll: true, climbOrigin: 'list' })
  })
})
