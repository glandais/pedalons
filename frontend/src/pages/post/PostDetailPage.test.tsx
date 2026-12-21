import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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

const state = vi.hoisted(() => ({ post: undefined as unknown }))

vi.mock('./postDetailData', () => ({
  usePostDetailData: () => ({
    post: { data: state.post, isLoading: false, error: null, refetch: () => {} },
  }),
}))
vi.mock('@/api/endpoints/posts/posts', () => {
  const idle = () => ({ mutate: vi.fn(), isPending: false })
  return {
    useUpdatePost: idle,
    useDeletePost: idle,
    useUndeletePost: idle,
    usePurgePost: idle,
    getGetPostQueryKey: () => ['post'],
  }
})
vi.mock('@/api/endpoints/publications/publications', () => ({
  getListPublicationsQueryKey: () => ['publications'],
}))
vi.mock('@/api/endpoints/teams/teams', () => ({ getGetTeamDashboardQueryKey: () => ['dashboard'] }))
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

import { PostDetailPage } from './PostDetailPage'

describe('PostDetailPage cancel dialog (MOB-206, WEB-374)', () => {
  afterEach(cleanup)

  it('closes the cancellation with « Garder la publication », not a second « Annuler »', async () => {
    state.post = {
      slug: 'p',
      name: 'Un mot',
      status: Status.PUBLISHED,
      deleted: false,
      media: { assets: {} },
      tags: [],
      team: { slug: 'copains', name: 'Les Copains', accessible: true },
      permissions: { canEdit: true, canDelete: true, canComment: false },
    } as unknown as PostDto
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <PostDetailPage />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
    fireEvent.click(screen.getByRole('menuitem', { name: 'Annuler la publication' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Garder la publication' })).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Annuler' })).toBeNull()
  })
})
