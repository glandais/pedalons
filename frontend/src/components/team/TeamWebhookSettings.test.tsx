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

/** Unfolds a section, and waits for its content: the opening ends a frame or two later. */
async function openSection(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
  await screen.findByRole('button', { name: 'Enregistrer le webhook' })
}

describe('TeamCommentWebhookSettings (NOTIF-23)', () => {
  it('shows its own title, description and switch', async () => {
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    await openSection('Webhook des commentaires')
    expect(screen.getByRole('heading', { name: 'Webhook des commentaires' })).toBeInTheDocument()
    expect(screen.getByText(/jamais le nom de la personne/)).toBeInTheDocument()
    expect(screen.getByText('Envoyer les commentaires')).toBeInTheDocument()
  })

  it('needs a URL for the first save, then saves through the comments hook only', async () => {
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    await openSection('Webhook des commentaires')
    const save = screen.getByRole('button', { name: 'Enregistrer le webhook' })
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

  it('omits the URL when the field is left empty on a configured webhook', async () => {
    hooks.commentsData = {
      configured: true,
      enabled: true,
      language: 'fr',
      maskedUrl: 'https://discord.com/…Zq9x',
      kind: 'DISCORD',
    }
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    await openSection('Webhook des commentaires')
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le webhook' }))
    expect(hooks.comments.save.mutate.mock.calls[0]![0]).toEqual({
      teamSlug: 'vc',
      data: { url: undefined, language: 'fr', enabled: true },
    })
  })

  it('tests the comments webhook, not the announcements one', async () => {
    hooks.commentsData = {
      configured: true,
      enabled: true,
      language: 'fr',
      maskedUrl: 'https://discord.com/…Zq9x',
      kind: 'DISCORD',
    }
    renderWith(<TeamCommentWebhookSettings teamSlug="vc" />)
    await openSection('Webhook des commentaires')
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
    await openSection('Webhook des commentaires')
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le webhook' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Supprimer le webhook des commentaires')).toBeInTheDocument()
    expect(within(dialog).getByText(/Les commentaires ne seront plus publiés/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer le webhook' }))
    expect(hooks.comments.remove.mutate).toHaveBeenCalledTimes(1)
    expect(hooks.comments.remove.mutate.mock.calls[0]![0]).toEqual({ teamSlug: 'vc' })
    expect(hooks.announcements.remove.mutate).not.toHaveBeenCalled()
  })

  it('leaves the announcements section unchanged', async () => {
    renderWith(<TeamWebhookSettings teamSlug="vc" />)
    await openSection('Webhook')
    expect(screen.getByRole('heading', { name: 'Webhook' })).toBeInTheDocument()
    expect(screen.getByText('Envoyer les annonces')).toBeInTheDocument()
  })
})

describe('the folded sections (WEB-414)', () => {
  const ui = () => (
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <TeamCommentWebhookSettings teamSlug="vc" />
      </QueryClientProvider>
    </MantineProvider>
  )
  const row = () => screen.getByRole('button', { name: 'Webhook des commentaires' })
  const discord = { configured: true, enabled: true, language: 'fr', kind: 'DISCORD' }

  it.each([
    ['not set up', { configured: false, enabled: false }, 'Non configuré'],
    ['never used', discord, 'Discord Actif'],
    ['off', { ...discord, enabled: false, lastStatus: 'SENT' }, 'Discord Désactivé'],
    [
      'off after a failure',
      { ...discord, enabled: false, lastStatus: 'FAILED' },
      'Discord Désactivé',
    ],
    ['delivered', { ...discord, lastStatus: 'SENT' }, 'Discord Dernier envoi : Réussi'],
  ])('is folded and says its state: %s', (_why, data, state) => {
    hooks.commentsData = data
    render(ui())
    expect(row()).toHaveAttribute('aria-expanded', 'false')
    expect(row()).toHaveAccessibleDescription(state)
  })

  it('opens by itself after a failed delivery, and stays open once it is repaired', () => {
    hooks.commentsData = { ...discord, lastStatus: 'SENT' }
    const { rerender } = render(ui())
    expect(row()).toHaveAttribute('aria-expanded', 'false')
    hooks.commentsData = { ...discord, lastStatus: 'FAILED' }
    rerender(ui())
    expect(row()).toHaveAttribute('aria-expanded', 'true')
    hooks.commentsData = { ...discord, lastStatus: 'SENT' }
    rerender(ui())
    expect(row()).toHaveAttribute('aria-expanded', 'true')
  })

  it('is open from the start when the last delivery failed, and can be folded', () => {
    hooks.commentsData = { ...discord, lastStatus: 'FAILED' }
    render(ui())
    expect(row()).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(row())
    expect(row()).toHaveAttribute('aria-expanded', 'false')
    expect(row()).toHaveAccessibleDescription('Discord Dernier envoi : Échec')
  })

  it('keeps what was typed when folded', () => {
    render(ui())
    fireEvent.click(row())
    fireEvent.change(screen.getByLabelText('URL du webhook'), { target: { value: 'https://a.b' } })
    fireEvent.click(row())
    fireEvent.click(row())
    expect(screen.getByLabelText('URL du webhook')).toHaveValue('https://a.b')
  })
})
