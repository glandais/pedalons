import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, renderHook, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PushReachDto, TripDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const http = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('@/lib/axiosInstance', () => ({ axiosMutator: http.request }))

import { usePublicationStatusActions } from '@/components/publication/usePublicationStatusActions'
import type { ManagedPublication } from '@/components/publication/usePublicationStatusActions'

const ride = (registered = 3) =>
  ({
    kind: 'ride',
    dto: {
      slug: 'sortie',
      name: 'Sortie du canal',
      status: 'PUBLISHED',
      deleted: false,
      // Another zone than the reader's: the message says the ride's own hour
      dateTime: '2099-04-11T21:00:00Z',
      timezone: 'Asia/Tokyo',
      permissions: { canDelete: true, canEdit: true },
      media: { assets: {}, attachments: [], gallery: [] },
      tags: [],
      groups: [],
      groupSummaries: [
        // Already gone: not the hour of the message
        { countParticipants: 0, startAt: '2020-01-01T09:00:00Z' },
        { countParticipants: registered, startAt: '2099-04-11T23:00:00Z' },
      ],
    },
  }) as unknown as ManagedPublication
const trip = {
  kind: 'trip',
  dto: { slug: 'voyage', status: 'PUBLISHED', permissions: { canDelete: true } } as TripDto,
} as const

const reachCalls = () =>
  http.request.mock.calls.filter(([config]) =>
    (config as { url: string }).url.endsWith('/cancellation-reach')
  )
const updates = () =>
  http.request.mock.calls.filter(([config]) => (config as { method: string }).method === 'PUT')

function answer(reach: () => Promise<PushReachDto>) {
  http.request.mockImplementation((config: { url: string }) =>
    config.url.endsWith('/cancellation-reach') ? reach() : Promise.resolve({})
  )
}

const client = new QueryClient()
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <MantineProvider>
      <MemoryRouter>{children}</MemoryRouter>
    </MantineProvider>
  </QueryClientProvider>
)

async function open(publication: ManagedPublication) {
  const { result } = renderHook(
    () => usePublicationStatusActions('copains', publication.kind, publication),
    { wrapper }
  )
  // The page renders the dialogs, closed, before anyone asks to cancel
  const view = render(<>{result.current.dialogs}</>, { wrapper })
  expect(reachCalls()).toHaveLength(0)
  act(() => result.current.confirm('cancel'))
  view.rerender(<>{result.current.dialogs}</>)
  return screen.findByRole('dialog')
}

/** The visible answer: the hidden forms that size the area are not part of it. */
const figures = (dialog: HTMLElement) => within(dialog).getByTestId('push-reach')

const confirmButton = (dialog: HTMLElement, name = 'Annuler la sortie') =>
  within(dialog).getByRole('button', { name })

