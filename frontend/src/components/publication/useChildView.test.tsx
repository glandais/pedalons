import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Link, useLocation, useNavigate } from 'react-router-dom'
import { stubOnScreen } from '@/test/onScreen'
import { withKeptScroll } from '@/lib/reveal'
import { useChildView, type ChildView } from './useChildView'

interface Child {
  id: string
}
const G1: Child = { id: 'g1' }
const G2: Child = { id: 'g2' }

let view: ChildView<Child>
let location: ReturnType<typeof useLocation>

interface HarnessProps {
  parentKey?: string
  children?: Child[]
  fromAddress: (search: string) => Child | undefined
}

// The bare URL is `/p`; `?c=g1` names a child, which the address then shows by itself.
function Harness({ parentKey = 'p', children = [G1, G2], fromAddress }: HarnessProps) {
  location = useLocation()
  const navigate = useNavigate()
  view = useChildView({
    parentKey,
    children,
    bareUrl: !location.search,
    fromAddress: fromAddress(location.search),
  })
  return (
    <div>
      <div ref={view.barAnchor} data-testid="anchor" />
      <span id="target" />
      <Link to="/p?c=g1" state={withKeptScroll()}>
        to-g1
      </Link>
      <Link to="/p?c=g2" state={withKeptScroll()}>
        to-g2
      </Link>
      <Link to="/p" state={withKeptScroll()}>
        to-bare
      </Link>
      <Link to="/p?c=g2" state={withKeptScroll({ scrollTo: 'target' })}>
        to-target
      </Link>
      <Link to="/p?c=g2">to-g2-arrival</Link>
      <button onClick={() => navigate(-1)}>back</button>
    </div>
  )
}

const byAddress = (search: string) =>
  search === '?c=g1' ? G1 : search === '?c=g2' ? G2 : undefined

const renderAt = (props: Partial<HarnessProps> = {}, entry = '/p') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Harness fromAddress={byAddress} {...props} />
    </MemoryRouter>
  )

const scrollIntoView = vi.fn()
const rectTop = (top: number) =>
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect)

beforeEach(() => {
  stubOnScreen()
  scrollIntoView.mockClear()
  Element.prototype.scrollIntoView = scrollIntoView
})
afterEach(() => vi.restoreAllMocks())

describe('useChildView (WEB-328)', () => {
  it('follows the address', () => {
    renderAt({}, '/p?c=g1')
    expect(view.shown).toBe(G1)
    fireEvent.click(screen.getByText('to-g2'))
    expect(view.shown).toBe(G2)
  })

  it('needs two children: a lone one is never shown apart, even after keep()', () => {
    renderAt({ children: [G1] })
    act(() => view.keep())
    expect(view.kept).toBe(true)
    expect(view.shown).toBeUndefined()
  })

  it("shows a lone child the address names, without a bar (a trip's single stage)", () => {
    renderAt({ children: [G1] }, '/p?c=g1')
    expect(view.multiple).toBe(false)
    expect(view.shown).toBe(G1)
  })

  it('keeps the view at the bare URL when the arrival rule changes', () => {
    let rule: Child | undefined = G1
    const { rerender } = render(
      <MemoryRouter initialEntries={['/p']}>
        <Harness fromAddress={(s) => (s ? byAddress(s) : rule)} />
      </MemoryRouter>
    )
    expect(view.shown).toBe(G1)
    act(() => view.keep())
    rule = G2
    rerender(
      <MemoryRouter initialEntries={['/p']}>
        <Harness fromAddress={(s) => (s ? byAddress(s) : rule)} />
      </MemoryRouter>
    )
    expect(view.kept).toBe(true)
    expect(view.shown).toBe(G1)
  })

  it("never keeps another publication's view, nor off the bare URL", () => {
    const rule = G2
    const { rerender } = render(
      <MemoryRouter initialEntries={['/p']}>
        <Harness fromAddress={(s) => (s ? byAddress(s) : rule)} />
      </MemoryRouter>
    )
    act(() => view.keep())
    expect(view.kept).toBe(true)
    rerender(
      <MemoryRouter initialEntries={['/p']}>
        <Harness parentKey="other" fromAddress={(s) => (s ? byAddress(s) : rule)} />
      </MemoryRouter>
    )
    expect(view.kept).toBe(false)
    expect(view.shown).toBe(G2)
  })

  it('does not keep off the bare URL', () => {
    renderAt({}, '/p?c=g1')
    act(() => view.keep())
    expect(view.kept).toBe(false)
    expect(view.shown).toBe(G1)
  })

  it('brings « Tous » back on Retour after a push from « Tous », whatever the address now says', () => {
    // A reader registered meanwhile: the arrival rule now names a child at the bare URL.
    let rule: Child | undefined
    const tree = (
      <MemoryRouter initialEntries={['/p']}>
        <Harness fromAddress={(s) => (s ? byAddress(s) : rule)} />
      </MemoryRouter>
    )
    const { rerender } = render(tree)
    expect(view.shown).toBeUndefined()
    fireEvent.click(screen.getByText('to-g1'))
    expect(view.shown).toBe(G1)
    rule = G2
    rerender(tree)
    fireEvent.click(screen.getByText('back'))
    expect(location.search).toBe('')
    expect(view.shown).toBeUndefined()
  })

  it('scrolls to the bar when it is further down, not on arrival', () => {
    rectTop(500)
    renderAt()
    expect(scrollIntoView).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('to-g1'))
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })

  it('does not scroll without keepScroll', () => {
    rectTop(500)
    renderAt()
    fireEvent.click(screen.getByText('to-g2-arrival'))
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('does not scroll on a pop', () => {
    rectTop(500)
    renderAt()
    fireEvent.click(screen.getByText('to-g1'))
    scrollIntoView.mockClear()
    fireEvent.click(screen.getByText('back'))
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('scrolls to the element a state names, not to the bar', () => {
    rectTop(500)
    renderAt()
    fireEvent.click(screen.getByText('to-target'))
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('target'))
  })

  it('shows « Tous » whatever happens when the arrival rule never names a child (a trip)', () => {
    renderAt({ fromAddress: () => undefined })
    act(() => view.keep())
    expect(view.shown).toBeUndefined()
    expect(location.search).toBe('')
  })
})
