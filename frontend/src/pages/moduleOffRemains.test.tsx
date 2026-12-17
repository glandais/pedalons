import type { ReactElement, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TagTarget } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'
import { pathVariants, paths } from '@/config/paths'

/**
 * What a page that stays open still shows of a module the team switched off (WEB-333): the figures
 * of « À propos », the kinds of tags, the kinds of the personal calendar. On the pages' own data
 * hooks, the HTTP layer alone answered here.
 */

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const api = vi.hoisted(() => ({
  team: {} as Record<string, unknown>,
  teams: { teams: [], total: 0 } as { teams: unknown[]; total: number },
  tags: [] as unknown[],
  events: [] as unknown[],
}))
vi.mock('@/lib/axiosInstance', () => ({
  axiosMutator: ({ url }: { url: string }) => {
    if (url === '/api/teams') return Promise.resolve(api.teams)
    if (url === '/api/teams/np') return Promise.resolve(api.team)
    if (url.endsWith('/tags')) return Promise.resolve(api.tags)
    if (url.includes('/events')) return Promise.resolve({ events: api.events })
    return Promise.resolve({})
  },
}))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock('@/components/team/TeamLayout', () => ({
  TeamLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('@/components/team/TeamAdminLayout', () => ({
  TeamAdminLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('@/components/calendar/IcsFeedSettings', () => ({ IcsFeedSettings: () => null }))
// The grid's own rendering is CalendarView's matter: the events it is handed.
vi.mock('@/components/calendar/CalendarView', () => ({
  CalendarView: ({ events }: { events: { id: string; title: string }[] }) => (
    <ul>
      {events.map((event) => (
        <li key={event.id}>{event.title}</li>
      ))}
    </ul>
  ),
}))

import { calendarKinds } from './calendar/calendarData'
import { CalendarPage } from './calendar/CalendarPage'
import { TeamAboutPage } from './team/TeamAboutPage'
import { TeamTagsPage } from './team/TeamTagsPage'

const ALL_ON = {
  enableRides: true,
  enableTrips: true,
  enableRoutes: true,
  enablePosts: true,
  enableAds: true,
}
type Modules = Partial<typeof ALL_ON>
const team = (slug: string, modules: Modules = {}) =>
  ({
    slug,
    name: `Équipe ${slug}`,
    role: 'ADMIN',
    memberCount: 12,
    upcomingRideCount: 3,
    routeCount: 47,
    about: { markdown: '', assets: { attachments: [] } },
    media: { markdown: '', assets: { attachments: [] } },
    ...ALL_ON,
    ...modules,
  }) as never

function open(page: ReactElement, at: string, variants: Record<string, string> = { any: '*' }) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MantineProvider>
        <MemoryRouter initialEntries={[at]}>
          <Routes>
            {Object.values(variants).map((path) => (
              <Route key={path} path={path} element={page} />
            ))}
          </Routes>
        </MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  useAuthStore.setState({ isAuthenticated: true })
  api.tags = []
  api.teams = { teams: [], total: 0 }
})
afterEach(() => {
  cleanup()
  useAuthStore.setState({ isAuthenticated: false })
})

describe('« À propos » (WEB-333)', () => {
  const figures: [Modules, boolean, boolean][] = [
    [{}, true, true],
    [{ enableRides: false }, false, true],
    [{ enableRoutes: false }, false, false],
    [{ enableTrips: false }, true, true],
  ]
  it.each(figures)('with %o: rides %s, routes %s', async (modules, rides, routes) => {
    api.team = team('np', modules)
    open(<TeamAboutPage />, paths.teamAbout('np'), pathVariants.teamAbout(':teamSlug'))
    expect(await screen.findByText('Membres')).toBeInTheDocument()
    expect(screen.queryAllByText('Sorties à venir')).toHaveLength(rides ? 1 : 0)
    expect(screen.queryAllByText('Parcours')).toHaveLength(routes ? 1 : 0)
    expect(screen.queryAllByText('47')).toHaveLength(routes ? 1 : 0)
  })
})

describe('the tags of a team (WEB-333)', () => {
  const tabs = async () => (await screen.findAllByRole('tab')).map((tab) => tab.textContent)
  const tag = (type: TagTarget) => ({
    id: type,
    type,
    label: 'Club',
    color: 'GREEN',
    usageCount: 1,
  })

  it('has every kind with every module', async () => {
    api.team = team('np')
    open(<TeamTagsPage />, paths.teamAdminTags('np'), pathVariants.teamAdminTags(':teamSlug'))
    expect(await tabs()).toEqual([
      'Sorties0',
      'Publications0',
      'Voyages0',
      'Parcours0',
      'Annonces0',
    ])
  })

  it('has neither the rides nor the trips without the routes', async () => {
    api.team = team('np', { enableRoutes: false })
    open(<TeamTagsPage />, paths.teamAdminTags('np'), pathVariants.teamAdminTags(':teamSlug'))
    expect(await tabs()).toEqual(['Publications0', 'Annonces0'])
  })

  it('keeps a kind that still has tags, so they stay manageable', async () => {
    api.team = team('np', { enableRoutes: false })
    api.tags = [tag('RIDE')]
    open(<TeamTagsPage />, paths.teamAdminTags('np'), pathVariants.teamAdminTags(':teamSlug'))
    expect(await screen.findByRole('tab', { name: /Sorties/ })).toBeInTheDocument()
    expect(await tabs()).toEqual(['Sorties1', 'Publications0', 'Annonces0'])
  })
})

describe('the kinds of the personal calendar (WEB-333)', () => {
  const rides = team('rides', { enableTrips: false })
  const trips = team('trips', { enableRides: false })
  const none = team('none', { enableRoutes: false })
  const both = { rides: true, trips: true }

  it("are the chosen team's", () => {
    const list = { teams: [rides, trips, none], total: 3 }
    expect(calendarKinds(list, 'rides')).toEqual({ rides: true, trips: false })
    expect(calendarKinds(list, 'trips')).toEqual({ rides: false, trips: true })
    expect(calendarKinds(list, 'none')).toEqual({ rides: false, trips: false })
  })

  it('are those the teams have together, without a choice', () => {
    expect(calendarKinds({ teams: [rides, trips], total: 2 }, undefined)).toEqual(both)
    expect(calendarKinds({ teams: [rides, none], total: 2 }, undefined)).toEqual({
      rides: true,
      trips: false,
    })
  })

  it('are both when the teams cannot tell', () => {
    expect(calendarKinds(undefined, undefined)).toEqual(both)
    expect(calendarKinds({ teams: [], total: 0 }, undefined)).toEqual(both)
    // Cut at its first page: another team may have the trips
    expect(calendarKinds({ teams: [rides], total: 21 }, undefined)).toEqual(both)
    expect(calendarKinds({ teams: [rides], total: 1 }, 'ailleurs')).toEqual(both)
    // A team that is in the cut list is known all the same
    expect(calendarKinds({ teams: [rides], total: 21 }, 'rides').trips).toBe(false)
  })

  it('offers the kinds of the chosen team, and reads a kind it lacks as « Tout »', async () => {
    api.teams = { teams: [rides, trips], total: 2 }
    api.events = [{ id: 'r', title: 'Sortie du mardi', type: 'RIDE' }]
    open(<CalendarPage />, '/calendrier?team=rides&type=trip')
    expect(await screen.findByRole('radio', { name: 'Sorties' })).toBeInTheDocument()
    await vi.waitFor(() => expect(screen.queryByRole('radio', { name: 'Voyages' })).toBeNull())
    expect(screen.getByRole('radio', { name: 'Tout' })).toBeChecked()
    expect(await screen.findByText('Sortie du mardi')).toBeInTheDocument()
  })

  it('offers no kind at all for a team with neither', async () => {
    api.teams = { teams: [rides, none], total: 2 }
    open(<CalendarPage />, '/calendrier?team=none')
    await vi.waitFor(() => expect(screen.queryByRole('radio', { name: 'Tout' })).toBeNull())
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })
})