describe('RideCancelMessage (NOTIF-34)', () => {
  const writeText = vi.fn()
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

  beforeEach(() => {
    client.clear()
    http.request.mockReset()
    writeText.mockReset().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  })
  afterEach(() => {
    cleanup()
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
  })

  it('says at least how many people a push reaches, the others without a number', async () => {
    answer(() => Promise.resolve({ available: true, total: 38, reachable: 30 }))
    const dialog = await open(ride())
    expect(
      await within(figures(dialog)).findByText(
        'Au moins 30 personnes sur 38 devraient recevoir une notification push.'
      )
    ).toBeInTheDocument()
    expect(figures(dialog)).toHaveTextContent(
      "Les autres ne le verront qu'en ouvrant le site ou l'app."
    )
    expect(dialog).not.toHaveTextContent('8 personnes')
    expect(dialog).toHaveTextContent('Voulez-vous vraiment annuler cette sortie ?')
    expect(confirmButton(dialog)).not.toBeDisabled()
    expect(reachCalls()).toHaveLength(1)
  })

  it('gives no figure when the server withholds the number', async () => {
    answer(() => Promise.resolve({ available: true, total: 6 }))
    const dialog = await open(ride())
    expect(
      await within(figures(dialog)).findByText(
        /^Les personnes qui n'ont pas activé les notifications push/
      )
    ).toBeInTheDocument()
    expect(dialog).not.toHaveTextContent('sur 6')
    expect(confirmButton(dialog)).not.toBeDisabled()
  })

  it.each([
    ['push unavailable', () => Promise.resolve({ available: false, total: 38 })],
    ['nobody to warn', () => Promise.resolve({ available: true, total: 0 })],
    ['a failed read', () => Promise.reject(new Error('500'))],
  ])('shows no block with %s, the message to copy staying', async (_, reach) => {
    answer(reach)
    const dialog = await open(ride())
    await vi.waitFor(() => expect(within(dialog).queryByTestId('push-reach-loading')).toBeNull())
    expect(figures(dialog)).toBeEmptyDOMElement()
    expect(within(dialog).getByRole('button', { name: 'Copier ce message' })).toBeInTheDocument()
    expect(confirmButton(dialog)).not.toBeDisabled()
  })

  it('cancels while the figures are still loading', async () => {
    answer(() => new Promise<PushReachDto>(() => {}))
    const dialog = await open(ride())
    expect(within(dialog).getByTestId('push-reach-loading')).toBeInTheDocument()
    expect(confirmButton(dialog)).not.toBeDisabled()
    act(() => confirmButton(dialog).click())
    await vi.waitFor(() => expect(updates()).toHaveLength(1))
    expect(updates()[0][0]).toMatchObject({ data: { status: 'CANCELLED' } })
  })

  it("copies the ride's name and its next departure, in the ride's zone", async () => {
    answer(() => Promise.resolve({ available: true, total: 38, reachable: 30 }))
    const dialog = await open(ride())
    await act(async () => {
      within(dialog).getByRole('button', { name: 'Copier ce message' }).click()
    })
    // 23:00 UTC the 11th is 08:00 the 12th in Tokyo
    const text = 'La sortie « Sortie du canal » (dim. 12 avr. 2099 · 08:00) est annulée.'
    expect(within(dialog).getByTestId('ride-cancel-text')).toHaveTextContent(text)
    expect(writeText).toHaveBeenCalledWith(text)
    expect(within(dialog).getByRole('button', { name: 'Message copié' })).toBeInTheDocument()
  })

  it('says the copy failed when the browser refuses it', async () => {
    answer(() => Promise.resolve({ available: true, total: 38, reachable: 30 }))
    writeText.mockRejectedValue(new Error('NotAllowedError'))
    const dialog = await open(ride())
    expect(within(dialog).queryByRole('alert')).toBeNull()
    await act(async () => {
      within(dialog).getByRole('button', { name: 'Copier ce message' }).click()
    })
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Copie impossible : sélectionnez le message pour le copier.'
    )
    expect(within(dialog).queryByRole('button', { name: 'Message copié' })).toBeNull()
    expect(confirmButton(dialog)).not.toBeDisabled()
  })

  it('reads the number again at a second opening', async () => {
    answer(() => Promise.resolve({ available: true, total: 38, reachable: 30 }))
    const publication = ride()
    const { result } = renderHook(
      () => usePublicationStatusActions('copains', 'ride', publication),
      { wrapper }
    )
    const view = render(<>{result.current.dialogs}</>, { wrapper })
    const show = (open: () => void) => {
      act(open)
      view.rerender(<>{result.current.dialogs}</>)
    }
    show(() => result.current.confirm('cancel'))
    const dialog = await screen.findByRole('dialog')
    await within(figures(dialog)).findByText(/^Au moins 30 personnes/)

    show(() => within(dialog).getByRole('button', { name: 'Garder la sortie' }).click())
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    answer(() => Promise.resolve({ available: true, total: 38, reachable: 20 }))
    show(() => result.current.confirm('cancel'))
    const again = await screen.findByRole('dialog')
    expect(await within(figures(again)).findByText(/^Au moins 20 personnes/)).toBeInTheDocument()
    expect(reachCalls()).toHaveLength(2)
  })

  it('asks for nothing with nobody to warn', async () => {
    answer(() => Promise.resolve({ available: true, total: 38, reachable: 30 }))
    const dialog = await open(ride(0))
    expect(within(dialog).queryByRole('button', { name: 'Copier ce message' })).toBeNull()
    expect(reachCalls()).toHaveLength(0)
  })

  it('asks for nothing for a trip', async () => {
    answer(() => Promise.resolve({ available: true, total: 38, reachable: 30 }))
    const dialog = await open(trip)
    expect(within(dialog).queryByRole('button', { name: 'Copier ce message' })).toBeNull()
    expect(reachCalls()).toHaveLength(0)
  })
})
