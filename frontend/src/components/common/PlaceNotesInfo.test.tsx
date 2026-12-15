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

const state = { notes: 'Code 1234\nSonner deux fois' as string | undefined }
const useGetPlace = vi.fn((_team: string, _id: string, _opts?: unknown) => ({
  data: state.notes === undefined ? undefined : { id: 'p1', name: 'Gare', notes: state.notes },
}))
vi.mock('@/api/endpoints/places/places', () => ({
  useGetPlace: (...args: [string, string, unknown]) => useGetPlace(...args),
}))

import { PlaceNotesInfo } from './PlaceNotesInfo'

const renderInfo = (enabled: boolean) =>
  render(
    <MantineProvider>
      <PlaceNotesInfo teamSlug="np" placeId="p1" placeName="Gare" enabled={enabled} />
    </MantineProvider>
  )

afterEach(() => {
  cleanup()
  useGetPlace.mockClear()
  state.notes = 'Code 1234\nSonner deux fois'
})

describe('PlaceNotesInfo', () => {
  it('renders nothing and does not enable the query when not allowed', () => {
    renderInfo(false)
    expect(screen.queryByTestId('place-notes-info')).toBeNull()
    expect(useGetPlace.mock.calls[0][2]).toMatchObject({ query: { enabled: false } })
  })

  it('renders nothing for blank notes', () => {
    state.notes = '  \n '
    renderInfo(true)
    expect(screen.queryByTestId('place-notes-info')).toBeNull()
  })

  it('opens a dialog with the notes, line breaks kept', async () => {
    renderInfo(true)
    fireEvent.click(screen.getByRole('button', { name: 'Notes internes sur Gare' }))
    const dialog = await screen.findByRole('dialog', { name: 'Notes internes · Gare' })
    expect(dialog.textContent).toContain('Visibles seulement par les organisateurs')
    const text = screen.getByTestId('place-notes-text')
    expect(text.textContent).toBe('Code 1234\nSonner deux fois')
    expect(text.style.whiteSpace).toBe('pre-line')
  })
})
