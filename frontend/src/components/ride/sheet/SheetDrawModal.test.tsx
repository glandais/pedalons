import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider, Menu, getDefaultZIndex } from '@mantine/core'
import type { ReactNode } from 'react'
import type { TeamDetailDto } from '@/api/dto'
import type { ComponentProps } from 'react'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const seen = vi.hoisted(() => ({
  props: undefined as Record<string, unknown> | undefined,
  appendPoint: vi.fn(),
}))
/** What the two reads of a seed route answer beside their data; reset after each test. */
const reads = vi.hoisted(() => ({
  route: {} as Record<string, unknown>,
  state: {} as Record<string, unknown>,
}))
const seed = vi.hoisted(() => ({
  route: {
    permissions: { canEdit: true },
    tracks: [{ line: { coordinates: [[4.8, 45.7]] } }],
    waypoints: [{ id: 'w' }],
  } as unknown,
}))
vi.mock('../../planner/RoutePlannerField', () => ({
  RoutePlannerField: (props: {
    onPointsChange: (points: unknown[]) => void
    plannerRef?: { current: unknown }
    touchMenuItems?: ReactNode
  }) => {
    seen.props = props as unknown as Record<string, unknown>
    if (props.plannerRef) {
      props.plannerRef.current = { snapshot: vi.fn(), appendPoint: seen.appendPoint }
    }
    return (
      <>
        <button onClick={() => props.onPointsChange([{}, {}])}>draw two points</button>
        {/* « Plus d'actions » of the fullscreen editor on a finger, kept open */}
        <Menu opened>
          <Menu.Target>
            <button>more actions</button>
          </Menu.Target>
          <Menu.Dropdown>{props.touchMenuItems}</Menu.Dropdown>
        </Menu>
      </>
    )
  },
}))
vi.mock('@/api/endpoints/routes/routes', () => ({
  useGetRoute: () => ({ data: seed.route, isLoading: false, refetch: vi.fn(), ...reads.route }),
  useGetRoutePlannerState: () => ({
    data: { state: { saved: true } },
    isLoading: false,
    refetch: vi.fn(),
    ...reads.state,
  }),
}))

import { SheetDrawModal } from './SheetDrawModal'

const team = { slug: 'club', geometry: { coordinates: [4.8, 45.7] } } as unknown as TeamDetailDto

function renderModal(onClose = vi.fn()) {
  render(
    <MantineProvider>
      <SheetDrawModal opened onClose={onClose} team={team} title="Tracer" onDone={vi.fn()} />
    </MantineProvider>
  )
  return onClose
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  reads.route = {}
  reads.state = {}
  seen.props = undefined
})

