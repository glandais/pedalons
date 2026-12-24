import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PostDto } from '@/api/dto'
import { Status } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  post: undefined as unknown,
  // The server accepts at once: what the page does next is what these tests look at
  accept: (_variables: unknown, options: { onSuccess: () => void }) => options.onSuccess(),
  // Set to read the post through the cache, as the page does
  read: undefined as undefined | (() => Promise<unknown>),
  // Set to hold the navigation: the page then stays mounted, as under a slow one
  navigate: undefined as undefined | ((to: unknown) => void),
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const router = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...router,
    useNavigate: () => {
      const navigate = router.useNavigate()
      return state.navigate ?? navigate
    },
  }
})

vi.mock('./postDetailData', async () => {
  const { useQuery } = await import('@tanstack/react-query')
  return {
    usePostDetailData: () => {
      useQuery({
        queryKey: ['/api/teams/copains/posts/p'],
        queryFn: () => state.read!(),
        enabled: !!state.read,
        staleTime: Infinity,
      })
      return { post: { data: state.post, isLoading: false, error: null, refetch: () => {} } }
    },
  }
})
vi.mock('@/api/endpoints/posts/posts', async (importOriginal) => {
  const accepted = () => ({ mutate: state.accept, isPending: false })
  return {
    ...(await importOriginal<typeof import('@/api/endpoints/posts/posts')>()),
    useUpdatePost: accepted,
    useDeletePost: accepted,
    useUndeletePost: accepted,
    usePurgePost: accepted,
  }
})
vi.mock('@/hooks/useCanonicalPath', () => ({ useCanonicalPath: () => {} }))
vi.mock('@/components/team/TeamContextBanner', () => ({ TeamContextBanner: () => null }))
vi.mock('@/components/moderation/ContentActionsMenu', () => ({ ContentActionsMenu: () => null }))
vi.mock('@/components/common/MediaDisplay', () => ({ MediaDisplay: () => null }))
vi.mock('@/components/common/EntityLogo', () => ({ EntityLogo: () => null }))
vi.mock('@/components/common/UserAvatar', () => ({ UserAvatar: () => null }))
vi.mock('@/components/common/Rendezvous', () => ({ Rendezvous: () => null }))
vi.mock('@/components/tag', () => ({ TagList: () => null }))
vi.mock('@/components/comment', () => ({ CommentSection: () => null }))
vi.mock('@/components/publication/DetailHeader', () => ({
  DetailHeader: ({ edit, children }: { edit: React.ReactNode; children: React.ReactNode }) => (
    <div>
      {edit}
      {children}
    </div>
  ),
}))
vi.mock('@/components/publication/EditMenuButton', async () => {
  const { Menu } = await import('@mantine/core')
  return {
    EditMenuButton: ({ children }: { children: React.ReactNode }) => (
      <Menu opened withinPortal={false}>
        <Menu.Target>
          <button>menu</button>
        </Menu.Target>
        <Menu.Dropdown>{children}</Menu.Dropdown>
      </Menu>
    ),
  }
})

import { getGetPostQueryKey } from '@/api/endpoints/posts/posts'
import {
  getListAllPublicationsQueryKey,
  getListPublicationsQueryKey,
} from '@/api/endpoints/publications/publications'
import { getGetTeamDashboardQueryKey } from '@/api/endpoints/teams/teams'
import { PostDetailPage } from './PostDetailPage'

const post = (over: Partial<PostDto> = {}) =>
  ({
    slug: 'p',
    name: 'Un mot',
    status: Status.PUBLISHED,
    deleted: false,
    dateTime: '2027-01-10T08:00:00Z',
    timezone: 'Europe/Paris',
    media: { assets: {}, attachments: [], gallery: [] },
    tags: [],
    team: { slug: 'copains', name: 'Les Copains', accessible: true },
    permissions: { canEdit: true, canDelete: true, canComment: false },
    ...over,
  }) as unknown as PostDto

const renderPage = (client = new QueryClient()) =>
  render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/teams/copains/posts/p']}>
          <Routes>
            <Route path="/teams/:teamSlug/posts/:postSlug" element={<PostDetailPage />} />
            <Route path="*" element={null} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )

describe('PostDetailPage cancel dialog (MOB-206, WEB-374)', () => {
  afterEach(cleanup)

  it('closes the cancellation with « Garder la publication », not a second « Annuler »', async () => {
    state.post = post()
    renderPage()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Annuler la publication' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Garder la publication' })).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Annuler' })).toBeNull()
  })
})

describe('PostDetailPage refreshes what shows the post elsewhere (WEB-388)', () => {
  afterEach(cleanup)

  const home = getListAllPublicationsQueryKey({ page: 0 })
  const dashboard = getGetTeamDashboardQueryKey('copains')
  const teamList = getListPublicationsQueryKey('copains', { page: 0 })
  const detail = getGetPostQueryKey('copains', 'p')

  /** The page over a cache where the home page, the dashboard and the team's list were just read. */
  const openPage = (shown: PostDto) => {
    state.post = shown
    const client = new QueryClient()
    for (const key of [home, dashboard, teamList, detail]) client.setQueryData(key, {} as never)
    renderPage(client)
    return (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated
  }
  const choose = (name: string) => fireEvent.click(screen.getByRole('menuitem', { name }))
  const confirm = async (name: string) =>
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name }))

  it('after « Publier »', () => {
    const invalidated = openPage(post({ status: Status.DRAFT }))
    choose('Publier')
    expect([home, dashboard, teamList, detail].map(invalidated)).toEqual([true, true, true, true])
  })

  it('after « Annuler la publication »', async () => {
    const invalidated = openPage(post())
    choose('Annuler la publication')
    await confirm('Annuler la publication')
    expect([home, dashboard, teamList, detail].map(invalidated)).toEqual([true, true, true, true])
  })

  it('after « Supprimer », without reading again the post just deleted', async () => {
    const invalidated = openPage(post())
    choose('Supprimer')
    await confirm('Supprimer')
    expect([home, dashboard, teamList].map(invalidated)).toEqual([true, true, true])
    expect(invalidated(detail)).toBe(false)
  })

  it('never reads the purged post again while the page lingers (WEB-394)', async () => {
    const read = vi.fn().mockResolvedValue({})
    state.read = read
    state.navigate = vi.fn()
    state.post = post({ deleted: true })
    const client = new QueryClient()
    client.setQueryData(detail, {} as never)
    const { unmount } = renderPage(client)
    choose('Supprimer définitivement')
    await confirm('Supprimer définitivement')
    expect(state.navigate).toHaveBeenCalled()
    expect(read).not.toHaveBeenCalled()
    unmount()
    expect(client.getQueryData(detail)).toBeUndefined()
    state.read = undefined
    state.navigate = undefined
  })

  it('after « Supprimer définitivement », and forgets the post', async () => {
    const invalidated = openPage(post({ deleted: true }))
    choose('Supprimer définitivement')
    await confirm('Supprimer définitivement')
    expect([home, dashboard, teamList].map(invalidated)).toEqual([true, true, true])
    expect(invalidated(detail)).toBeUndefined()
  })
})
