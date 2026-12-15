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

// The onChange of the first render: what a suggestion resolving asynchronously would call.
const first = vi.hoisted(() => ({ onChange: null as null | ((p: unknown, l?: string) => void) }))

vi.mock('../common/GeocoderAutocomplete', () => ({
  GeocoderAutocomplete: ({
    onChange,
    onResolvingChange,
    onQueryChange,
  }: {
    onChange: (p: unknown, label?: string) => void
    onResolvingChange?: (r: boolean) => void
    onQueryChange?: (q: string) => void
  }) => (
    <div>
      <button type="button" onClick={() => (first.onChange ??= onChange)}>
        capture
      </button>
      <button
        type="button"
        onClick={() => first.onChange?.({ type: 'Point', coordinates: [3, 4] }, 'Gare tardive')}
      >
        pickStale
      </button>
      <button type="button" onClick={() => onQueryChange?.('Parvis de la gare')}>
        typeSearch
      </button>
      <button
        type="button"
        onClick={() =>
          onChange({ type: 'Point', coordinates: [2.37, 48.84] }, 'Gare de Lyon, Paris')
        }
      >
        pick
      </button>
      <button
        type="button"
        onClick={() => onChange({ type: 'Point', coordinates: [2.5, 48.9] }, 'Gare du Nord, Paris')}
      >
        pick2
      </button>
      <button
        type="button"
        onClick={() => onChange({ type: 'Point', coordinates: [1, 2] }, 'x'.repeat(250))}
      >
        pickLong
      </button>
      <button type="button" onClick={() => onChange(null)}>
        clear
      </button>
      <button type="button" onClick={() => onResolvingChange?.(true)}>
        resolving
      </button>
    </div>
  ),
}))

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

const POINT = { type: 'Point', coordinates: [2.37, 48.84] }

function renderForm(place: Partial<PlaceDetailDto> = {}) {
  mutate.mockClear()
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <PlaceForm
          teamSlug="velo-club"
          place={
            { id: '', name: 'Gare', startPlace: true, endPlace: false, ...place } as PlaceDetailDto
          }
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
}
const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name, hidden: true }))
const addressText = () =>
  screen.getByRole('textbox', { name: 'Adresse affichée', hidden: true }) as HTMLInputElement
async function submit() {
  const b = await screen.findByRole('button', { name: 'Créer', hidden: true })
  await waitFor(() => expect(b).not.toBeDisabled())
  fireEvent.click(b)
  await waitFor(() => expect(mutate).toHaveBeenCalled())
  return (mutate.mock.calls[0][0] as { data: Record<string, unknown> }).data
}

describe('PlaceForm address block', () => {
  it('a pick fills geometry and address of a new place', async () => {
    renderForm()
    await click('pick')
    await waitFor(() => expect(addressText().value).toBe('Gare de Lyon, Paris'))
    expect(await submit()).toMatchObject({ address: 'Gare de Lyon, Paris', geometry: POINT })
  })

  it('keeps a legacy address on a pick and offers the found one', async () => {
    renderForm({ address: 'Parvis de la gare' })
    await click('pick')
    expect(addressText().value).toBe('Parvis de la gare')
    await click('Remplacer par « Gare de Lyon, Paris »')
    expect(addressText().value).toBe('Gare de Lyon, Paris')
    expect(screen.queryByTestId('place-address-use-found')).toBeNull()
  })

  it('sends an untouched address without geometry unchanged', async () => {
    renderForm({ address: 'Parvis de la gare' })
    expect(screen.getByText(/pas encore placé/)).toBeTruthy()
    const data = await submit()
    expect(data.address).toBe('Parvis de la gare')
    expect(data.geometry).toBeUndefined()
  })

  it('sends an untouched geometry without address unchanged', async () => {
    renderForm({ geometry: POINT } as Partial<PlaceDetailDto>)
    const data = await submit()
    expect(data.geometry).toEqual(POINT)
    expect(data.address).toBeUndefined()
  })

  it('clearing the position keeps a hand-typed address', async () => {
    renderForm()
    fireEvent.change(addressText(), { target: { value: 'Parvis, côté nord' } })
    await click('pick')
    await click('clear')
    expect(addressText().value).toBe('Parvis, côté nord')
    const data = await submit()
    expect(data.address).toBe('Parvis, côté nord')
    expect(data.geometry).toBeUndefined()
  })

  it('cuts a 250-character label to 200', async () => {
    renderForm()
    await click('pickLong')
    await waitFor(() => expect(addressText().value).toHaveLength(200))
    expect((await submit()).address).toHaveLength(200)
  })

  it('disables submit while a position is resolving', async () => {
    renderForm()
    await click('resolving')
    const b = await screen.findByRole('button', { name: 'Créer', hidden: true })
    await waitFor(() => expect(b).toBeDisabled())
  })

  it('a stale pick keeps an address typed while the position resolved', async () => {
    first.onChange = null
    renderForm()
    await click('capture')
    fireEvent.change(addressText(), { target: { value: 'Parvis, côté nord' } })
    await click('pickStale')
    expect(addressText().value).toBe('Parvis, côté nord')
    await click('Remplacer par « Gare tardive »')
    expect(addressText().value).toBe('Gare tardive')
  })

  it('keeps a search typed but never picked as the address', async () => {
    renderForm()
    await click('typeSearch')
    expect(await screen.findByTestId('place-search-unpicked')).toBeTruthy()
    const data = await submit()
    expect(data.address).toBe('Parvis de la gare')
    expect(data.geometry).toBeUndefined()
  })

  it('a second pick replaces the auto-filled address', async () => {
    renderForm()
    await click('pick')
    await click('pick2')
    await waitFor(() => expect(addressText().value).toBe('Gare du Nord, Paris'))
    expect(screen.queryByTestId('place-address-use-found')).toBeNull()
  })
})
