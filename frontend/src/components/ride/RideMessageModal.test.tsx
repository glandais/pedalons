import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto, RideGroupDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  error: null as unknown,
  pending: false,
  sent: [] as unknown[],
}))

vi.mock('@/api/endpoints/rides/rides', () => ({
  getGetRideQueryKey: () => ['ride'],
  useSendRideMessage: () => ({
    isPending: state.pending,
    mutate: (
      variables: unknown,
      options: { onSuccess: (answer: unknown) => void; onError: (error: unknown) => void }
    ) => {
      state.sent.push(variables)
      if (state.error) options.onError(state.error)
      else options.onSuccess({ recipientCount: 2 })
    },
  }),
}))

import { ApiClientError } from '@/lib/apiError'
import { RideMessageModal } from './RideMessageModal'

const group = (id: string, overrides: Partial<RideGroupDto> = {}) =>
  ({
    id,
    name: id,
    startAt: '2099-10-08T06:40:00Z',
    countParticipants: 2,
    ...overrides,
  }) as RideGroupDto

const refusal = (code: string, status: number, retryAfterSeconds?: number) =>
  new ApiClientError(status, { code, message: code } as ApiClientError['error'], retryAfterSeconds)

const onClose = vi.fn()

function renderModal(groups: RideGroupDto[]) {
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <RideMessageModal
          onClose={onClose}
          teamSlug="np"
          ride={{ slug: 'sortie', groups } as RideDto}
        />
      </QueryClientProvider>
    </MantineProvider>
  )
}

const type = async (value: string) =>
  fireEvent.change(await screen.findByLabelText('Message'), { target: { value } })
const send = () => screen.getByRole('button', { name: 'Envoyer' })

describe('RideMessageModal (NOTIF-33)', () => {
  beforeEach(() => {
    state.error = null
    state.pending = false
    state.sent = []
    onClose.mockClear()
  })
  afterEach(cleanup)

  it('offers everyone and each group still to leave with someone in it', async () => {
    renderModal([
      group('Rapide'),
      group('Tranquille', { countParticipants: 3 }),
      group('Vide', { countParticipants: 0 }),
      group('Partie', { startAt: '2020-01-01T08:00:00Z' }),
    ])
    fireEvent.click(await screen.findByRole('combobox', { name: 'Destinataires' }))
    expect(screen.getAllByRole('option', { hidden: true }).map((o) => o.textContent)).toEqual([
      'Toutes les personnes inscrites (5)',
      'Rapide (2)',
      'Tranquille (3)',
    ])
    fireEvent.click(screen.getByText('Tranquille (3)'))
    await type('Départ côté parking.')
    fireEvent.click(send())
    expect(state.sent).toEqual([
      {
        teamSlug: 'np',
        rideSlug: 'sortie',
        data: { message: 'Départ côté parking.', groupId: 'Tranquille' },
      },
    ])
    expect(onClose).toHaveBeenCalled()
  })

  it('asks nothing and names no group when there is only one', async () => {
    renderModal([group('Rapide')])
    await type('Départ côté parking.')
    expect(screen.queryByRole('combobox', { name: 'Destinataires' })).toBeNull()
    fireEvent.click(send())
    expect(state.sent).toMatchObject([{ data: { groupId: undefined } }])
  })

  it('takes 280 characters, not 281 nor spaces alone', async () => {
    renderModal([group('Rapide')])
    await type('a'.repeat(281))
    expect(send()).toBeDisabled()
    await type('   ')
    fireEvent.click(send())
    expect(await screen.findByText('Écrivez un message.')).toBeInTheDocument()
    expect(state.sent).toHaveLength(0)
    await type('a'.repeat(280))
    fireEvent.click(send())
    expect(state.sent).toHaveLength(1)
  })

  it.each([
    [90, 'Trop de messages envoyés. Réessayez dans 2 minutes.'],
    [3 * 3600, 'Trop de messages envoyés. Réessayez dans 3 heures.'],
    [undefined, 'Trop de messages envoyés pour le moment. Réessayez plus tard.'],
  ])('keeps the text on a quota refusal (Retry-After %s)', async (seconds, message) => {
    state.error = refusal('RIDE_MESSAGE_RATE_LIMITED', 429, seconds)
    renderModal([group('Rapide')])
    await type('Départ côté parking.')
    fireEvent.click(send())
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByLabelText('Message')).toHaveValue('Départ côté parking.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not lose the text to a click beside the dialog', async () => {
    renderModal([group('Rapide')])
    await type('Départ côté parking.')
    fireEvent.click(document.querySelector('.mantine-Modal-overlay')!)
    expect(onClose).not.toHaveBeenCalled()
    await type('')
    fireEvent.click(document.querySelector('.mantine-Modal-overlay')!)
    expect(onClose).toHaveBeenCalled()
  })

  it('stays open while the message is being sent', async () => {
    state.pending = true
    renderModal([group('Rapide')])
    fireEvent.click(await screen.findByRole('button', { name: 'Fermer la fenêtre' }))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeDisabled()
  })

  it('says why a ride can no longer be written to', async () => {
    state.error = refusal('RIDE_MESSAGE_CLOSED', 409)
    renderModal([group('Rapide')])
    await type('Départ côté parking.')
    fireEvent.click(send())
    await waitFor(() =>
      expect(screen.getByText(/On ne peut pas écrire aux personnes inscrites/)).toBeInTheDocument()
    )
  })
})