describe('SheetDrawModal (WEB-250)', () => {
  it('opens the planner on the track of a seed route to finish it by hand (WEB-251)', () => {
    render(
      <MantineProvider>
        <SheetDrawModal
          opened
          onClose={vi.fn()}
          team={team}
          title="Finir"
          seedRouteSlug="r1"
          onDone={vi.fn()}
        />
      </MantineProvider>
    )
    expect(seen.props).toMatchObject({
      initialTrack: [[4.8, 45.7]],
      initialWaypoints: [{ id: 'w' }],
      initialState: { saved: true },
    })
  })

  it.each(['route', 'state'] as const)(
    'does not open the planner over a %s held back offline (WEB-397)',
    (read) => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      reads[read] = { data: undefined, isPending: true, isPaused: true }
      render(
        <MantineProvider>
          <SheetDrawModal
            opened
            onClose={vi.fn()}
            team={team}
            title="Finir"
            seedRouteSlug="r1"
            onDone={vi.fn()}
          />
        </MantineProvider>
      )
      expect(screen.getByText('Pas de connexion')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy()
      expect(seen.props).toBeUndefined()
    }
  )

  it('opens an empty planner without a seed route', () => {
    renderModal()
    expect(seen.props?.initialTrack).toBeUndefined()
    expect(seen.props?.initialState).toBeUndefined()
  })

  it('closes at once when nothing is drawn', () => {
    const onClose = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('asks before leaving a drawing, above the full-screen planner, and Escape does not close it', async () => {
    const onClose = renderModal()
    fireEvent.click(screen.getByText('draw two points'))
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    const question = await screen.findByText('Quitter sans enregistrer ?')
    const dialogs = screen.getAllByRole('dialog')
    const root = (el: HTMLElement) => el.closest('.mantine-Modal-root') as HTMLElement
    const zIndexes = dialogs.map((d) => Number(root(d)?.style.getPropertyValue('--mb-z-index')))
    expect(question).toBeTruthy()
    expect(Math.max(...zIndexes)).toBe(400)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })

  it("stays under the planner's fullscreen editor, a modal of Mantine's default layer (WEB-260)", () => {
    renderModal()
    const window = screen
      .getByRole('dialog', { name: 'Tracer' })
      .closest('.mantine-Modal-root') as HTMLElement
    // On a finger the planner draws in a fullscreen Modal.Root left on the default layer, mounted
    // after this window: above it, the window covered the editor and no tap reached its map
    expect(Number(window.style.getPropertyValue('--mb-z-index'))).toBeLessThanOrEqual(
      getDefaultZIndex('modal')
    )
  })

  describe("the ride's start and finish (WEB-260)", () => {
    const start = { lng: 4.8, lat: 45.7 }
    const finish = { lng: 4.9, lat: 45.8 }
    const renderWith = (props: Partial<ComponentProps<typeof SheetDrawModal>>) =>
      render(
        <MantineProvider>
          <SheetDrawModal
            opened
            onClose={vi.fn()}
            team={team}
            title="Tracer"
            onDone={vi.fn()}
            {...props}
          />
        </MantineProvider>
      )

    it("starts a new drawing on the ride's start", () => {
      renderWith({ start })
      expect(seen.props?.initialStart).toEqual(start)
    })

    it('leaves a seeded track its own start', () => {
      renderWith({ start, seedRouteSlug: 'r1' })
      expect(seen.props?.initialStart).toBeUndefined()
      expect(seen.props?.initialTrack).toEqual([[4.8, 45.7]])
    })

    it('adds the finish at the end, once a first leg is drawn', () => {
      seen.appendPoint.mockReset()
      renderWith({ start, finish })
      const button = screen.getByTestId('sheet-draw-finish')
      expect(button.textContent).toBe("Finir à l'arrivée")
      expect((button as HTMLButtonElement).disabled).toBe(true)
      fireEvent.click(screen.getByText('draw two points'))
      expect((button as HTMLButtonElement).disabled).toBe(false)
      fireEvent.click(button)
      expect(seen.appendPoint).toHaveBeenCalledWith(finish)
    })

    it('offers it to finish a seeded track by hand too', () => {
      renderWith({ start, finish, seedRouteSlug: 'r1' })
      expect(screen.getByTestId('sheet-draw-finish')).toBeTruthy()
    })

    it('shows no button without a placed finish, as for a loop', () => {
      renderWith({ start })
      expect(screen.queryByTestId('sheet-draw-finish')).toBeNull()
      expect(screen.queryByTestId('sheet-draw-finish-menu')).toBeNull()
    })

    it("offers it in « Plus d'actions » of the editor on a finger, under the same rules", () => {
      seen.appendPoint.mockReset()
      renderWith({ start, finish })
      const item = screen.getByTestId('sheet-draw-finish-menu')
      expect(item.textContent).toBe("Finir à l'arrivée")
      expect(item).toBeDisabled()
      fireEvent.click(screen.getByText('draw two points'))
      expect(screen.getByTestId('sheet-draw-finish-menu')).not.toBeDisabled()
      fireEvent.click(screen.getByTestId('sheet-draw-finish-menu'))
      expect(seen.appendPoint).toHaveBeenCalledWith(finish)
    })
  })
})
