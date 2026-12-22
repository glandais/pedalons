import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { onlineManager, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'

const show = vi.hoisted(() => vi.fn())
vi.mock('@mantine/notifications', () => ({ notifications: { show } }))
vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }))
vi.mock('../moderation/ContentActionsMenu', () => ({ ContentActionsMenu: () => null }))

import { AXIOS_INSTANCE } from '@/lib/axiosInstance'
import { makeQueryClient } from '@/lib/queryClient'
import type { EntityType } from '@/hooks/useComments'
import { CommentSection } from './CommentSection'

const comment = (id: string, content: string) => ({
  id,
  content,
  author: { id: `author-${id}`, displayName: `Membre ${id}` },
  createdAt: '2026-12-20T10:00:00Z',
  deleted: false,
  replyCount: 0,
  replies: [],
})
const PAGE = {
  items: [comment('1', 'Le premier'), comment('2', 'Le deuxième')],
  total: 2,
  itemTotal: 2,
  page: 0,
  size: 20,
}

/** How the server answers the next comment sent; the test settles it when it wants. */
let answer: (config: InternalAxiosRequestConfig) => Promise<unknown>
const originalAdapter = AXIOS_INSTANCE.defaults.adapter

function refused(status: number, code: string) {
  return async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError('refused', 'ERR_BAD_REQUEST', config, null, {
      status,
      statusText: '',
      headers: {},
      config,
      data: { code, message: code },
    })
  }
}

beforeEach(() => {
  show.mockClear()
  AXIOS_INSTANCE.defaults.adapter = async (config) => {
    const data = config.method === 'get' ? PAGE : await answer(config)
    return { status: 200, statusText: '', headers: {}, config, data }
  }
})

afterEach(() => {
  cleanup()
  onlineManager.setOnline(true)
  AXIOS_INSTANCE.defaults.adapter = originalAdapter
})

async function setup(entityType: EntityType = 'rides') {
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <MantineProvider>
        <CommentSection
          teamSlug="vc"
          teamName="VC"
          entityType={entityType}
          entitySlug="mardi"
          isOrganizer={false}
        />
      </MantineProvider>
    </QueryClientProvider>
  )
  await screen.findByText('Le premier')
}

const commentField = () =>
  screen.getByPlaceholderText<HTMLTextAreaElement>('Écrivez un commentaire...')
const replyField = () =>
  screen.queryByPlaceholderText<HTMLTextAreaElement>('Écrivez une réponse...')
const replyButtons = () => screen.getAllByRole<HTMLButtonElement>('button', { name: 'Répondre' })
const cancelButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Annuler' })

function type(field: HTMLTextAreaElement, value: string) {
  fireEvent.change(field, { target: { value } })
}
function send(field: HTMLTextAreaElement) {
  fireEvent.click(
    within(field.closest('form')!).getByRole('button', { name: 'Envoyer le commentaire' })
  )
}

/** Sending from the section, down to the HTTP call (docs/LEDGER_*.md WEB-384). */
describe('sending a comment', () => {
  it.each<EntityType>(['rides', 'posts', 'trips', 'routes', 'stages'])(
    'says a refusal under the field only, without a toast (%s)',
    async (entityType) => {
      answer = refused(400, 'CONTENT_REJECTED')
      await setup(entityType)
      type(commentField(), 'Bonjour')
      send(commentField())
      expect(await screen.findByText(/^Ce texte contient un terme interdit/)).toBeTruthy()
      expect(commentField().value).toBe('Bonjour')
      expect(show).not.toHaveBeenCalled()
    }
  )

  it('fails at once when the browser is offline, instead of waiting for the network', async () => {
    answer = async (config) => {
      throw new AxiosError('Network Error', 'ERR_NETWORK', config)
    }
    await setup()
    onlineManager.setOnline(false)
    type(commentField(), 'Bonjour')
    send(commentField())
    expect(
      await screen.findByText('Pas de connexion. Votre texte est conservé, réessayez.')
    ).toBeTruthy()
    expect(commentField().value).toBe('Bonjour')
    expect(commentField().disabled).toBe(false)
  })

  it('keeps a reply open with its text when it fails', async () => {
    answer = refused(500, 'INTERNAL_ERROR')
    await setup()
    fireEvent.click(replyButtons()[0])
    type(replyField()!, 'Ma réponse')
    send(replyField()!)
    expect(await screen.findByText(/^Le commentaire n'a pas pu être envoyé/)).toBeTruthy()
    expect(replyField()?.value).toBe('Ma réponse')
  })

  it('closes a reply once it is saved', async () => {
    const sent = vi.fn()
    answer = async (config) => sent(JSON.parse(config.data as string))
    await setup()
    fireEvent.click(replyButtons()[0])
    type(replyField()!, 'Ma réponse')
    send(replyField()!)
    await waitFor(() => expect(replyField()).toBeNull())
    expect(sent).toHaveBeenCalledWith({ content: 'Ma réponse', parentId: '1' })
  })

  it('leaves a reply being written alone when a comment is saved', async () => {
    answer = async () => comment('3', 'Bonjour')
    await setup()
    fireEvent.click(replyButtons()[0])
    type(replyField()!, 'Brouillon')
    type(commentField(), 'Bonjour')
    send(commentField())
    await waitFor(() => expect(commentField().value).toBe(''))
    expect(replyField()?.value).toBe('Brouillon')
  })

  it('neither cancels nor moves a reply while it is being sent', async () => {
    let fail!: (error: unknown) => void
    answer = () => new Promise((_, reject) => (fail = reject))
    await setup()
    fireEvent.click(replyButtons()[0])
    type(replyField()!, 'Ma réponse')
    send(replyField()!)
    await waitFor(() => expect(cancelButton().disabled).toBe(true))
    expect(replyButtons().every((button) => button.disabled)).toBe(true)
    await waitFor(() => expect(fail).toBeDefined())
    fail(new AxiosError('Network Error', 'ERR_NETWORK'))
    await waitFor(() => expect(cancelButton().disabled).toBe(false))
    expect(replyButtons().every((button) => !button.disabled)).toBe(true)
    expect(replyField()?.value).toBe('Ma réponse')
  })
})
