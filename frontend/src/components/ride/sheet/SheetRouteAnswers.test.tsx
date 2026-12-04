import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RouteRetouchOfferDto, RouteRetouchRequest } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  offers: {} as Record<string, unknown>,
  retouch: { data: undefined, error: null, isFetching: false, isPlaceholder: false } as Record<
    string,
    unknown
  >,
  requests: [] as Array<unknown>,
  derive: undefined as Record<string, unknown> | undefined,
}))
vi.mock('../routeMenu/useDeriveOffers', () => ({
  useDeriveOffers: (_team: string, slugs: string[], enabled: boolean) => ({
    offers: new Map(
      enabled ? slugs.flatMap((s) => (state.offers[s] ? [[s, state.offers[s]]] : [])) : []
    ),
    isPending: false,
  }),
}))
vi.mock('../../routeRetouch/useRouteRetouch', () => ({
  useRouteRetouch: (_team: string, _slug: string, request: unknown) => {
    state.requests.push(request)
    return { slow: false, refetch: vi.fn(), ...state.retouch }
  },
}))
vi.mock('../../routeRetouch/RouteDeriveModal', () => ({
  RouteDeriveModal: (props: Record<string, unknown>) => {
    state.derive = props
    return <div data-testid="derive-modal" />
  },
}))

import { SheetRouteAnswers } from './SheetRouteAnswers'
import type { SheetRouteCore } from './useSheetRouteActions'

const OFFER: RouteRetouchOfferDto = {
  available: true,
  operations: ['RESIZE'],
  originalDistanceM: 84_000,
  minDistanceKm: 58.8,
  maxDistanceKm: 109.2,
  minChangeKm: 1,
  maxChangeShare: 0.3,
}

function makeRoutes(over: { cost?: SheetRouteCore['creation']['cost']; sameAs?: boolean } = {}) {
  const fns = {
    setTargetRoute: vi.fn(),
    openPanel: vi.fn(),
    fromPolyline: vi.fn(async () => undefined),
  }
  const routes = {
    team: { slug: 'club' },
    context: { teamSlug: 'club' },
    creation: {
      cost: over.cost ?? { kind: 'counted', limit: 20, remaining: 3 },
      pending: null,
      fromPolyline: fns.fromPolyline,
      surfaceFor: (_t: unknown, fallback?: string) => fallback ?? 'ROAD',
    },
    sameAsFor: () =>
      over.sameAs === false
        ? []
        : [{ key: '0', label: 'Route 1', routeSlug: 'r1', distanceM: 84_000 }],
    variantSourcesFor: () => [{ key: '0', label: 'Route 1', routeSlug: 'r1', distanceM: 84_000 }],
    routeInfo: () => ({ name: 'Boucle du lac', surfaceType: 'GRAVEL', mark: 'm' }),
    setTargetRoute: fns.setTargetRoute,
    openPanel: fns.openPanel,
    busy: false,
    keyOf: (index: number) => `g${index}`,
    reveal: { request: vi.fn(), busy: { current: false } },
  } as unknown as SheetRouteCore
  return { routes, ...fns }
}

function renderAnswers(routes: SheetRouteCore) {
  render(
    <MantineProvider>
      <SheetRouteAnswers index={2} routes={routes} />
    </MantineProvider>
  )
}

const norm = (text: string | null) => (text ?? '').replace(/[\u00a0\u202f]/g, ' ')

const proposal = {
  operation: 'RESIZE',
  originalDistanceM: 84_000,
  originalAscentM: 1000,
  candidates: [{ polyline: '_p~iF~ps|U', distanceM: 61_000, ascentM: 700, keptShare: 0.75 }],
}

beforeEach(() => {
  state.offers = { r1: OFFER }
  state.retouch = { data: undefined, error: null, isFetching: false, isPlaceholder: false }
  state.requests = []
  state.derive = undefined
})
afterEach(cleanup)

