import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { ListRoutesParams, RouteDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@mantine/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mantine/hooks')>()),
  useDebouncedValue: (value: unknown) => [value],
}))

const lists = vi.hoisted(() => ({
  calls: [] as Array<{ params: ListRoutesParams; enabled: boolean | undefined }>,
  team: [] as unknown[],
  bank: [] as unknown[],
}))
vi.mock('@/api/endpoints/routes/routes', () => ({
  useListRoutes: (
    _team: string,
    params: ListRoutesParams,
    options?: { query?: { enabled?: boolean } }
  ) => {
    lists.calls.push({ params, enabled: options?.query?.enabled })
    const routes = params.search !== undefined ? lists.bank : lists.team
    return { data: { routes, total: routes.length }, isPending: false, isFetching: false }
  },
}))

import { RouteChoicePanel } from './RouteChoicePanel'
import type { SheetRouteCore } from './useSheetRouteActions'

const NOW = new Date('2026-12-02T12:00:00Z').getTime()

const route = (slug: string, over: Record<string, unknown> = {}) =>
  ({
    slug,
    name: `Route ${slug}`,
    distance: 61_000,
    elevationGain: 800,
    ...over,
  }) as unknown as RouteDto

function makeRoutes(over: {
  context?: Partial<SheetRouteCore['context']>
  cost?: SheetRouteCore['creation']['cost']
  practice?: 'GRAVEL' | undefined
  sameAs?: SheetRouteCore['sameAsFor'] extends (...a: never) => infer R ? R : never
  quota?: unknown
}) {
  const fns = {
    setTargetRoute: vi.fn(),
    openGenerator: vi.fn(),
    openDraw: vi.fn(),
    importGpx: vi.fn(),
  }
  const routes = {
    team: {
      name: 'Vélo Club',
      plannerQuota: over.quota ?? { limit: 20, used: 17, resetsOn: '2027-01-01' },
    },
    context: {
      start: { lat: 45.7, lng: 4.8 },
      end: undefined,
      startName: 'Parc de la Tête d’Or',
      dateLabel: '5 déc.',
      wind: 'WEST',
      windSpeedText: '18 km/h',
      canSortByLastUsed: true,
      teamSlug: 'club',
      weatherPoint: { lat: 45.7, lng: 4.8 },
      unplaced: {},
      longestKm: 84,
      ...over.context,
    },
    creation: {
      cost: over.cost ?? { kind: 'counted', limit: 20, remaining: 3 },
      pending: null,
      importGpx: fns.importGpx,
    },
    targetInfo: () => ({
      subject: 'Groupe A',
      practice: over.practice,
      routeSlug: 'current',
    }),
    sameAsFor: () => over.sameAs ?? [],
    setTargetRoute: fns.setTargetRoute,
    openGenerator: fns.openGenerator,
    openDraw: fns.openDraw,
    busy: false,
  } as unknown as SheetRouteCore
  return { routes, ...fns }
}

function renderPanel(routes: SheetRouteCore, intent: 'add' | 'changeBlock' | 'splitGroup' = 'add') {
  const onClose = vi.fn()
  render(
    <MantineProvider>
      <RouteChoicePanel
        request={{ target: { indices: [0] }, intent }}
        onClose={onClose}
        routes={routes}
      />
    </MantineProvider>
  )
  return { onClose }
}

const teamCall = () => lists.calls.filter((c) => c.params.search === undefined).at(-1)!
const bankCall = () => lists.calls.filter((c) => c.params.search !== undefined).at(-1)

