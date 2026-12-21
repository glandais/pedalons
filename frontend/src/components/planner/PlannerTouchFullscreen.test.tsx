import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import type { i18n as I18n } from 'i18next'
import { MantineProvider, Menu } from '@mantine/core'
import { RouterProfile } from '@/api/dto'
import type { RoutePlannerState } from '@/hooks/useRoutePlanner'
import { createServerI18n } from '@/i18n'
import { MapPanelContext, useMapPanelState } from '@/components/map/mapPanelState'
import { PlannerTouchFullscreen } from './PlannerTouchFullscreen'
import type { PlannerEditing } from './usePlannerEditing'

vi.mock('@/hooks/useUnits', () => ({
  useUnits: () => ({
    distance: (m: number) => `${(m / 1000).toFixed(1)} km`,
    elevation: (m: number) => `${m} m`,
  }),
}))

let i18n: I18n
beforeAll(async () => {
  // The real French catalogue: the end-to-end tests find these controls by these very names.
  i18n = await createServerI18n('fr')
})

function plannerOf(over: Partial<RoutePlannerState> = {}): RoutePlannerState {
  return {
    controlPoints: [{}, {}, {}],
    isLoading: false,
    error: null,
    canUndo: true,
    canRedo: false,
    undo: vi.fn(),
    redo: vi.fn(),
    directMode: false,
    setDirectMode: vi.fn(),
    routerProfile: RouterProfile.BIKE,
    setRouterProfile: vi.fn(),
    routerTuning: {},
    setRouterTuning: vi.fn(),
    resetRouterTuning: vi.fn(),
    recalcScope: { legs: 0, distance: 0, keeps: false },
    recalculated: false,
    recalculate: vi.fn(),
    colorBy: 'grade',
    setColorBy: vi.fn(),
    returnToStart: vi.fn(),
    canReturnToStart: true,
    canReverse: true,
    canOutAndBack: true,
    ...over,
  } as unknown as RoutePlannerState
}

const editing = {
  stripId: 'strip',
  stripCollapsed: true,
  toggleStrip: vi.fn(),
  handleClear: vi.fn(),
  handleReverse: vi.fn(),
  handleOutAndBack: vi.fn(),
  stats: undefined,
} as unknown as PlannerEditing

function Panels({ children }: { children: React.ReactNode }) {
  return <MapPanelContext.Provider value={useMapPanelState()}>{children}</MapPanelContext.Provider>
}

function setup(over: Partial<RoutePlannerState> = {}, menuItems?: React.ReactNode) {
  const planner = plannerOf(over)
  const onImport = vi.fn()
  render(
    <I18nextProvider i18n={i18n}>
      <MantineProvider>
        <Panels>
          <PlannerTouchFullscreen
            planner={planner}
            editing={editing}
            leading={null}
            title="Tracé"
            onImport={onImport}
            onDone={vi.fn()}
            menuItems={menuItems}
          >
            <div />
          </PlannerTouchFullscreen>
        </Panels>
      </MantineProvider>
    </I18nextProvider>
  )
  return { planner, onImport }
}

// The dropdown is still in its transition under jsdom: `hidden: true`, as the other menu tests
async function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: "Plus d'actions" }))
  return screen.findByRole('menuitem', { name: 'Retour au départ', hidden: true })
}

describe('PlannerTouchFullscreen « Plus d’actions » (WEB-100, B2a)', () => {
  afterEach(cleanup)

  it('replaces the import icon of the header; Clear stays beside it', () => {
    setup()
    expect(screen.queryByRole('button', { name: 'Importer un fichier GPX' })).toBeNull()
    expect(screen.getByRole('button', { name: "Plus d'actions" })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Effacer' })).toBeInTheDocument()
  })

  it('runs « Retour au départ » from the menu', async () => {
    const { planner } = setup()
    fireEvent.click(await openMenu())
    expect(planner.returnToStart).toHaveBeenCalledTimes(1)
  })

  it('opens the file picker from the menu', async () => {
    const { onImport } = setup()
    await openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Importer un fichier GPX', hidden: true }))
    expect(onImport).toHaveBeenCalledTimes(1)
  })

  it('adds the host’s items after « Retour au départ », and none by default (WEB-260)', async () => {
    const onFinish = vi.fn()
    setup({}, <Menu.Item onClick={onFinish}>Finir à l’arrivée</Menu.Item>)
    await openMenu()
    const items = screen.getAllByRole('menuitem', { hidden: true }).map((i) => i.textContent)
    expect(items).toEqual([
      'Retour au départ',
      'Inverser le sens',
      'Aller-retour',
      'Finir à l’arrivée',
      'Importer un fichier GPX',
    ])
    fireEvent.click(screen.getByRole('menuitem', { name: 'Finir à l’arrivée', hidden: true }))
    expect(onFinish).toHaveBeenCalledTimes(1)
    cleanup()
    setup()
    await openMenu()
    expect(screen.getAllByRole('menuitem', { hidden: true })).toHaveLength(4)
  })

  it('disables « Retour au départ » when not allowed, the import while a calculation runs', async () => {
    setup({ canReturnToStart: false, isLoading: true })
    expect(await openMenu()).toBeDisabled()
    expect(
      screen.getByRole('menuitem', { name: 'Importer un fichier GPX', hidden: true })
    ).toBeDisabled()
  })
})

describe('PlannerTouchFullscreen reverse and out-and-back (WEB-350)', () => {
  afterEach(cleanup)

  it('lists them after « Retour au départ », before the import', async () => {
    setup()
    await openMenu()
    expect(
      screen.getAllByRole('menuitem', { hidden: true }).map((item) => item.textContent)
    ).toEqual(['Retour au départ', 'Inverser le sens', 'Aller-retour', 'Importer un fichier GPX'])
  })

  it('runs them through the editing, which warns about one-way streets', async () => {
    setup()
    await openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Inverser le sens', hidden: true }))
    expect(editing.handleReverse).toHaveBeenCalledTimes(1)
    await openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Aller-retour', hidden: true }))
    expect(editing.handleOutAndBack).toHaveBeenCalledTimes(1)
  })

  it('disables them when not allowed', async () => {
    setup({ canReverse: false, canOutAndBack: false })
    await openMenu()
    expect(screen.getByRole('menuitem', { name: 'Inverser le sens', hidden: true })).toBeDisabled()
    expect(screen.getByRole('menuitem', { name: 'Aller-retour', hidden: true })).toBeDisabled()
  })
})
