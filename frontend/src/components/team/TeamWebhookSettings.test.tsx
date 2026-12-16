import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const hooks = vi.hoisted(() => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false })
  return {
    announcements: { save: mutation(), remove: mutation(), test: mutation() },
    comments: { save: mutation(), remove: mutation(), test: mutation() },
    announcementsData: { configured: false, enabled: false, language: 'fr' } as Record<
      string,
      unknown
    >,
    commentsData: { configured: false, enabled: false, language: 'fr' } as Record<string, unknown>,
  }
})

vi.mock('@/api/endpoints/team-webhook/team-webhook', () => ({
  useGetTeamWebhook: () => ({ data: hooks.announcementsData }),
  useSaveTeamWebhook: () => hooks.announcements.save,
  useDeleteTeamWebhook: () => hooks.announcements.remove,
  useTestTeamWebhook: () => hooks.announcements.test,
  getGetTeamWebhookQueryKey: (slug: string) => ['webhook', slug],
  useGetTeamCommentWebhook: () => ({ data: hooks.commentsData }),
  useSaveTeamCommentWebhook: () => hooks.comments.save,
  useDeleteTeamCommentWebhook: () => hooks.comments.remove,
  useTestTeamCommentWebhook: () => hooks.comments.test,
  getGetTeamCommentWebhookQueryKey: (slug: string) => ['webhook-comments', slug],
}))

import { TeamCommentWebhookSettings, TeamWebhookSettings } from './TeamWebhookSettings'

function renderWith(ui: React.ReactElement) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
    </MantineProvider>
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  hooks.commentsData = { configured: false, enabled: false, language: 'fr' }
})

describe('TeamCommentWebhookSettings (NOTIF-23)', () => {
  it('shows its own title, description and switch', () => {
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    expect(screen.getByRole('heading', { name: 'Webhook des commentaires' })).toBeInTheDocument()
    expect(screen.getByText(/jamais le nom de la personne/)).toBeInTheDocument()
    expect(screen.getByText('Envoyer les commentaires')).toBeInTheDocument()
  })

  it('needs a URL for the first save, then saves through the comments hook only', () => {
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    const save = screen.getByRole('button', { name: 'Enregistrer' })
    expect(save).toBeDisabled()

    fireEvent.change(screen.getByLabelText('URL du webhook'), {
      target: { value: 'https://hooks.slack.com/services/T/B/x' },
    })
    expect(save).toBeEnabled()
    fireEvent.click(save)

    expect(hooks.comments.save.mutate).toHaveBeenCalledTimes(1)
    expect(hooks.comments.save.mutate.mock.calls[0]![0]).toEqual({
      teamSlug: 'vc',
      data: { url: 'https://hooks.slack.com/services/T/B/x', language: 'fr', enabled: true },
    })
    expect(hooks.announcements.save.mutate).not.toHaveBeenCalled()
  })

  it('omits the URL when the field is left empty on a configured webhook', () => {
    hooks.commentsData = {
      configured: true,
      enabled: true,
      language: 'fr',
      maskedUrl: 'https://discord.com/…Zq9x',
      kind: 'DISCORD',
    }
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(hooks.comments.save.mutate.mock.calls[0]![0]).toEqual({
      teamSlug: 'vc',
      data: { url: undefined, language: 'fr', enabled: true },
    })
  })

  it('tests the comments webhook, not the announcements one', () => {
    hooks.commentsData = {
      configured: true,
      enabled: true,
      language: 'fr',
      maskedUrl: 'https://discord.com/…Zq9x',
      kind: 'DISCORD',
    }
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer un message de test' }))
    expect(hooks.comments.test.mutate).toHaveBeenCalledTimes(1)
    expect(hooks.announcements.test.mutate).not.toHaveBeenCalled()
  })

  it('deletes through the comments hook only, after its own confirmation', async () => {
    hooks.commentsData = {
      configured: true,
      enabled: true,
      language: 'fr',
      maskedUrl: 'https://discord.com/…Zq9x',
      kind: 'DISCORD',
    }
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le webhook' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Supprimer le webhook des commentaires')).toBeInTheDocument()
    expect(within(dialog).getByText(/Les commentaires ne seront plus publiés/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer le webhook' }))
    expect(hooks.comments.remove.mutate).toHaveBeenCalledTimes(1)
    expect(hooks.comments.remove.mutate.mock.calls[0]![0]).toEqual({ teamSlug: 'vc' })
    expect(hooks.announcements.remove.mutate).not.toHaveBeenCalled()
  })

  it('leaves the announcements section unchanged', () => {
    renderWith(<TeamWebhookSettings teamSlug="vc" />)
    expect(screen.getByRole('heading', { name: 'Webhook' })).toBeInTheDocument()
    expect(screen.getByText('Envoyer les annonces')).toBeInTheDocument()
  })
})
