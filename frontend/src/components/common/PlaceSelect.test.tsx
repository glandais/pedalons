import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { ListPlacesParams, PlaceDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const PLACES = [
  { id: 'p1', name: 'Café du port', address: '1 quai Ouest', notes: 'Code 1234' },
  { id: 'p2', name: 'Gare', address: undefined },
] as unknown as PlaceDetailDto[]

const listCalls: ListPlacesParams[] = []

vi.mock('@/api/endpoints/places/places', () => ({
  useListPlaces: (_team: string, params: ListPlacesParams) => {
    listCalls.push(params)
    const places = params.search
      ? PLACES.filter((p) => p.name.toLowerCase().includes(params.search!.toLowerCase()))
      : PLACES
    return { data: { places, total: params.search ? places.length : 30 }, isFetching: false }
  },
  useGetPlace: (_team: string, id: string) => ({ data: PLACES.find((p) => p.id === id) }),
}))

// The form itself is PlaceForm's business: a button stands in for « saved ».
vi.mock('../team/PlaceForm', () => ({
  PlaceForm: ({
    place,
    onSaved,
    onClose,
  }: {
    place: { name: string }
    onSaved?: (p: { id: string }) => void
    onClose: () => void
  }) => (
    <div>
      <span data-testid="prefill">{place.name}</span>
      <button
        onClick={() => {
          onSaved?.({ id: 'new1' })
          onClose()
        }}
      >
        form-save
      </button>
    </div>
  ),
}))

import { PlaceSelect } from './PlaceSelect'

function renderSelect(value?: string, onChange = vi.fn()) {
  render(
    <MantineProvider>
      <PlaceSelect teamSlug="velo-club" value={value} onChange={onChange} filterStart />
    </MantineProvider>
  )
  return onChange
}

beforeEach(() => {
  listCalls.length = 0
})
afterEach(cleanup)

describe('PlaceSelect', () => {
  it("lists the team's places on opening, before anything is typed", async () => {
    renderSelect()
    fireEvent.click(screen.getByRole('button', { name: 'Choisir un lieu' }))
    expect(
      await screen.findByRole('option', { name: /Café du port/, hidden: true })
    ).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Gare/, hidden: true })).toBeInTheDocument()
    expect(listCalls[0]).toMatchObject({ filterStart: true, search: undefined })
    // 2 shown of 30: the footer says the search narrows them down.
    expect(screen.getByText(/2 lieux sur 30/)).toBeInTheDocument()
  })

  it('searches on the server and submits the picked id', async () => {
    const onChange = renderSelect()
    fireEvent.click(screen.getByRole('button', { name: 'Choisir un lieu' }))
    fireEvent.change(await screen.findByPlaceholderText('Rechercher des lieux...'), {
      target: { value: 'gare' },
    })
    await waitFor(() => expect(listCalls.at(-1)?.search).toBe('gare'))
    fireEvent.click(screen.getByRole('option', { name: /Gare/, hidden: true }))
    expect(onChange).toHaveBeenCalledWith('p2')
  })

  it('shows the chosen place and clears it', () => {
    const onChange = renderSelect('p1')
    expect(screen.getByRole('button', { name: /^Café du port/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Effacer' }))
    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('creates a place from the dropdown, named after the search, and selects it', async () => {
    const onChange = renderSelect()
    fireEvent.click(screen.getByRole('button', { name: 'Choisir un lieu' }))
    fireEvent.change(await screen.findByPlaceholderText('Rechercher des lieux...'), {
      target: { value: 'Salle des fêtes' },
    })
    fireEvent.click(
      await screen.findByRole('button', { name: /Créer « Salle des fêtes »/, hidden: true })
    )
    expect(screen.getByTestId('prefill').textContent).toBe('Salle des fêtes')
    fireEvent.click(screen.getByRole('button', { name: 'form-save' }))
    expect(onChange).toHaveBeenCalledWith('new1')
  })

  it('offers a plain « Créer un lieu » when nothing is typed', async () => {
    renderSelect()
    fireEvent.click(screen.getByRole('button', { name: 'Choisir un lieu' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Créer un lieu', hidden: true }))
    expect(screen.getByTestId('prefill').textContent).toBe('')
  })
})

describe('PlaceSelect internal notes', () => {
  it('shows the info button beside a selected place that has notes', () => {
    renderSelect('p1')
    expect(screen.getByRole('button', { name: 'Notes internes sur Café du port' })).toBeTruthy()
  })
  it('shows none for a selected place without notes', () => {
    renderSelect('p2')
    expect(screen.queryByTestId('place-notes-info')).toBeNull()
  })
})
