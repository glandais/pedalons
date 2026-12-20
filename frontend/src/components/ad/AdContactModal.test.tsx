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

const state = vi.hoisted(() => ({ error: null as unknown }))

vi.mock('@/api/endpoints/ads/ads', () => ({
  useContactAdAuthor: () => ({
    isPending: false,
    mutate: (_variables: unknown, options: { onError: (error: unknown) => void }) =>
      options.onError(state.error),
  }),
}))

import { ApiClientError } from '@/lib/apiError'
import { AdContactModal } from './AdContactModal'

const rateLimited = (retryAfterSeconds?: number) =>
  new ApiClientError(
    429,
    { code: 'AD_CONTACT_RATE_LIMITED', message: 'Too many' } as ApiClientError['error'],
    retryAfterSeconds
  )

async function sendAndFailWith(error: unknown) {
  state.error = error
  render(
    <MantineProvider>
      <AdContactModal
        opened
        onClose={vi.fn()}
        teamSlug="np"
        adSlug="velo"
        sellerName="Léa"
        onOutcome={vi.fn()}
      />
    </MantineProvider>
  )
  fireEvent.change(await screen.findByLabelText('Votre message'), {
    target: { value: 'Bonjour, le vélo est-il toujours disponible ?' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
}

/** The server announces what is left of the window, down to a minute (WEB-349). */
describe('AdContactModal, the delay of a quota refusal', () => {
  afterEach(cleanup)

  it('says « 1 minute » when a minute or less is left', async () => {
    await sendAndFailWith(rateLimited(42))
    expect(
      await screen.findByText(
        'Vous avez envoyé trop de messages récemment. Réessayez dans 1 minute.'
      )
    ).toBeInTheDocument()
  })

  it('says « 5 minutes », rounded up', async () => {
    await sendAndFailWith(rateLimited(241))
    expect(
      await screen.findByText(
        'Vous avez envoyé trop de messages récemment. Réessayez dans 5 minutes.'
      )
    ).toBeInTheDocument()
  })

  it('gives no figure when the server sent none', async () => {
    await sendAndFailWith(rateLimited())
    expect(
      await screen.findByText('Vous avez envoyé trop de messages récemment. Réessayez plus tard.')
    ).toBeInTheDocument()
    expect(screen.queryByText(/Réessayez dans/)).toBeNull()
  })
})
