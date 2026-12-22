import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
import { CommentSection } from './CommentSection'

/**
 * The thread down to the HTTP call: the real hooks over a small server that pages, oldest first,
 * as the API does (docs/LEDGER_*.md WEB-389, WEB-390).
 */
const comment = (n: number, content = `Message ${n}`) => ({
  id: String(n),
  content,
  author: { id: 'me', displayName: 'Moi' },
  createdAt: '2026-12-20T10:00:00Z',
  deleted: false,
  replyCount: 0,
  replies: [],
})

let server: ReturnType<typeof comment>[]
/** Whether a list request for this page fails. */
let fails: (page: number) => boolean
const originalAdapter = AXIOS_INSTANCE.defaults.adapter

async function respond(config: InternalAxiosRequestConfig): Promise<unknown> {
  if (config.method === 'post') {
    const sent = comment(server.length + 1, JSON.parse(config.data as string).content)
    server.push(sent)
    return sent
  }
  if (config.method === 'delete') {
    const id = config.url!.split('/').pop()
    server = server.filter((c) => c.id !== id)
    return undefined
  }
  const { page, size } = config.params as { page: number; size: number }
  if (fails(page)) {
    throw new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, {
      status: 500,
      statusText: '',
      headers: {},
      config,
      data: { code: 'INTERNAL_ERROR', message: 'failed' },
    })
  }
  return {
    // The « other » ride has a thread of its own, empty.
    items: config.url!.includes('/other/') ? [] : server.slice(page * size, (page + 1) * size),
    total: server.length,
    itemTotal: server.length,
    page,
    size,
  }
}

beforeEach(() => {
  show.mockClear()
  server = [comment(1), comment(2)]
  fails = () => false
  AXIOS_INSTANCE.defaults.adapter = async (config) => ({
    status: 200,
    statusText: '',
    headers: {},
    config,
    data: await respond(config),
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  onlineManager.setOnline(true)
  AXIOS_INSTANCE.defaults.adapter = originalAdapter
})

function renderThread() {
  const queryClient = makeQueryClient()
  const { queries } = queryClient.getDefaultOptions()
  queryClient.setDefaultOptions({ queries: { ...queries, retryDelay: 0 } })
  const thread = (entitySlug: string) => (
    <QueryClientProvider client={queryClient}>
      <MantineProvider>
        <CommentSection
          teamSlug="vc"
          teamName="VC"
          entityType="rides"
          entitySlug={entitySlug}
          isOrganizer={false}
        />
      </MantineProvider>
    </QueryClientProvider>
  )
  const { rerender } = render(thread('mardi'))
  return { openRide: (slug: string) => rerender(thread(slug)) }
}

const field = () => screen.getByPlaceholderText<HTMLTextAreaElement>('Écrivez un commentaire...')
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const type = (value: string) => fireEvent.change(field(), { target: { value } })

describe('a thread that could not be read (WEB-390)', () => {
  it('says the failure, neither « Aucun commentaire » nor a count, and no toast', async () => {
    fails = () => true
    renderThread()
    expect(await screen.findByText('Chargement impossible')).toBeTruthy()
    expect(screen.queryByText('Aucun commentaire')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Commentaires' })).toBeTruthy()
    expect(show).not.toHaveBeenCalled()
  })

  it('« Réessayer » brings the thread, and keeps the text being written', async () => {
    fails = () => true
    renderThread()
    await screen.findByText('Chargement impossible')
    type('Brouillon')
    fails = () => false
    click('Réessayer')
    expect(await screen.findByText('Message 1')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Commentaires (2)' })).toBeTruthy()
    expect(screen.queryByText('Chargement impossible')).toBeNull()
    expect(field().value).toBe('Brouillon')
  })

  it('says « Pas de connexion » when the network went away during the visit', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    onlineManager.setOnline(false)
    renderThread()
    expect(await screen.findByText('Pas de connexion')).toBeTruthy()
    expect(screen.queryByText('Aucun commentaire')).toBeNull()
  })

  it('keeps what is read when « Afficher plus » fails, and retries that page', async () => {
    server = Array.from({ length: 21 }, (_, i) => comment(i + 1))
    renderThread()
    await screen.findByText('Message 20')
    fails = (page) => page === 1
    click('Afficher plus de commentaires')
    expect(await screen.findByText('Chargement impossible')).toBeTruthy()
    expect(screen.getByText('Message 1')).toBeTruthy()
    expect(show).not.toHaveBeenCalled()
    fails = () => false
    click('Réessayer')
    expect(await screen.findByText('Message 21')).toBeTruthy()
    expect(screen.queryByText('Chargement impossible')).toBeNull()
  })
})