beforeEach(() => {
  lists.calls = []
  lists.team = []
  lists.bank = []
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('RouteChoicePanel (WEB-250)', () => {
  it('says what it knows of the ride, and lists the team routes from the start by proximity, practice and last use', () => {
    renderPanel(makeRoutes({ practice: 'GRAVEL' }).routes)
    expect(screen.getByTestId('sheet-panel-context').textContent).toBe(
      'Parc de la Tête d’Or, en boucle · 5 déc. · vent : Ouest, 18 km/h'
    )
    const { params, enabled } = teamCall()
    expect(enabled).toBe(true)
    expect(params).toMatchObject({
      nearLat: 45.7,
      nearLon: 4.8,
      nearRadius: 300,
      nearType: 'START',
      surfaceType: ['GRAVEL', 'MIXED'],
      sortBy: 'LAST_USED',
      sortDir: 'ASC',
      size: 5,
      view: 'COMPACT',
    })
    expect(params).not.toHaveProperty('windDirection')
    expect(params).not.toHaveProperty('minDistance')
  })

  it('narrows the list to the distance wanted', () => {
    renderPanel(makeRoutes({}).routes)
    fireEvent.click(screen.getByTestId('sheet-panel-distance-60'))
    expect(teamCall().params).toMatchObject({ minDistance: 51_000, maxDistance: 69_000 })
    fireEvent.click(screen.getByTestId('sheet-panel-distance-any'))
    expect(teamCall().params).not.toHaveProperty('minDistance')
  })

  it('asks nothing of the team without a start place, and says so', () => {
    renderPanel(makeRoutes({ context: { start: undefined, startName: undefined } }).routes)
    expect(teamCall().enabled).toBe(false)
    expect(
      screen.getByText('Choisissez un lieu de départ pour voir les parcours qui en partent.')
    ).toBeTruthy()
  })

  it('searches the whole library only once something is typed, with the search alone', () => {
    lists.bank = [route('banque')]
    renderPanel(makeRoutes({}).routes)
    expect(bankCall()?.enabled).toBe(false)
    expect(screen.queryByTestId('sheet-panel-row-banque')).toBeNull()
    fireEvent.change(screen.getByPlaceholderText('Rechercher un parcours…'), {
      target: { value: 'lac' },
    })
    const call = bankCall()!
    expect(call.enabled).toBe(true)
    expect(call.params).toEqual({
      page: 0,
      size: 10,
      excludeDeleted: true,
      view: 'COMPACT',
      search: 'lac',
    })
    expect(screen.getByTestId('sheet-panel-row-banque')).toBeTruthy()
  })

  it('gives the route chosen to the target and closes; the current route is only marked', () => {
    lists.team = [route('current'), route('autre')]
    const { routes, setTargetRoute } = makeRoutes({})
    const { onClose } = renderPanel(routes)
    expect(screen.queryByTestId('sheet-panel-use-current')).toBeNull()
    expect(screen.getByText('Parcours actuel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('sheet-panel-use-autre'))
    expect(setTargetRoute).toHaveBeenCalledWith({ indices: [0] }, 'autre')
    expect(onClose).toHaveBeenCalled()
  })

  it('tells when a route was last ridden and how it suits the wind', () => {
    lists.team = [
      route('a', { lastUsedAt: '2026-09-30T08:00:00Z', windDirection: 'WEST' }),
      route('b', { windDirection: 'EAST' }),
    ]
    renderPanel(makeRoutes({}).routes)
    expect(screen.getByTestId('sheet-panel-row-a').textContent).toContain('Roulé il y a 9 semaines')
    expect(screen.getByTestId('sheet-panel-row-a-wind').textContent).toBe('Adapté au vent prévu')
    expect(screen.getByTestId('sheet-panel-row-b-wind').textContent).toBe(
      'Peu adapté au vent prévu'
    )
    expect(screen.getByTestId('sheet-panel-row-b').textContent).toContain('Jamais roulé')
  })

  it('offers the same route as another group in a change, not in an addition', () => {
    const sameAs = [{ key: '1', label: 'Groupe B', routeSlug: 'rb', distanceM: 61_000 }]
    const { routes, setTargetRoute } = makeRoutes({ sameAs })
    const { onClose } = renderPanel(routes, 'splitGroup')
    fireEvent.click(screen.getByTestId('sheet-panel-same-1'))
    expect(setTargetRoute).toHaveBeenCalledWith({ indices: [0] }, 'rb')
    expect(onClose).toHaveBeenCalled()
    cleanup()
    renderPanel(makeRoutes({ sameAs }).routes, 'add')
    expect(screen.queryByTestId('sheet-panel-same-1')).toBeNull()
  })

  it('says the cost in quota before the gesture, never for an unlimited plan', () => {
    renderPanel(makeRoutes({}).routes)
    expect(screen.getByTestId('sheet-panel-cost').textContent).toBe(
      'Proposer ou tracer compte 1 des 20 enregistrements du mois. Il en reste 3.'
    )
    cleanup()
    renderPanel(makeRoutes({ cost: { kind: 'free' } }).routes)
    expect(screen.queryByTestId('sheet-panel-cost')).toBeNull()
  })

  it('greys proposing and drawing when the quota is spent, but not importing', () => {
    const { routes, importGpx, openGenerator } = makeRoutes({
      cost: { kind: 'spent' },
      quota: { limit: 20, used: 20, resetsOn: '2027-01-01' },
    })
    renderPanel(routes)
    expect(screen.getByTestId('sheet-panel-generate').hasAttribute('disabled')).toBe(true)
    expect(screen.getByTestId('sheet-panel-draw').hasAttribute('disabled')).toBe(true)
    expect(screen.getByTestId('planner-quota-message')).toBeTruthy()
    fireEvent.click(screen.getByTestId('sheet-panel-generate'))
    expect(openGenerator).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('sheet-panel-import'))
    expect(importGpx).toHaveBeenCalledWith({ indices: [0] })
  })

  it('opens the generator on the distance chosen and facing the forecast wind', () => {
    const { routes, openGenerator } = makeRoutes({})
    renderPanel(routes)
    fireEvent.click(screen.getByTestId('sheet-panel-distance-80'))
    expect(screen.getByTestId('sheet-panel-generate').textContent).toContain(
      'Proposer 3 parcours de 80'
    )
    fireEvent.click(screen.getByTestId('sheet-panel-generate'))
    expect(openGenerator).toHaveBeenCalledWith({ indices: [0] }, { distanceKm: 80, bearing: 'W' })
  })

  it('starts the generator on the ride’s longest route, and drops the bearing when unticked', () => {
    const { routes, openGenerator } = makeRoutes({})
    renderPanel(routes)
    fireEvent.click(screen.getByLabelText('Partir face au vent (Ouest)'))
    fireEvent.click(screen.getByTestId('sheet-panel-generate'))
    expect(openGenerator).toHaveBeenCalledWith(
      { indices: [0] },
      { distanceKm: 84, bearing: undefined }
    )
  })

  it('does not offer a bearing when the end is far, which the engine would ignore', () => {
    renderPanel(makeRoutes({ context: { end: { lat: 46.5, lng: 4.8 }, endName: 'Mâcon' } }).routes)
    expect(screen.queryByTestId('sheet-panel-face-wind')).toBeNull()
  })

  it('opens the drawing and imports in the click', () => {
    const { routes, openDraw, importGpx } = makeRoutes({})
    renderPanel(routes)
    fireEvent.click(screen.getByTestId('sheet-panel-draw'))
    expect(openDraw).toHaveBeenCalledWith({ indices: [0] })
    fireEvent.click(screen.getByTestId('sheet-panel-import'))
    expect(importGpx).toHaveBeenCalledWith({ indices: [0] })
  })
})
