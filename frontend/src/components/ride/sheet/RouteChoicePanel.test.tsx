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
  routes: [] as unknown[],
  total: undefined as number | undefined,
}))
vi.mock('@/api/endpoints/routes/routes', () => ({
  useListRoutes: (
    _team: string,
    params: ListRoutesParams,
    options?: { query?: { enabled?: boolean } }
  ) => {
    lists.calls.push({ params, enabled: options?.query?.enabled })
    const routes = lists.routes
    return {
      data: { routes, total: lists.total ?? routes.length },
      isPending: false,
      isFetching: false,
    }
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
  practice?: 'GRAVEL' | 'ROAD' | undefined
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
  const ui = (r: SheetRouteCore) => (
    <MantineProvider>
      <RouteChoicePanel
        request={{ target: { indices: [0] }, intent }}
        onClose={onClose}
        routes={r}
      />
    </MantineProvider>
  )
  const view = render(ui(routes))
  return { onClose, rerender: (r: SheetRouteCore) => view.rerender(ui(r)) }
}

const lastCall = () => lists.calls.at(-1)!

beforeEach(() => {
  lists.calls = []
  lists.routes = []
  lists.total = undefined
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('RouteChoicePanel (WEB-250)', () => {
  it('says what it knows of the ride, and lists the routes from the start with the practice and the wind preselected', () => {
    renderPanel(makeRoutes({ practice: 'GRAVEL' }).routes)
    expect(screen.getByTestId('sheet-panel-context').textContent).toBe(
      'Parc de la Tête d’Or, en boucle · 5 déc. · vent : Ouest, 18 km/h'
    )
    const { params } = lastCall()
    expect(params).toMatchObject({
      nearLat: 45.7,
      nearLon: 4.8,
      nearRadius: 300,
      nearType: 'START',
      surfaceType: ['GRAVEL', 'MIXED'],
      windDirection: 'WEST',
      sortBy: 'LAST_USED',
      sortDir: 'ASC',
      page: 0,
      size: 10,
      view: 'COMPACT',
    })
    expect(params).not.toHaveProperty('minDistance')
    expect(params).not.toHaveProperty('search')
    expect((screen.getByTestId('sheet-panel-practice-GRAVEL') as HTMLInputElement).checked).toBe(
      true
    )
    expect((screen.getByTestId('sheet-panel-wind') as HTMLSelectElement).value).toBe('WEST')
    expect(screen.getByRole('option', { name: 'Ouest (vent prévu)' })).toBeTruthy()
  })

  it('leaves the ride being filled in out of the last use, once its draft exists (WEB-260)', () => {
    renderPanel(makeRoutes({}).routes)
    expect(lastCall().params).not.toHaveProperty('lastUsedExceptRide')
    cleanup()
    renderPanel(makeRoutes({ context: { rideSlug: 'sortie-du-5' } }).routes)
    expect(lastCall().params).toMatchObject({
      lastUsedExceptRide: 'sortie-du-5',
      sortBy: 'LAST_USED',
    })
  })

  it('preselects nothing when the practice and the wind are unknown', () => {
    renderPanel(makeRoutes({ context: { wind: undefined, windSpeedText: undefined } }).routes)
    const { params } = lastCall()
    expect(params).not.toHaveProperty('surfaceType')
    expect(params).not.toHaveProperty('windDirection')
    expect((screen.getByTestId('sheet-panel-wind') as HTMLSelectElement).value).toBe('')
  })

  it('sorts by the latest modified, the only choice without the right to sort by last use', () => {
    renderPanel(makeRoutes({ context: { canSortByLastUsed: false } }).routes)
    expect(lastCall().params).toMatchObject({ sortBy: 'DATE_TIME', sortDir: 'DESC' })
    const sort = screen.getByTestId('sheet-panel-sort') as HTMLSelectElement
    expect(Array.from(sort.options).map((o) => o.value)).toEqual(['recent'])
    cleanup()
    renderPanel(makeRoutes({}).routes)
    const both = screen.getByTestId('sheet-panel-sort') as HTMLSelectElement
    expect(Array.from(both.options).map((o) => o.value)).toEqual(['reuse', 'recent'])
    fireEvent.change(both, { target: { value: 'recent' } })
    expect(lastCall().params).toMatchObject({ sortBy: 'DATE_TIME', sortDir: 'DESC' })
  })

  it('takes the union of the practices chosen, and none means no filter', () => {
    renderPanel(makeRoutes({}).routes)
    expect(lastCall().params).not.toHaveProperty('surfaceType')
    fireEvent.click(screen.getByTestId('sheet-panel-practice-ROAD'))
    expect(lastCall().params.surfaceType).toEqual(['ROAD'])
    fireEvent.click(screen.getByTestId('sheet-panel-practice-MTB'))
    expect(lastCall().params.surfaceType).toEqual(['ROAD', 'MTB'])
    fireEvent.click(screen.getByTestId('sheet-panel-practice-ROAD'))
    fireEvent.click(screen.getByTestId('sheet-panel-practice-MTB'))
    expect(lastCall().params).not.toHaveProperty('surfaceType')
  })

  it('narrows the list to the distance wanted and the wind chosen', () => {
    renderPanel(makeRoutes({}).routes)
    fireEvent.click(screen.getByTestId('sheet-panel-distance-60'))
    expect(lastCall().params).toMatchObject({ minDistance: 51_000, maxDistance: 69_000 })
    fireEvent.click(screen.getByTestId('sheet-panel-distance-any'))
    expect(lastCall().params).not.toHaveProperty('minDistance')
    fireEvent.change(screen.getByTestId('sheet-panel-wind'), { target: { value: 'EAST' } })
    expect(lastCall().params.windDirection).toBe('EAST')
    fireEvent.change(screen.getByTestId('sheet-panel-wind'), { target: { value: '' } })
    expect(lastCall().params).not.toHaveProperty('windDirection')
  })

  it('covers the whole library, with no proximity, while the ride has no start place', () => {
    renderPanel(makeRoutes({ context: { start: undefined, startName: undefined } }).routes)
    expect(lastCall().params).not.toHaveProperty('nearLat')
    expect(lastCall().params).not.toHaveProperty('nearType')
    expect(screen.getByTestId('sheet-panel-no-start')).toBeTruthy()
    expect(screen.queryByTestId('sheet-panel-near-start')).toBeNull()
  })

  it('says the list holds only the routes that start near the ride start (WEB-278)', () => {
    renderPanel(makeRoutes({}).routes)
    expect(screen.getByTestId('sheet-panel-near-start').textContent).toContain(
      'près du départ de la sortie'
    )
    expect(screen.queryByTestId('sheet-panel-no-start')).toBeNull()
  })

  it('searches by name in the same list, and goes back to the first page on any filter change', () => {
    lists.routes = [route('lac')]
    lists.total = 25
    renderPanel(makeRoutes({}).routes)
    fireEvent.click(screen.getByLabelText('Page suivante'))
    expect(lastCall().params.page).toBe(1)
    fireEvent.change(screen.getByPlaceholderText('Rechercher un parcours…'), {
      target: { value: 'lac' },
    })
    expect(lastCall().params).toMatchObject({ search: 'lac', page: 0 })
    fireEvent.click(screen.getByLabelText('Page suivante'))
    expect(lastCall().params.page).toBe(1)
    fireEvent.click(screen.getByTestId('sheet-panel-practice-ROAD'))
    expect(lastCall().params.page).toBe(0)
    fireEvent.click(screen.getByLabelText('Page suivante'))
    expect(lastCall().params.page).toBe(1)
    fireEvent.change(screen.getByTestId('sheet-panel-sort'), { target: { value: 'recent' } })
    expect(lastCall().params.page).toBe(0)
    expect(screen.getByTestId('sheet-panel-row-lac')).toBeTruthy()
  })

  it('says no route matches and clears the filters from there', () => {
    renderPanel(makeRoutes({ practice: 'ROAD' }).routes)
    expect(screen.getByTestId('sheet-panel-empty').textContent).toContain(
      'Aucun parcours ne correspond.'
    )
    fireEvent.click(screen.getByTestId('sheet-panel-clear'))
    const { params } = lastCall()
    expect(params).not.toHaveProperty('surfaceType')
    expect(params).not.toHaveProperty('windDirection')
    expect(params).not.toHaveProperty('minDistance')
  })

  it('says nothing leaves from here when no filter is set and the list is empty', () => {
    renderPanel(makeRoutes({ context: { wind: undefined, windSpeedText: undefined } }).routes)
    expect(screen.getByTestId('sheet-panel-empty-unfiltered').textContent).toContain(
      'ne part de ce lieu'
    )
  })

  it('preselects the forecast wind when it arrives after the panel opened, unless chosen', () => {
    const { routes } = makeRoutes({ context: { wind: undefined, windSpeedText: undefined } })
    const view = renderPanel(routes)
    expect(lastCall().params).not.toHaveProperty('windDirection')
    const late = makeRoutes({}).routes
    view.rerender(late)
    expect(lastCall().params.windDirection).toBe('WEST')
  })

  it('gives the route chosen to the target and closes; the current route is only marked', () => {
    lists.routes = [route('current'), route('autre')]
    const { routes, setTargetRoute } = makeRoutes({})
    const { onClose } = renderPanel(routes)
    expect(screen.queryByTestId('sheet-panel-use-current')).toBeNull()
    expect(screen.getByText('Parcours actuel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('sheet-panel-use-autre'))
    expect(setTargetRoute).toHaveBeenCalledWith({ indices: [0] }, 'autre')
    expect(onClose).toHaveBeenCalled()
  })

  it('tells when a route was last ridden and how it suits the wind', () => {
    lists.routes = [
      route('a', { lastUsedAt: '2026-09-30T08:00:00Z', windDirection: 'WEST' }),
      route('b', { windDirection: 'EAST' }),
    ]
    renderPanel(makeRoutes({}).routes)
    expect(screen.getByTestId('sheet-panel-row-a').textContent).toContain('Roulé il y a 9 semaines')
    expect(screen.getByTestId('sheet-panel-row-a-wind').textContent).toBe('Retour vent de dos')
    expect(screen.getByTestId('sheet-panel-row-b-wind').textContent).toBe('Retour vent de face')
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
      'Garder un parcours proposé ou tracé compte 1 des 20 enregistrements du mois. Il en reste 3.'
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
