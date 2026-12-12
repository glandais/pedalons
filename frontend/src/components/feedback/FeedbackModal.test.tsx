import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

const { mutate, authState } = vi.hoisted(() => ({
  mutate: vi.fn(),
  authState: { isAuthenticated: false },
}))

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/api/endpoints/feedback/feedback', () => ({
  useSendFeedback: () => ({ mutate, isPending: false }),
}))
vi.mock('@/store/authStore', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
}))
vi.mock('@/lib/feedback/clientContext', () => ({
  buildClientContext: () =>
    Promise.resolve({
      platform: 'WEB',
      appVersion: 'abc1234',
      route: '/equipes/mon-club',
      timezone: 'Europe/Paris',
    }),
}))

import { clearLogEntries, logEntry } from '@/lib/feedback/clientLog'
import { useFeedbackStore } from '@/lib/feedback/feedbackStore'
import { FeedbackModal } from './FeedbackModal'

const error = { type: 'TypeError', message: 'boom' }

function openModal(withError = false) {
  useFeedbackStore.getState().open(withError ? error : undefined)
  render(
    <MantineProvider env="test">
      <FeedbackModal />
    </MantineProvider>
  )
}

const send = () => fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))

describe('FeedbackModal', () => {
  beforeEach(() => {
    mutate.mockClear()
    clearLogEntries()
    logEntry('INFO', 'navigation', '/equipes/mon-club')
    logEntry('WARN', 'http', 'POST /api/auth/login 500 INTERNAL_ERROR')
  })
  afterEach(() => useFeedbackStore.getState().close())

  describe('without a session', () => {
    beforeEach(() => {
      authState.isAuthenticated = false
    })

    it('asks for a message when nothing speaks for it', async () => {
      openModal()
      expect(await screen.findByText(/Sans connexion, nous ne pourrons pas/)).toBeInTheDocument()
      expect(screen.getByLabelText("Que s'est-il passé ?")).toBeInTheDocument()
      send()
      expect(await screen.findByText(/Décrivez le problème/)).toBeInTheDocument()
      expect(mutate).not.toHaveBeenCalled()
    })

    it('asks a suggestion for an idea, not a problem', async () => {
      openModal()
      fireEvent.click(await screen.findByText('Une suggestion'))
      send()
      expect(await screen.findByText(/Décrivez votre idée/)).toBeInTheDocument()
      expect(screen.queryByText(/Décrivez le problème/)).not.toBeInTheDocument()
      expect(mutate).not.toHaveBeenCalled()
    })

    it('goes without one when an error is attached, until it no longer is', async () => {
      openModal(true)
      send()
      await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1))

      fireEvent.click(screen.getByLabelText('Joindre les informations techniques'))
      send()
      expect(await screen.findByText(/Décrivez le problème/)).toBeInTheDocument()
      expect(mutate).toHaveBeenCalledTimes(1)
    })

    it('sends nothing that identifies', async () => {
      openModal()
      fireEvent.change(screen.getByLabelText("Que s'est-il passé ?"), {
        target: { value: 'Impossible de me connecter' },
      })
      send()
      await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1))
      const { data } = mutate.mock.calls[0][0]
      expect(data.context).toEqual({ platform: 'WEB', appVersion: 'abc1234', route: '/equipes/…' })
      expect(data.logs.map((e: { source: string }) => e.source)).toEqual(['http'])
    })
  })

  it('changes nothing for a member', async () => {
    authState.isAuthenticated = true
    openModal()
    expect(screen.queryByText(/Sans connexion/)).not.toBeInTheDocument()
    expect(screen.getByLabelText("Que s'est-il passé ? (facultatif)")).toBeInTheDocument()
    send()
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1))
    const { data } = mutate.mock.calls[0][0]
    expect(data.context.timezone).toBe('Europe/Paris')
    expect(data.logs).toHaveLength(2)
  })
})
