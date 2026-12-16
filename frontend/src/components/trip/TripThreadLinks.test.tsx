import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TripStageDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { TripThreadLinks } from './TripThreadLinks'

const stage = (id: string, name: string, commentCount?: number) =>
  ({ id, slug: id, name, commentCount }) as unknown as TripStageDto

const stages = [stage('a', 'Morvan', 2), stage('b', 'Jura', 0), stage('c', 'Alpes', 5)]

function Where() {
  const loc = useLocation()
  return (
    <output data-testid="where">
      {loc.pathname}|{JSON.stringify(loc.state)}
    </output>
  )
}

function renderLinks(props: Partial<React.ComponentProps<typeof TripThreadLinks>> = {}) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/voyage/etapes/a']}>
          <TripThreadLinks
            shownStage={undefined}
            stages={stages}
            allTo="/voyage"
            stageTo={(s) => `/voyage/etapes/${s.slug}`}
            tripCount={3}
            {...props}
          />
          <Where />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('TripThreadLinks (WEB-329)', () => {
  afterEach(cleanup)

  it("on a stage, points at the trip's thread, replacing the entry", () => {
    renderLinks({ shownStage: stages[0] })
    const link = screen.getByRole('link', { name: 'Commentaires du voyage (3)' })
    expect(link).toHaveAttribute('href', '/voyage')
    fireEvent.click(link)
    const where = screen.getByTestId('where').textContent ?? ''
    expect(where).toContain('/voyage|')
    expect(where).toContain('"scrollTo":"commentaires"')
  })

  it('on « Tous », links only the stages that have comments', () => {
    renderLinks()
    expect(screen.getByRole('link', { name: '1 · Morvan (2)' })).toHaveAttribute(
      'href',
      '/voyage/etapes/a'
    )
    expect(screen.getByRole('link', { name: '3 · Alpes (5)' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Jura/ })).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: '3 · Alpes (5)' }))
    expect(screen.getByTestId('where').textContent).toContain('"scrollTo":"commentaires"')
  })

  it('says nothing on « Tous » when no stage has comments', () => {
    renderLinks({ stages: [stage('a', 'Morvan'), stage('b', 'Jura', 0)] })
    expect(screen.queryByTestId('stage-thread-links')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
