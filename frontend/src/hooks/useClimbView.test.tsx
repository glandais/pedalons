import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useRef, type ReactNode } from 'react'
import type { TrackDto } from '@/api/dto'
import { useClimbView } from './useClimbView'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const TRACKS = [
  {
    line: { type: 'LineString', coordinates: [] },
    climbs: [
      { startDistance: 5000, endDistance: 10_000, name: 'Col du Test' },
      { startDistance: 20_000, endDistance: 22_000 },
    ],
  },
] as unknown as TrackDto[]

const wide = (on: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: on && query.includes('min-width: 64em'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  )

function setup(url: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  )
  return renderHook(
    () => {
      const mapBoxRef = useRef<HTMLDivElement>(null)
      return useClimbView({
        tracks: TRACKS,
        distance: 50_000,
        wideQuery: '(min-width: 64em)',
        mapBoxRef,
      })
    },
    { wrapper }
  )
}

describe('useClimbView (WEB-340)', () => {
  it('has no focus on a narrow screen, where the detail is a sheet', () => {
    wide(false)
    const { result } = setup('/?montee=1')
    expect(result.current.open).toBe(1)
    expect(result.current.focus).toBeNull()
  })

  it('computes the focus of the open climb on a wide screen, and names it', () => {
    wide(true)
    const { result } = setup('/?montee=1')
    expect(result.current.focus).toEqual({ min: 4_700, max: 10_300, trackIndex: 0 })
    expect(result.current.label).toBe('Col du Test')
    act(() => result.current.layer.onOpen(2))
    expect(result.current.label).toBe('Montée 2')
  })

  it('has no focus and no label without an open climb', () => {
    wide(true)
    const { result } = setup('/')
    expect(result.current.focus).toBeNull()
    expect(result.current.label).toBe('')
    expect(result.current.refs).toHaveLength(2)
  })

  it('gives the focus back to the row once the list is mounted again', async () => {
    wide(true)
    function Harness() {
      const mapBoxRef = useRef<HTMLDivElement>(null)
      const climbs = useClimbView({
        tracks: TRACKS,
        distance: 50_000,
        wideQuery: '(min-width: 64em)',
        mapBoxRef,
      })
      return (
        <div>
          <button data-testid="open" onClick={() => climbs.openFromList(2)} />
          <button data-testid="close" onClick={climbs.close} />
          {/* The list is unmounted while the detail takes its place */}
          {!climbs.openRef && (
            <div ref={climbs.listRef}>
              <button data-testid="row" data-climb="2" />
            </div>
          )}
        </div>
      )
    }
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>
    )
    act(() => screen.getByTestId('open').click())
    expect(screen.queryByTestId('row')).toBeNull()
    act(() => screen.getByTestId('close').click())
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('row')))
  })
})
