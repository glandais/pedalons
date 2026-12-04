import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { ErrorCode } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { SheetRouteFinish } from './SheetRouteFinish'
import type { RealignState } from './useSheetRealign'
import type { SheetRouteActions } from './useSheetRouteActions'

const offer = { available: true, operations: ['MOVE_END'] }
const apiError = (code: ErrorCode) =>
  new ApiClientError(422, { code } as ConstructorParameters<typeof ApiClientError>[1])

function setup(
  realignState: RealignState,
  opts: {
    verdict?: ReturnType<SheetRouteActions['finishVerdictOf']>
    cost?: unknown
    gap?: { start?: number; endIsLoop: boolean }
    unplaced?: { start?: string; end?: string }
  } = {}
) {
  const routes = {
    busy: false,
    context: { startName: 'Départ', endName: 'Café du Port', unplaced: opts.unplaced ?? {} },
    creation: { cost: opts.cost ?? { kind: 'free' } },
    finishVerdictOf: () =>
      'verdict' in opts ? opts.verdict : { kind: 'away', loop: false, distanceM: 2400 },
    realign: {
      stateOf: () => realignState,
      ask: vi.fn(),
      keep: vi.fn(),
      retry: vi.fn(),
      more: vi.fn(),
    },
    openRealign: vi.fn(),
    openPanel: vi.fn(),
    openFinishByHand: vi.fn(),
  }
  const target = { indices: [0] }
  render(
    <MantineProvider>
      <SheetRouteFinish
        slug="r"
        target={target}
        first={0}
        routes={routes as unknown as SheetRouteActions}
        gap={opts.gap}
      />
    </MantineProvider>
  )
  return { routes, target }
}
const text = (id: string) => screen.getByTestId(id).textContent ?? ''

afterEach(cleanup)

describe('SheetRouteFinish, the verdict (WEB-251)', () => {
  it('says where the route finishes, in a neutral line', () => {
    setup({ kind: 'unoffered' }, { verdict: { kind: 'arrives', loop: false, distanceM: 30 } })
    expect(text('sheet-route-0-finish')).toBe("Finit à l'arrivée, Café du Port")
    expect(screen.queryByTestId('sheet-route-0-realign')).toBeNull()
  })

  it('names the place it finishes near, and says it blocks nothing', () => {
    setup(
      { kind: 'unoffered' },
      {
        verdict: {
          kind: 'away',
          loop: false,
          distanceM: 2400,
          near: { id: 'x', name: 'Café de la Cale' } as never,
        },
      }
    )
    expect(text('sheet-route-0-finish')).toMatch(
      /^Finit vers Café de la Cale, à 2,4\skm de l'arrivée$/
    )
    expect(screen.getByText(/rien n'empêche d'enregistrer/)).toBeTruthy()
  })

  it('says it returns to the start for a loop, and prints nothing without a verdict', () => {
    setup({ kind: 'unoffered' }, { verdict: { kind: 'arrives', loop: true, distanceM: 10 } })
    expect(text('sheet-route-0-finish')).toBe('Revient au départ, Départ')
    cleanup()
    setup({ kind: 'unoffered' }, { verdict: undefined })
    expect(screen.queryByTestId('sheet-route-0-finish')).toBeNull()
  })

  it('says the start place has no position when nothing can be said (WEB-272)', () => {
    setup({ kind: 'unoffered' }, { verdict: undefined, unplaced: { start: 'Parking' } })
    expect(text('sheet-route-0-finish-unplaced')).toContain("« Parking » n'a pas de position")
  })

  it('says why the realignment is no longer offered when the quota is spent (WEB-272)', () => {
    setup({ kind: 'unoffered' }, { cost: { kind: 'spent' } })
    expect(text('sheet-route-0-finish-spent')).toContain('épuisés')
  })

  it('keeps the start gap on a line of its own', () => {
    setup({ kind: 'unoffered' }, { gap: { start: 800, endIsLoop: false } })
    expect(text('sheet-route-0-gap')).toMatch(/Part à 0,8\skm/)
  })
})

