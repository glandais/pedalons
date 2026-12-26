import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideGroupDto, RideStoryDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  error: null as unknown,
  sent: [] as { data: Record<string, unknown> }[],
  stored: [] as unknown[],
}))

vi.mock('@/api/endpoints/rides/rides', () => ({
  getGetRideQueryKey: () => ['ride'],
  getGetRideStoriesQueryKey: () => ['stories'],
  getRideStories: () => Promise.resolve({ groups: state.stored }),
  useSaveRideStory: () => ({
    isPending: false,
    mutate: (
      variables: { data: Record<string, unknown> },
      options: { onSuccess: () => void; onError: (error: unknown) => void }
    ) => {
      state.sent.push(variables)
      if (state.error) options.onError(state.error)
      else options.onSuccess()
    },
  }),
}))

import { ApiClientError } from '@/lib/apiError'
import { RideStoryModal } from './RideStoryModal'

const GROUP = { id: 'g1', name: 'Rapide', countParticipants: 12 } as RideGroupDto
const story = (overrides: Partial<RideStoryDto> = {}) =>
  ({
    turnout: 'Dix',
    text: 'Vent de face.',
    author: { id: 'u2', displayName: 'Camille' },
    version: 3,
    ...overrides,
  }) as RideStoryDto

const refusal = (code: string, status = 409) =>
  new ApiClientError(status, { code, message: code } as ApiClientError['error'])

const onClose = vi.fn()
let client: QueryClient

function renderModal(initial?: RideStoryDto) {
  client = new QueryClient()
  vi.spyOn(client, 'invalidateQueries')
  render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <RideStoryModal
          onClose={onClose}
          teamSlug="np"
          rideSlug="sortie"
          group={GROUP}
          story={initial}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
}

const turnout = () => screen.findByRole('textbox', { name: 'Personnes présentes' })
const text = () => screen.getByRole('textbox', { name: "Comment s'est passée la sortie ?" })
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })
const save = () => screen.getByRole('button', { name: 'Enregistrer' })
const value = (field: HTMLElement) => (field as HTMLInputElement).value

describe('RideStoryModal (API-347)', () => {
  beforeEach(() => {
    state.error = null
    state.sent = []
    state.stored = []
    onClose.mockClear()
  })
  afterEach(cleanup)

  it('says how many had joined, and what is optional', async () => {
    renderModal()
    await turnout()
    expect(screen.getByText(/^12 personnes avaient rejoint le groupe/)).toBeTruthy()
    expect(screen.getByText("Visible par les membres de l'équipe.")).toBeTruthy()
    expect(screen.getByText(/Les deux champs sont facultatifs/)).toBeTruthy()
    expect((save() as HTMLButtonElement).disabled).toBe(true)
  })

  it('counts both fields and refuses to go past 120 and 2000 characters', async () => {
    renderModal()
    type(await turnout(), 'a'.repeat(120))
    expect(screen.getByText('120 / 120')).toBeTruthy()
    expect((save() as HTMLButtonElement).disabled).toBe(false)
    type(await turnout(), 'a'.repeat(121))
    expect((save() as HTMLButtonElement).disabled).toBe(true)
    type(await turnout(), 'a')
    type(text(), 'b'.repeat(2001))
    expect(screen.getByText('2001 / 2000')).toBeTruthy()
    expect((save() as HTMLButtonElement).disabled).toBe(true)
    type(text(), 'b'.repeat(2000))
    expect((save() as HTMLButtonElement).disabled).toBe(false)
  })

  it('sends both fields with no version when no text was seen', async () => {
    renderModal()
    type(await turnout(), 'Huit')
    fireEvent.click(save())
    expect(state.sent).toEqual([
      {
        teamSlug: 'np',
        rideSlug: 'sortie',
        groupId: 'g1',
        data: { turnout: 'Huit', text: undefined, expectedVersion: undefined },
      },
    ])
    expect(onClose).toHaveBeenCalled()
    expect(client.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['stories'] })
  })

  it('sends the version seen, and both empty removes the text', async () => {
    renderModal(story())
    type(await turnout(), '')
    type(text(), '   ')
    fireEvent.click(save())
    expect(state.sent[0]!.data).toEqual({
      turnout: undefined,
      text: undefined,
      expectedVersion: 3,
    })
  })

  it('keeps what was typed after a network error', async () => {
    state.error = new Error('Network Error')
    renderModal()
    type(await turnout(), 'Huit')
    type(text(), 'Belle sortie')
    fireEvent.click(save())
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(value(await turnout())).toBe('Huit')
    expect(value(text())).toBe('Belle sortie')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('on a conflict, shows the saved text above what was typed and then replaces it', async () => {
    state.error = refusal('RIDE_STORY_CONFLICT')
    state.stored = [{ groupId: 'g1', canEdit: true, story: story({ text: 'Autre', version: 4 }) }]
    renderModal(story())
    type(text(), 'Ma version')
    fireEvent.click(save())
    expect(screen.getByText(/Une autre personne a enregistré un texte/)).toBeTruthy()
    expect(value(text())).toBe('Ma version')

    fireEvent.click(screen.getByRole('button', { name: 'Voir le texte enregistré' }))
    const saved = await screen.findByTestId('ride-story-saved')
    expect(within(saved).getByText('Autre')).toBeTruthy()
    expect(saved.compareDocumentPosition(text()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(value(text())).toBe('Ma version')

    state.error = null
    fireEvent.click(save())
    expect(state.sent[1]!.data).toMatchObject({ text: 'Ma version', expectedVersion: 4 })
  })

  it('reads the ride and the texts again when writing is closed', async () => {
    state.error = refusal('RIDE_STORY_CLOSED')
    renderModal()
    type(await turnout(), 'Huit')
    fireEvent.click(save())
    expect(screen.getByText(/On ne peut pas raconter cette sortie/)).toBeTruthy()
    expect(client.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['ride'] })
    expect(client.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['stories'] })
    expect(value(await turnout())).toBe('Huit')
  })

  it('closes at once when nothing was typed', async () => {
    renderModal(story())
    await turnout()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('asks before leaving with something typed', async () => {
    renderModal()
    type(await turnout(), 'Huit')
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Rester' }))
    expect(value(await turnout())).toBe('Huit')
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Quitter' }))
    expect(onClose).toHaveBeenCalled()
  })
})
