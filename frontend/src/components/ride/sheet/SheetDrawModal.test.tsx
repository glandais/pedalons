import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('../../planner/RoutePlannerField', () => ({
  RoutePlannerField: (props: { onPointsChange: (points: unknown[]) => void }) => (
    <button onClick={() => props.onPointsChange([{}, {}])}>draw two points</button>
  ),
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

afterEach(cleanup)

describe('SheetDrawModal (WEB-250)', () => {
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
})
