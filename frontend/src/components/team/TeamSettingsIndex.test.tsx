import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TeamTier, Visibility } from '@/api/dto'
import type { TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const webhooks = vi.hoisted(() => ({
  announcements: {} as { data?: unknown; isError?: boolean },
  comments: {} as { data?: unknown; isError?: boolean },
}))
vi.mock('@/api/endpoints/team-webhook/team-webhook', () => ({
  useGetTeamWebhook: () => webhooks.announcements,
  useGetTeamCommentWebhook: () => webhooks.comments,
}))

import { TeamSettingsIndex } from './TeamSettingsIndex'
import { paths } from '@/config/paths'

function show(overrides: Record<string, unknown> = {}) {
  const team = {
    slug: 'vc',
    name: 'Vélo Club',
    timezone: 'Europe/Paris',
    visibility: Visibility.PUBLIC,
    joinable: true,
    enableRoutes: true,
    enableRides: true,
    enableTrips: true,
    enablePosts: true,
    enableAds: true,
    tier: TeamTier.FREE,
    memberCount: 24,
    memberLimit: 25,
    ...overrides,
  } as unknown as TeamDetailDto
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TeamSettingsIndex team={team} />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const off = { configured: false, enabled: false }
beforeEach(() => {
  webhooks.announcements = { data: off }
  webhooks.comments = { data: off }
})
afterEach(cleanup)

/** A row's text: the label, a real space, then its state. */
const row = (label: string) =>
  screen.getAllByRole('link').find((a) => a.textContent!.startsWith(`${label} `))!
const hasState = (label: string, state: string) =>
  expect(row(label).textContent?.replace(/\s+/g, ' ').trim()).toBe(`${label} ${state}`)

describe('TeamSettingsIndex (WEB-414)', () => {
  it('has a row per subject, to its page', () => {
    show()
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(
      [
        paths.teamSettingsIdentity,
        paths.teamSettingsDepartures,
        paths.teamSettingsVisibility,
        paths.teamSettingsFeatures,
        paths.teamSettingsPlan,
        paths.teamSettingsWebhooks,
        paths.teamSettingsDelete,
      ].map((to) => to('vc'))
    )
  })

  it('says where each subject stands', () => {
    show({ defaultStartPlace: { id: 'p1', name: 'Parking du stade' } })
    hasState('Identité', 'Vélo Club · logo, URL, description, localisation')
    hasState('Départs et horaires', 'Parking du stade · heure de Paris')
    hasState('Visibilité et adhésion', 'Public · on entre librement')
    hasState('Fonctions', 'Parcours, sorties, voyages, publications, annonces')
    hasState('Offre', 'Essentielle · 24 / 25 membres')
    hasState("Supprimer l'équipe", 'Avec une confirmation')
  })

  it('says there is no default place', () => {
    show()
    hasState('Départs et horaires', 'Aucun lieu par défaut · heure de Paris')
  })

  it.each([
    [{ visibility: Visibility.TEAM }, 'Équipe uniquement · on entre sur invitation'],
    [
      { visibility: Visibility.PUBLIC_UNLISTED, joinable: false },
      'Non répertorié · on entre sur demande',
    ],
  ])('says who sees the team and how one joins', (team, state) => {
    show(team)
    hasState('Visibilité et adhésion', state)
  })

  it('leaves out rides and trips without routes, and says when nothing is on', () => {
    show({ enableRoutes: false, enableAds: false })
    hasState('Fonctions', 'Publications')
    cleanup()
    show({ enableRoutes: false, enableAds: false, enablePosts: false })
    hasState('Fonctions', 'Aucune fonction activée')
  })

  it('counts the members of an unlimited team', () => {
    show({ tier: TeamTier.UNLOCKED, memberLimit: undefined, memberCount: 40 })
    hasState('Offre', 'Illimitée · 40 membres')
  })

  const discord = { configured: true, enabled: true, kind: 'DISCORD' }

  it.each([
    ['not set up', off, 'Aucun webhook'],
    ['never used', discord, 'Commentaires : Discord Actif'],
    ['off', { ...discord, enabled: false, lastStatus: 'SENT' }, 'Commentaires : Discord Désactivé'],
    [
      'off after a failure',
      { ...discord, enabled: false, lastStatus: 'FAILED' },
      'Commentaires : Discord Désactivé',
    ],
    [
      'delivered',
      { ...discord, lastStatus: 'SENT' },
      'Commentaires : Discord Dernier envoi : Réussi',
    ],
    [
      'enabled and failed',
      { ...discord, lastStatus: 'FAILED' },
      'Commentaires : Discord Dernier envoi : Échec',
    ],
  ])('says the state of a webhook: %s', (_why, data, state) => {
    webhooks.comments = { data }
    show()
    hasState('Webhooks', state)
  })

  it('has one line per configured webhook', () => {
    webhooks.announcements = { data: { ...discord, kind: 'SLACK' } }
    webhooks.comments = { data: discord }
    show()
    hasState('Webhooks', 'Annonces : Slack Actif Commentaires : Discord Actif')
  })

  it('says when the state cannot be read', () => {
    webhooks.comments = { isError: true }
    show()
    hasState('Webhooks', 'État indisponible')
  })

  it('says nothing while loading', () => {
    webhooks.comments = {}
    show()
    expect(row('Webhooks').textContent?.trim()).toBe('Webhooks')
  })
})
