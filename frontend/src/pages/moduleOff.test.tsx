import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import type { ErrorResponse } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'
import { pathVariants, paths } from '@/config/paths'

/**
 * A section of a team opened by its address while the team has switched the module off (WEB-332).
 * The pages run on their own data hooks — only the HTTP layer is answered here —, because the guard
 * of a detail page depends on what the hook reads once the API has refused the entity.
 */

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const api = vi.hoisted(() => ({
  /** `GET /api/teams/np`; undefined: the team does not answer this reader. */
  team: undefined as Record<string, unknown> | undefined,
}))
vi.mock('@/lib/axiosInstance', async () => {
  const { ApiClientError } = await import('@/lib/apiError')
  const notFound = () =>
    Promise.reject(new ApiClientError(404, { code: 'NOT_FOUND' } as unknown as ErrorResponse))
  return {
    axiosMutator: ({ url }: { url: string }) => {
      if (url === '/api/teams/np') return api.team ? Promise.resolve(api.team) : notFound()
      // A ride and a route are refused, module off or not: the lists answer, empty
      if (/\/(rides|routes)\/[^/]+(\/weather)?$/.test(url) && !/\/(bulk|bounds)$/.test(url)) {
        return notFound()
      }
      if (url.endsWith('/tags')) return Promise.resolve([])
      return Promise.resolve({})
    },
  }
})
// The section's frame stands for the page: its content is each page's own matter.
vi.mock('@/components/team/TeamLayout', () => ({
  TeamLayout: ({ currentTab }: { currentTab: string }) => (
    <div data-testid="section">{currentTab}</div>
  ),
}))

import { TeamPostsPage } from './team/TeamPostsPage'
import { TeamAgendaPage } from './team/TeamAgendaPage'
import { TeamCalendarPage } from './calendar/TeamCalendarPage'
import { RouteListPage } from './route/RouteListPage'
import { RoutesMapPage } from './route/RoutesMapPage'
import { RouteDetailPage } from './route/RouteDetailPage'
import { RideDetailPage } from './ride/RideDetailPage'

const ALL_ON = {
  enableRides: true,
  enableTrips: true,
  enableRoutes: true,
  enablePosts: true,
  enableAds: true,
}
type Modules = Partial<typeof ALL_ON>
const team = (modules: Modules = {}, role: string | null = 'MEMBER') => ({
  slug: 'np',
  name: 'N Peloton',
  role,
  ...ALL_ON,
  ...modules,
})

function Address() {
  return <div data-testid="address">{useLocation().pathname}</div>
}

function open(variants: Record<string, string>, page: ReactElement, at: string) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MantineProvider>
        <MemoryRouter initialEntries={['/avant', at]}>
          <Address />
          <Routes>
            {Object.values(variants).map((path) => (
              <Route key={path} path={path} element={page} />
            ))}
            {Object.values(pathVariants.team(':teamSlug')).map((path) => (
              <Route key={path} path={path} element={<div data-testid="dashboard" />} />
            ))}
            <Route path="*" element={<div data-testid="elsewhere" />} />
          </Routes>
        </MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}

const address = () => screen.getByTestId('address').textContent

beforeEach(() => {
  useAuthStore.setState({ isAuthenticated: true })
})
afterEach(() => {
  cleanup()
  useAuthStore.setState({ isAuthenticated: false })
})

const NO_RIDE_NOR_TRIP = { enableRides: false, enableTrips: false }

/** A page opened by its address, with the modules that send it to the team and those that keep it. */
interface Section {
  open: () => void
  off: Modules[]
  on: Modules[]
}

const sections: Record<string, Section> = {
  posts: {
    open: () => open(pathVariants.teamPosts(':teamSlug'), <TeamPostsPage />, paths.teamPosts('np')),
    off: [{ enablePosts: false }],
    on: [{}, { enableRoutes: false, ...NO_RIDE_NOR_TRIP }],
  },
  agenda: {
    open: () =>
      open(pathVariants.teamAgenda(':teamSlug'), <TeamAgendaPage />, paths.teamAgenda('np')),
    off: [NO_RIDE_NOR_TRIP, { enableRoutes: false }],
    on: [{}, { enableRides: false }, { enableTrips: false }],
  },
  calendar: {
    open: () =>
      open(pathVariants.teamCalendar(':teamSlug'), <TeamCalendarPage />, paths.teamCalendar('np')),
    off: [NO_RIDE_NOR_TRIP, { enableRoutes: false }],
    on: [{}, { enableRides: false }, { enableTrips: false }],
  },
  routes: {
    open: () => open(pathVariants.routes(':teamSlug'), <RouteListPage />, paths.routes('np')),
    off: [{ enableRoutes: false }],
    on: [{}, NO_RIDE_NOR_TRIP],
  },
  'routes map': {
    open: () => open(pathVariants.routesMap(':teamSlug'), <RoutesMapPage />, paths.routesMap('np')),
    off: [{ enableRoutes: false }],
    on: [{}, NO_RIDE_NOR_TRIP],
  },
}

describe.each(Object.entries(sections))('%s of a team, by its address (WEB-332)', (_, section) => {
  it.each(section.off)('leads to the team with %o', async (modules) => {
    api.team = team(modules)
    section.open()
    expect(await screen.findByTestId('dashboard')).toBeInTheDocument()
    expect(address()).toBe(paths.team('np'))
  })

  it.each(section.on)('stays with %o', async (modules) => {
    api.team = team(modules)
    section.open()
    expect(await screen.findByTestId('section')).toBeInTheDocument()
    expect(screen.queryByTestId('dashboard')).toBeNull()
  })
})

it('the calendar sends a visitor to the team at once, not to an agenda that is off too', async () => {
  api.team = team({ enableRoutes: false }, null)
  sections.calendar.open()
  expect(await screen.findByTestId('dashboard')).toBeInTheDocument()
})

const details: Record<string, Section & { notFound: string }> = {
  ride: {
    open: () =>
      open(
        pathVariants.ride(':teamSlug', ':rideSlug'),
        <RideDetailPage />,
        paths.ride('np', 'boucle')
      ),
    off: [{ enableRides: false }, { enableRoutes: false }],
    on: [{}, { enableTrips: false }],
    notFound: 'Sortie introuvable',
  },
  route: {
    open: () =>
      open(
        pathVariants.route(':teamSlug', ':routeSlug'),
        <RouteDetailPage />,
        paths.route('np', 'boucle')
      ),
    off: [{ enableRoutes: false }],
    on: [{}, NO_RIDE_NOR_TRIP],
    notFound: 'Parcours introuvable',
  },
}

describe.each(Object.entries(details))('a %s the API refuses (WEB-332)', (_, detail) => {
  it.each(detail.off)('leads to the team with %o', async (modules) => {
    api.team = team(modules)
    detail.open()
    expect(await screen.findByTestId('dashboard')).toBeInTheDocument()
    expect(address()).toBe(paths.team('np'))
  })

  it.each(detail.on)('is not found with %o', async (modules) => {
    api.team = team(modules)
    detail.open()
    expect(await screen.findByText(detail.notFound)).toBeInTheDocument()
    expect(screen.queryByTestId('dashboard')).toBeNull()
  })

  it('is not found to a reader the team does not answer', async () => {
    api.team = undefined
    detail.open()
    expect(await screen.findByText(detail.notFound)).toBeInTheDocument()
  })
})