describe('SheetRouteFinish, the realignment (WEB-251)', () => {
  it('offers the realignment with its cost, and asks on the click only', () => {
    const { routes } = setup({ kind: 'offered', offer } as never, {
      cost: { kind: 'counted', limit: 20, remaining: 12 },
    })
    expect(text('sheet-route-0-realign-cost')).toContain('compte 1 des 20 enregistrements')
    expect(text('sheet-route-0-realign-cost')).toContain('Il en reste 12')
    fireEvent.click(screen.getByTestId('sheet-route-0-realign'))
    expect(routes.realign.ask).toHaveBeenCalledWith(['r'])
  })

  it('says nothing more than the verdict when nothing is offered', () => {
    setup({ kind: 'unoffered' })
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('waits without a button while the route is analysed', () => {
    setup({ kind: 'notReady' })
    expect(text('sheet-route-0-finish-not-ready')).toContain('analyse du parcours')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('announces a request under way', () => {
    setup({ kind: 'asking' })
    expect(screen.getByRole('status').textContent).toContain(
      "Recherche d'une arrivée à Café du Port"
    )
  })

  it('shows the proposal before → after, and « Voir et accepter » opens the map', () => {
    const { routes, target } = setup({
      kind: 'proposal',
      offer,
      answer: { originalDistanceM: 61000, originalAscentM: 500, candidates: [{}, {}] },
      candidate: { distanceM: 63000, ascentM: 650, endSnapM: 250 },
    } as never)
    const proposal = text('sheet-route-0-finish-proposal')
    expect(proposal).toMatch(/Proposition : 61,0\skm → 63,0\skm/)
    expect(proposal).toMatch(/500\sm → 650\sm de dénivelé/)
    expect(proposal).toMatch(/Finira à 0,3\skm de l'arrivée/)
    expect(proposal).toContain('2 propositions à comparer sur la carte')
    fireEvent.click(screen.getByTestId('sheet-route-0-finish-accept'))
    expect(routes.openRealign).toHaveBeenCalledWith(target, 'r', offer)
    fireEvent.click(screen.getByTestId('sheet-route-0-finish-keep'))
    expect(routes.realign.keep).toHaveBeenCalledWith('r')
  })

  it('moves the focus from the status to « Voir et accepter » without scrolling (WEB-262)', () => {
    let state: RealignState = { kind: 'asking' }
    const routes = {
      busy: false,
      context: { startName: 'Départ', endName: 'Café du Port', unplaced: {} },
      creation: { cost: { kind: 'free' } },
      finishVerdictOf: () => ({ kind: 'away', loop: false, distanceM: 2400 }),
      realign: { stateOf: () => state, ask: vi.fn(), keep: vi.fn(), retry: vi.fn(), more: vi.fn() },
      openRealign: vi.fn(),
      openPanel: vi.fn(),
      openFinishByHand: vi.fn(),
    }
    const ui = () => (
      <MantineProvider>
        <SheetRouteFinish
          slug="r"
          target={{ indices: [0] }}
          first={0}
          routes={routes as unknown as SheetRouteActions}
          gap={undefined}
        />
      </MantineProvider>
    )
    const { rerender } = render(ui())
    // Focus lost with the button that asked
    state = {
      kind: 'proposal',
      offer,
      answer: { originalDistanceM: 61000, candidates: [{}] },
      candidate: { distanceM: 63000, endSnapM: 40 },
    } as never
    window.scrollBy = vi.fn() as unknown as typeof window.scrollBy
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    rerender(ui())
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(document.activeElement).toBe(screen.getByTestId('sheet-route-0-finish-accept'))
    focus.mockRestore()
  })

  it('says nothing of the snap under 100 m nor of a single proposal', () => {
    setup({
      kind: 'proposal',
      offer,
      answer: { originalDistanceM: 61000, candidates: [{}] },
      candidate: { distanceM: 63000, endSnapM: 40 },
    } as never)
    const proposal = text('sheet-route-0-finish-proposal')
    expect(proposal).not.toContain('Finira')
    expect(proposal).not.toContain('à comparer')
  })

  it('gives a refusal its reason and its three ways out', () => {
    const { routes, target } = setup({
      kind: 'refused',
      error: apiError(ErrorCode.ROUTE_RETOUCH_NO_PROPOSAL),
      notAsked: false,
    })
    expect(screen.getByTestId('sheet-route-0-finish-refusal')).toBeTruthy()
    fireEvent.click(screen.getByTestId('sheet-route-0-finish-keep'))
    expect(routes.realign.keep).toHaveBeenCalledWith('r')
    fireEvent.click(screen.getByTestId('sheet-route-0-finish-byhand'))
    expect(routes.openFinishByHand).toHaveBeenCalledWith(target, 'r')
    fireEvent.click(screen.getByTestId('sheet-route-0-finish-change'))
    expect(routes.openPanel).toHaveBeenCalledWith(target, 'changeBlock')
    fireEvent.click(screen.getByTestId('sheet-route-0-finish-more'))
    expect(routes.realign.more).toHaveBeenCalledWith('r')
  })

  it('offers neither another proposal nor a retry for an end the engine cannot reach', () => {
    setup({
      kind: 'refused',
      error: apiError(ErrorCode.ROUTE_RETOUCH_END_UNREACHABLE),
      notAsked: false,
    })
    expect(screen.queryByTestId('sheet-route-0-finish-more')).toBeNull()
    expect(screen.queryByTestId('sheet-route-0-finish-retry')).toBeNull()
  })

  it('says a route was not asked once the limit is reached, and offers to retry', () => {
    const { routes } = setup({
      kind: 'refused',
      error: apiError(ErrorCode.ROUTE_GENERATOR_RATE_LIMITED),
      notAsked: true,
      retryAfterSeconds: 120,
    })
    expect(text('sheet-route-0-finish-refusal')).toContain('Pas demandé')
    expect(text('sheet-route-0-finish-refusal')).toContain('Réessayez dans 2 minutes')
    fireEvent.click(screen.getByTestId('sheet-route-0-finish-retry'))
    expect(routes.realign.retry).toHaveBeenCalledWith('r')
  })

  it('hides « Finir le tracé à la main » once the quota is spent', () => {
    setup(
      { kind: 'refused', error: apiError(ErrorCode.ROUTE_RETOUCH_NO_PROPOSAL), notAsked: false },
      { cost: { kind: 'spent' } }
    )
    expect(screen.queryByTestId('sheet-route-0-finish-byhand')).toBeNull()
  })

  it('leaves the verdict alone once the route is kept as it is', () => {
    setup({ kind: 'kept' })
    expect(screen.getByTestId('sheet-route-0-finish')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('SheetRouteFinish, a limit is information (WEB-272)', () => {
  it('shows the rate-limit answer in blue and the hand finish with its cost', () => {
    setup(
      {
        kind: 'refused',
        error: new ApiClientError(429, {
          code: ErrorCode.ROUTE_GENERATOR_RATE_LIMITED,
        } as ConstructorParameters<typeof ApiClientError>[1]),
        notAsked: false,
      },
      { cost: { kind: 'counted', limit: 20, remaining: 12 } }
    )
    const alert = screen.getByTestId('sheet-route-0-finish-refusal')
    expect(alert.getAttribute('style') ?? '').toContain('blue')
    expect(text('sheet-route-0-finish-byhand-cost')).toContain('1 des 20')
  })
})
