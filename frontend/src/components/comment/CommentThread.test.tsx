import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { onlineManager, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'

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

describe('« Afficher plus » offline (WEB-396)', () => {
  it('says « Pas de connexion » beside the button, and the page comes with the network', async () => {
    server = Array.from({ length: 21 }, (_, i) => comment(i + 1))
    renderThread()
    await screen.findByText('Message 20')
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    act(() => onlineManager.setOnline(false))
    click('Afficher plus de commentaires')
    expect(await screen.findByText('Pas de connexion')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Pas de connexion')
    expect(screen.getByText('Message 1')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Afficher plus de commentaires' })).toBeTruthy()
    vi.restoreAllMocks()
    act(() => onlineManager.setOnline(true))
    expect(await screen.findByText('Message 21')).toBeTruthy()
    expect(screen.queryByText('Pas de connexion')).toBeNull()
  })
})

/** The thread's comments, in the order of the screen. */
const shown = () => screen.queryAllByText(/^(Message \d+|Nouveau.*)$/).map((n) => n.textContent)

async function send(content: string) {
  await waitFor(() => expect(field().disabled).toBe(false))
  type(content)
  click('Envoyer le commentaire')
  await screen.findByText(content)
}

describe('a comment just sent in a thread of more than 20 (WEB-389)', () => {
  let scrolledTo: (string | null)[]

  beforeEach(() => {
    server = Array.from({ length: 20 }, (_, i) => comment(i + 1))
    scrolledTo = []
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolledTo.push(this.textContent)
    })
  })

  it('shows at the end, in view, and stays once the thread is read again', async () => {
    renderThread()
    await screen.findByText('Message 20')
    await send('Nouveau')
    expect(await screen.findByRole('heading', { name: 'Commentaires (21)' })).toBeTruthy()
    expect(shown()).toHaveLength(21)
    expect(shown().at(-1)).toBe('Nouveau')
    expect(scrolledTo).toHaveLength(1)
    expect(scrolledTo[0]).toContain('Nouveau')
  })

  it('is there once after « Afficher plus de commentaires »', async () => {
    renderThread()
    await screen.findByText('Message 20')
    await send('Nouveau')
    fireEvent.click(await screen.findByRole('button', { name: 'Afficher plus de commentaires' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Afficher plus de commentaires' })).toBeNull()
    )
    expect(shown().filter((text) => text === 'Nouveau')).toHaveLength(1)
    // Its page is loaded: it can now be replied to, like the others.
    expect(screen.getAllByRole('button', { name: 'Répondre' })).toHaveLength(21)
  })

  it('two in a row are both there, in order', async () => {
    renderThread()
    await screen.findByText('Message 20')
    await send('Nouveau un')
    await send('Nouveau deux')
    expect(shown().slice(-2)).toEqual(['Nouveau un', 'Nouveau deux'])
  })

  it('offers « Supprimer » but not « Répondre », and does not come back once deleted', async () => {
    renderThread()
    await screen.findByText('Message 20')
    await send('Nouveau')
    await screen.findByRole('heading', { name: 'Commentaires (21)' })
    expect(screen.getAllByRole('button', { name: 'Répondre' })).toHaveLength(20)
    fireEvent.click(screen.getAllByRole('button', { name: 'Supprimer' }).at(-1)!)
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))
    expect(await screen.findByRole('heading', { name: 'Commentaires (20)' })).toBeTruthy()
    expect(screen.queryByText('Nouveau')).toBeNull()
  })

  it('stays when the read that follows fails', async () => {
    renderThread()
    await screen.findByText('Message 20')
    fails = () => true
    await send('Nouveau')
    expect(await screen.findByText('Chargement impossible')).toBeTruthy()
    expect(shown()).toHaveLength(21)
  })

  it('goes when the thread, read to the end, no longer has it', async () => {
    renderThread()
    await screen.findByText('Message 20')
    fails = () => true
    await send('Nouveau')
    await screen.findByText('Chargement impossible')
    // Someone else deletes it meanwhile.
    server = server.slice(0, 20)
    fails = () => false
    click('Réessayer')
    await waitFor(() => expect(screen.queryByText('Nouveau')).toBeNull())
    expect(shown()).toHaveLength(20)
  })

  it('stays when the first read, begun before it was sent, ends after', async () => {
    server = []
    const adapter = AXIOS_INSTANCE.defaults.adapter as AxiosAdapter
    let endFirstRead!: () => void
    AXIOS_INSTANCE.defaults.adapter = async (config) => {
      const answer = await adapter(config)
      if (config.method === 'get' && !endFirstRead) {
        await new Promise<void>((resolve) => (endFirstRead = resolve))
      }
      return answer
    }
    renderThread()
    await waitFor(() => expect(endFirstRead).toBeDefined())
    await send('Nouveau')
    await act(async () => endFirstRead())
    expect(await screen.findByRole('heading', { name: 'Commentaires (1)' })).toBeTruthy()
    expect(shown()).toEqual(['Nouveau'])
  })

  it('does not follow to another ride', async () => {
    const { openRide } = renderThread()
    await screen.findByText('Message 20')
    await send('Nouveau')
    openRide('other')
    expect(await screen.findByText('Aucun commentaire')).toBeTruthy()
    expect(screen.queryByText('Nouveau')).toBeNull()
  })
})
