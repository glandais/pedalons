import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PlaceDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const created = { id: 'new1', name: 'Gare' }
const mutate = vi.fn((_vars: unknown, opts?: { onSuccess?: (p: unknown) => void }) =>
  opts?.onSuccess?.(created)
)

vi.mock('@/api/endpoints/places/places', () => ({
  useCreatePlace: () => ({ mutate, isPending: false }),
  useUpdatePlace: () => ({ mutate: vi.fn(), isPending: false }),
  getListPlacesQueryKey: (slug: string) => ['places', slug],
  getGetPlaceQueryKey: (slug: string, id: string) => ['place', slug, id],
}))

vi.mock('../common/GeocoderAutocomplete', () => ({ GeocoderAutocomplete: () => null }))

import { PlaceForm } from './PlaceForm'

afterEach(cleanup)

describe('PlaceForm inside a parent form', () => {
  it('does not submit the parent form when the place is created', async () => {
    const parentSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    const onSaved = vi.fn()
    const place = { id: '', name: 'Gare', startPlace: true, endPlace: false } as PlaceDetailDto
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <form onSubmit={parentSubmit}>
            <PlaceForm teamSlug="velo-club" place={place} onClose={vi.fn()} onSaved={onSaved} />
          </form>
        </QueryClientProvider>
      </MantineProvider>
    )
    const submit = await screen.findByRole('button', { name: 'Créer', hidden: true })
    await waitFor(() => expect(submit).not.toBeDisabled())
    fireEvent.click(submit)
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(parentSubmit).not.toHaveBeenCalled()
  })

  it('offers internal notes and sends them with the place', async () => {
    mutate.mockClear()
    const place = { id: '', name: 'Gare', startPlace: true, endPlace: false } as PlaceDetailDto
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <PlaceForm teamSlug="velo-club" place={place} onClose={vi.fn()} />
        </QueryClientProvider>
      </MantineProvider>
    )
    const notes = await screen.findByRole('textbox', { name: /Notes internes/, hidden: true })
    expect(notes).toHaveAttribute('maxlength', '2000')
    fireEvent.change(notes, { target: { value: 'Code 1234\nSonner deux fois' } })
    const submit = await screen.findByRole('button', { name: 'Créer', hidden: true })
    await waitFor(() => expect(submit).not.toBeDisabled())
    fireEvent.click(submit)
    await waitFor(() => expect(mutate).toHaveBeenCalled())
    expect(mutate.mock.calls[0][0]).toMatchObject({
      data: { notes: 'Code 1234\nSonner deux fois' },
    })
  })
})
