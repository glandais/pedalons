import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { SheetFinishField } from './SheetFinishField'
import type { SheetRouteActions } from './useSheetRouteActions'

const recent = [
  { id: 'p3', name: 'Café de la Cale' },
  { id: 'p4', name: 'Saint-Malo' },
] as never

function setup(
  values: { startPlaceId?: string; endPlaceId?: string },
  opts: { eligible?: string[]; cost?: unknown; progress?: { done: number; count: number } } = {}
) {
  const setFieldValue = vi.fn()
  const routes = {
    creation: { cost: opts.cost ?? { kind: 'free' } },
    realign: {
      eligible: opts.eligible ?? [],
      ask: vi.fn(),
      progress: opts.progress ?? { done: 0, count: 0 },
    },
  }
  render(
    <MantineProvider>
      <SheetFinishField
        form={{ values, setFieldValue } as never}
        recent={recent}
        routes={routes as unknown as SheetRouteActions}
      />
    </MantineProvider>
  )
  return { setFieldValue, routes }
}

afterEach(cleanup)

describe('SheetFinishField (WEB-251)', () => {
  it('sets the finish place to a recent one, and empties it for « Retour au départ »', () => {
    const { setFieldValue } = setup({ startPlaceId: 'p1', endPlaceId: 'p3' })
    expect((screen.getByLabelText('Café de la Cale') as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByLabelText('Saint-Malo'))
    expect(setFieldValue).toHaveBeenLastCalledWith('endPlaceId', 'p4')
    fireEvent.click(screen.getByLabelText('Retour au départ'))
    expect(setFieldValue).toHaveBeenLastCalledWith('endPlaceId', undefined)
  })

  it('selects « Retour au départ » when there is no finish, or when it is the start', () => {
    setup({ startPlaceId: 'p1' })
    expect((screen.getByLabelText('Retour au départ') as HTMLInputElement).checked).toBe(true)
    cleanup()
    setup({ startPlaceId: 'p1', endPlaceId: 'p1' })
    expect((screen.getByLabelText('Retour au départ') as HTMLInputElement).checked).toBe(true)
  })

  it('offers « Recaler les N parcours » from two routes, with its cost before the button', () => {
    const { routes } = setup(
      { startPlaceId: 'p1', endPlaceId: 'p3' },
      { eligible: ['a', 'b', 'c'], cost: { kind: 'counted', limit: 20, remaining: 2 } }
    )
    const all = screen.getByTestId('sheet-finish-all')
    expect(all.textContent).toContain('3 demandes au moteur, une par parcours')
    expect(all.textContent).toContain('Il en reste 2')
    expect(all.textContent).toContain('toutes les propositions ne pourront pas être acceptées')
    fireEvent.click(screen.getByTestId('sheet-finish-all-ask'))
    expect(routes.realign.ask).toHaveBeenCalledWith(['a', 'b', 'c'])
  })

  it('has no button for one route, and no quota sentence when the plan is free', () => {
    setup({ endPlaceId: 'p3' }, { eligible: ['a'] })
    expect(screen.queryByTestId('sheet-finish-all')).toBeNull()
    cleanup()
    setup({ endPlaceId: 'p3' }, { eligible: ['a', 'b'] })
    expect(screen.getByTestId('sheet-finish-all').textContent).not.toContain('enregistrements')
  })

  it('announces the progress of the requests', () => {
    setup({ endPlaceId: 'p3' }, { progress: { done: 1, count: 3 } })
    expect(screen.getByTestId('sheet-finish-progress').textContent).toBe('Réponses : 1 sur 3')
  })
})