describe('SheetRouteAnswers (WEB-250)', () => {
  it('answers in this order: the same route, a shorter variant, another route', () => {
    renderAnswers(makeRoutes().routes)
    const ids = ['sheet-answer-2-same-0', 'sheet-answer-2-variant-0', 'sheet-answer-2-other'].map(
      (id) => screen.getByTestId(id)
    )
    expect(ids[0].compareDocumentPosition(ids[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(ids[1].compareDocumentPosition(ids[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(norm(ids[0].textContent)).toBe('Le même que Route 1, 84,0 km')
    expect(screen.getByText('Une variante plus courte du parcours de Route 1')).toBeTruthy()
    expect(
      norm(
        (screen.getByTestId('sheet-answer-2-variant-0-60') as HTMLInputElement).labels![0]
          .textContent
      )
    ).toBe('60,0 km')
    expect(screen.getByTestId('sheet-answer-2-variant-0-70')).toBeTruthy()
  })

  it('shows nothing for an offer the engine does not make', () => {
    for (const unavailableReason of ['UNSUPPORTED', 'ENGINE_UNAVAILABLE', 'NOT_ALLOWED']) {
      state.offers = { r1: { available: false, operations: [], unavailableReason } }
      renderAnswers(makeRoutes().routes)
      expect(screen.queryByTestId('sheet-answer-2-variant-0')).toBeNull()
      expect(screen.queryByTestId('sheet-answer-2-not-ready')).toBeNull()
      cleanup()
    }
    state.offers = { r1: { ...OFFER, operations: ['MOVE_END'] } }
    renderAnswers(makeRoutes().routes)
    expect(screen.queryByTestId('sheet-answer-2-variant-0')).toBeNull()
  })

  it('says a route still being analysed in a sentence, with no button', () => {
    state.offers = { r1: { available: false, operations: [], unavailableReason: 'NOT_READY' } }
    renderAnswers(makeRoutes().routes)
    const phrase = screen.getByTestId('sheet-answer-2-not-ready')
    expect(phrase.textContent).toContain('en cours d’analyse'.replace('’', "'"))
    expect(phrase.querySelector('button')).toBeNull()
    expect(screen.queryByTestId('sheet-answer-2-variant-0-60')).toBeNull()
  })

  it('hides the variant when the quota is spent, which the retouch would refuse', () => {
    renderAnswers(makeRoutes({ cost: { kind: 'spent' } }).routes)
    expect(screen.queryByTestId('sheet-answer-2-variant-0')).toBeNull()
    expect(screen.getByTestId('sheet-answer-2-same-0')).toBeTruthy()
    expect(screen.getByTestId('sheet-answer-2-other')).toBeTruthy()
  })

  it('takes the same route in one click, and opens the panel for another', () => {
    const { routes, setTargetRoute, openPanel } = makeRoutes()
    renderAnswers(routes)
    fireEvent.click(screen.getByTestId('sheet-answer-2-same-0'))
    expect(setTargetRoute).toHaveBeenCalledWith({ indices: [2] }, 'r1')
    fireEvent.click(screen.getByTestId('sheet-answer-2-other'))
    expect(openPanel).toHaveBeenCalledWith({ indices: [2] }, 'add')
  })

  it('asks nothing until a distance is chosen, then asks for it', () => {
    renderAnswers(makeRoutes().routes)
    expect(state.requests.every((r) => r === undefined)).toBe(true)
    fireEvent.click(screen.getByTestId('sheet-answer-2-variant-0-60'))
    const request = state.requests.at(-1) as RouteRetouchRequest
    expect(request).toMatchObject({ targetDistanceKm: 60, seed: 0 })
  })

  it('shows the proposal before → after, with what it shares, and creates it with its lineage', () => {
    state.retouch = { ...state.retouch, data: proposal }
    const { routes, fromPolyline } = makeRoutes()
    renderAnswers(routes)
    fireEvent.click(screen.getByTestId('sheet-answer-2-variant-0-60'))
    const text = norm(screen.getByTestId('sheet-answer-2-variant-proposal').textContent)
    expect(text).toContain('Proposition : 84,0 km → 61,0 km')
    expect(text).toContain('1 000 m → 700 m de dénivelé')
    expect(text).toContain('63,0 km en commun')
    fireEvent.click(screen.getByTestId('sheet-answer-2-variant-use'))
    expect(fromPolyline).toHaveBeenCalledWith({ indices: [2] }, '_p~iF~ps|U', 'GRAVEL', {
      parentSlug: 'r1',
      parentName: 'Boucle du lac',
      sharedM: 63_000,
    })
  })

  it('asks for other proposals with the next seed', () => {
    state.retouch = { ...state.retouch, data: proposal }
    renderAnswers(makeRoutes().routes)
    fireEvent.click(screen.getByTestId('sheet-answer-2-variant-0-60'))
    fireEvent.click(screen.getByRole('button', { name: 'Autres propositions' }))
    expect(state.requests.at(-1)).toMatchObject({ targetDistanceKm: 60, seed: 1 })
  })

  it('words a refusal in blue with the way on: other proposals, another route', () => {
    state.retouch = {
      ...state.retouch,
      error: new ApiClientError(400, { code: 'ROUTE_RETOUCH_NO_SHORTER' } as never),
    }
    const { routes, openPanel } = makeRoutes()
    renderAnswers(routes)
    fireEvent.click(screen.getByTestId('sheet-answer-2-variant-0-60'))
    const refusal = screen.getByTestId('sheet-answer-2-variant-refusal')
    expect(refusal.textContent).toContain('ne se raccourcit pas')
    expect(refusal.getAttribute('style') ?? '').toContain('blue')
    expect(screen.getByRole('button', { name: 'Autres propositions' })).toBeTruthy()
    fireEvent.click(within(refusal).getByRole('button', { name: 'Un autre parcours' }))
    expect(openPanel).toHaveBeenCalledWith({ indices: [2] }, 'add')
  })

  it('opens the map for another distance, and creates what is chosen there with its share', () => {
    const { routes, fromPolyline } = makeRoutes()
    renderAnswers(routes)
    fireEvent.click(screen.getByTestId('sheet-answer-2-variant-0-other'))
    expect(screen.getByTestId('derive-modal')).toBeTruthy()
    const p = state.derive!
    expect(p.openLabel).toBe('Utiliser cette proposition')
    ;(p.onChoose as (c: unknown, a: unknown) => void)(
      { keptShare: 0.5 },
      { originalDistanceM: 80_000 }
    )
    ;(p.onOpen as (h: unknown) => void)({ polyline: 'abc', type: 'GRAVEL', distanceM: 60_000 })
    expect(fromPolyline).toHaveBeenCalledWith(
      { indices: [2] },
      'abc',
      'GRAVEL',
      expect.objectContaining({ parentSlug: 'r1', sharedM: 40_000 })
    )
  })
})
