import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ChildPanel, type ChildPanelProps } from './ChildPanel'

afterEach(cleanup)

function renderPanel(props: Partial<ChildPanelProps> = {}, children?: ReactNode) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <ChildPanel testId="panel" title="Rapide" {...props}>
          {children}
        </ChildPanel>
      </QueryClientProvider>
    </MantineProvider>
  )
}

/** The head row: the panel's stack's first child. */
const head = () => screen.getByTestId('panel').firstElementChild!.firstElementChild as HTMLElement

const follows = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('ChildPanel', () => {
  it('applies its test id', () => {
    renderPanel()
    expect(screen.getByTestId('panel')).toBeTruthy()
  })

  it('titles itself with an h2', () => {
    renderPanel()
    expect(screen.getByRole('heading', { level: 2, name: 'Rapide' })).toBeTruthy()
  })

  it('puts the eyebrow above the title', () => {
    renderPanel({ eyebrow: 'Groupe' })
    expect(follows(screen.getByText('Groupe'), screen.getByRole('heading'))).toBe(true)
  })

  it('draws the swatch with its test id only with a stroke', () => {
    renderPanel({ stroke: { color: '#f00', dashed: false }, strokeTestId: 'swatch' })
    expect(screen.getByTestId('swatch')).toBeTruthy()
    cleanup()
    renderPanel({ strokeTestId: 'swatch' })
    expect(screen.queryByTestId('swatch')).toBeNull()
  })

  it('puts the badges after the title', () => {
    renderPanel({ badges: <span>Badge</span> })
    expect(follows(screen.getByRole('heading'), screen.getByText('Badge'))).toBe(true)
  })

  it('lets the head wrap only with a « GPS »', () => {
    renderPanel({ gps: <span>GPS</span> })
    expect(head().style.getPropertyValue('--group-wrap')).toBe('wrap')
    cleanup()
    renderPanel()
    expect(head().style.getPropertyValue('--group-wrap')).toBe('nowrap')
  })

  it('draws the right-hand group only with a « GPS » or actions', () => {
    renderPanel()
    expect(screen.queryByText('Action')).toBeNull()
    expect(screen.getByTestId('panel').querySelectorAll('.mantine-Group-root')).toHaveLength(2)
    cleanup()
    renderPanel({ actions: <span>Action</span> })
    expect(screen.getByTestId('panel').querySelectorAll('.mantine-Group-root')).toHaveLength(3)
    expect(follows(screen.getByRole('heading'), screen.getByText('Action'))).toBe(true)
  })

  it('frames itself only when emphasized', () => {
    renderPanel()
    expect(screen.getByTestId('panel').style.borderColor).toBe('')
    cleanup()
    renderPanel({ emphasized: true })
    expect(screen.getByTestId('panel').style.borderColor).toContain('primary-color-filled')
  })

  it('puts its children after the head, in the same stack', () => {
    renderPanel({}, <p>Below</p>)
    const below = screen.getByText('Below')
    expect(follows(screen.getByRole('heading'), below)).toBe(true)
    expect(below.parentElement).toBe(head().parentElement)
  })
})
