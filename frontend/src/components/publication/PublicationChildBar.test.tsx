import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { PublicationChildBar, type PublicationChildBarProps } from './PublicationChildBar'

const items: PublicationChildBarProps['items'] = [
  { id: 's1', to: '/voyage/etapes/s1', title: '1. Morvan', subtitle: '3 oct. · 80 km' },
  {
    id: 's2',
    to: '/voyage/etapes/s2',
    title: '2. Jura',
    badge: <span data-testid="badge">Vous participez</span>,
    subtitle: '4 oct. · 90 km',
    stroke: { color: '#ff0000', dashed: false },
  },
]

const testIds = { bar: 'stage-bar', all: 'stage-bar-all', item: 'stage-bar-item' }

function ui(props: Partial<PublicationChildBarProps> = {}) {
  return (
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PublicationChildBar
            items={items}
            shownId={undefined}
            allTo="/voyage?vue=tous"
            allSubtitle="2 étapes"
            onChildUrl={false}
            ariaLabel="Étapes"
            testIds={testIds}
            {...props}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('PublicationChildBar (WEB-328)', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('applies the given test ids and label, and the ride ones by default', () => {
    const { unmount } = render(ui())
    expect(screen.getByRole('navigation', { name: 'Étapes' })).toHaveAttribute(
      'data-testid',
      'stage-bar'
    )
    expect(screen.getByTestId('stage-bar-all')).toBeInTheDocument()
    expect(screen.getAllByTestId('stage-bar-item')).toHaveLength(2)
    unmount()
    render(ui({ testIds: undefined }))
    expect(screen.getByTestId('group-bar')).toBeInTheDocument()
    expect(screen.getByTestId('group-bar-all')).toBeInTheDocument()
    expect(screen.getAllByTestId('group-bar-item')).toHaveLength(2)
  })

  it('renders real links, « Tous » first then the items in the order received', () => {
    render(ui())
    const links = screen.getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/voyage?vue=tous',
      '/voyage/etapes/s1',
      '/voyage/etapes/s2',
    ])
    expect(links[0]).toHaveTextContent('2 étapes')
  })

  it('marks « Tous » current without shownId, the item otherwise', () => {
    const { rerender } = render(ui())
    expect(screen.getByTestId('stage-bar-all')).toHaveAttribute('aria-current', 'true')
    rerender(ui({ shownId: 's2' }))
    expect(screen.getByTestId('stage-bar-all')).not.toHaveAttribute('aria-current')
    const [first, second] = screen.getAllByTestId('stage-bar-item')
    expect(first).not.toHaveAttribute('aria-current')
    expect(second).toHaveAttribute('aria-current', 'true')
  })

  it('shows a swatch only where a stroke is given, and the badge and subtitle', () => {
    render(ui())
    const [first, second] = screen.getAllByTestId('stage-bar-item')
    expect(first.children).toHaveLength(1)
    expect(second.children).toHaveLength(2)
    expect(screen.getByTestId('badge')).toBeInTheDocument()
    expect(first).toHaveTextContent('1. Morvan3 oct. · 80 km')
  })

  it('centres the chosen child again when layoutKey changes', () => {
    const { rerender } = render(ui({ shownId: 's2', layoutKey: 'a' }))
    const nav = screen.getByRole('navigation')
    nav.scrollLeft = 0
    const spy = vi.spyOn(nav, 'scrollLeft', 'set')
    rerender(ui({ shownId: 's2', layoutKey: 'b' }))
    expect(spy).toHaveBeenCalled()
  })

  it('writes --group-bar-height on the parent', () => {
    let callback: () => void = () => {}
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          callback = cb
        }
        observe() {}
        disconnect() {}
      }
    )
    render(ui())
    const nav = screen.getByRole('navigation')
    Object.defineProperty(nav, 'offsetHeight', { configurable: true, value: 64 })
    callback()
    expect(nav.parentElement?.style.getPropertyValue('--group-bar-height')).toBe('64px')
  })
})
