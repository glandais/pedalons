import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'
import { paths } from '@/config/paths'
import { getCurrentLocale } from '@/config/locale-context'
import { HELP_PAGES } from '@/pages/help/helpCatalog'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))

// Keys, not wording: the assertions read which text is shown, not how it is phrased.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))

const auth = { isAuthenticated: false }
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }))

let singleTeam = false
let mcpUrl: string | null = null
vi.mock('@/config/appConfig', () => ({
  isSingleTeam: () => singleTeam,
  getMcpUrl: () => mcpUrl,
}))

const generator: { team: { slug: string } | undefined; isPending: boolean } = {
  team: undefined,
  isPending: false,
}
vi.mock('./featuresData', () => ({ useGeneratorTeam: () => generator }))

vi.mock('./visuals/DemoMap', () => ({
  DemoMap: ({ scene }: { scene: string }) => <div data-testid="demo-map" data-scene={scene} />,
}))

import { FeaturesPage } from './FeaturesPage'

function renderPage() {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/fonctionnalites']}>
          <FeaturesPage />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const helpHref = (id: (typeof HELP_PAGES)[number]['id']) =>
  paths.helpPage(HELP_PAGES.find((page) => page.id === id)!.slugs[getCurrentLocale()])

const helpLinksOf = (section: string) =>
  within(document.getElementById(section)!)
    .queryAllByRole('link', { name: /^help\.pages\./ })
    .map((a) => a.getAttribute('href'))

const chipHrefs = () =>
  within(screen.getByRole('navigation', { name: 'features.jump.label' }))
    .getAllByRole('link')
    .map((a) => a.getAttribute('href'))

const newsHrefs = () =>
  within(
    screen.getByRole('heading', { level: 2, name: 'features.news.title' }).parentElement!
      .parentElement!
  )
    .getAllByRole('link')
    .map((a) => a.getAttribute('href'))

const SECTIONS = ['rides', 'routes', 'weather', 'devices', 'trips', 'apps', 'more', 'roles', 'plan']

afterEach(() => {
  cleanup()
  auth.isAuthenticated = false
  singleTeam = false
  mcpUrl = null
  generator.team = undefined
  generator.isPending = false
})

describe('FeaturesPage', () => {
  it('renders every section, each reachable from its jump chip', () => {
    renderPage()
    expect(chipHrefs()).toEqual(SECTIONS.map((id) => `#${id}`))
    const rendered = Array.from(document.querySelectorAll('section[id]')).map((s) => s.id)
    expect(rendered).toEqual(SECTIONS)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('features.hero.title')
  })

  it('puts the jump chips above the « what is new » cards', () => {
    renderPage()
    const nav = screen.getByRole('navigation', { name: 'features.jump.label' })
    const news = screen.getByRole('heading', { level: 2, name: 'features.news.title' })
    expect(nav.compareDocumentPosition(news) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('draws the generator as it is: direction grid, two proposals to open in the editor', () => {
    renderPage()
    const routes = document.getElementById('routes')!
    expect(within(routes).getAllByText('routeGenerator.card.open')).toHaveLength(2)
    expect(within(routes).getAllByText('routeGenerator.card.title')).toHaveLength(2)
    expect(within(routes).getByText('routeGenerator.bearing.label')).toBeInTheDocument()
    expect(within(routes).queryByText('routeGenerator.card.use')).toBeNull()
    expect(within(routes).getAllByTestId('demo-map')).toHaveLength(1)
    expect(within(routes).getByTestId('demo-map')).toHaveAttribute('data-scene', 'generator')
    expect(within(routes).getAllByText('routeGenerator.card.teamShare')).toHaveLength(2)
    expect(within(routes).queryByText('routeGenerator.card.unpaved')).toBeNull()
    expect(within(routes).queryByText('routeGenerator.unpaved.label')).toBeNull()
  })

  it('draws the group page on a map and the GPS screen as the real thumbnails', () => {
    renderPage()
    const rides = within(document.getElementById('rides')!)
    expect(rides.getByTestId('demo-map')).toHaveAttribute('data-scene', 'group')
    const devices = document.getElementById('devices')!
    const srcs = Array.from(devices.querySelectorAll('img')).map((img) => img.getAttribute('src'))
    expect(srcs.some((src) => src?.includes('gps-thumbnail-light'))).toBe(true)
    expect(srcs.some((src) => src?.includes('gps-thumbnail-dark'))).toBe(true)
    expect(within(devices).queryByText('features.demo.device.distance')).toBeNull()
  })

  it("shows the ride's page on one group: the bar of groups, counts only", () => {
    renderPage()
    const rides = within(document.getElementById('rides')!)
    expect(rides.getByTestId('demo-group-bar')).toBeInTheDocument()
    expect(rides.queryByText('rides.detail.groups.join')).toBeNull()
    expect(rides.getAllByText('rides.detail.groups.switchTo')).toHaveLength(1)
    expect(rides.getAllByText('rides.detail.groups.joined')).toHaveLength(1)
    expect(rides.getByText('rides.group.participantsTitle')).toBeInTheDocument()
    expect(rides.getByText('routes.gps.button')).toBeInTheDocument()
    expect(rides.getByText('features.rides.point5')).toBeInTheDocument()
    const weather = within(document.getElementById('weather')!)
    expect(weather.getByText('rides.weather.route.timeline.title')).toBeInTheDocument()
  })

  it('draws the weather from one real forecast: wind map, legend, band and six passages', () => {
    renderPage()
    const weather = within(document.getElementById('weather')!)
    expect(weather.getByTestId('demo-map')).toHaveAttribute('data-scene', 'weather')
    expect(weather.getByTestId('trace-legend')).toBeInTheDocument()
    expect(weather.getByText('routes.surface.colorBy.difficulty')).toBeInTheDocument()
    expect(weather.getAllByText('rides.weather.relativeWindShort.TAIL').length).toBeGreaterThan(0)
    expect(weather.getAllByText('rides.weather.percent')).toHaveLength(6)
  })

  it('presents the GPS feature by its points, not by a list of makes', () => {
    renderPage()
    const devices = document.getElementById('devices')!
    for (const key of [
      'features.devices.point1',
      'features.devices.point2',
      'features.devices.point3',
      'features.devices.point4',
    ]) {
      expect(within(devices).getAllByText(key).length).toBeGreaterThan(0)
    }
  })

  it('links each « what is new » card to its section', () => {
    renderPage()
    expect(newsHrefs()).toEqual(['#rides', '#routes', '#weather', '#trips'])
    expect(screen.queryByText('features.news.ai.title')).toBeNull()
    expect(screen.queryByText('features.more.ai.title')).toBeNull()
    expect(document.querySelector('.features-more')).toHaveAttribute('data-count', '4')
  })

  it('presents the AI assistants where an MCP server runs', () => {
    mcpUrl = 'https://mcp.example.test/mcp'
    renderPage()
    expect(newsHrefs()).toEqual(['#rides', '#routes', '#weather', '#more'])
    expect(screen.queryByText('features.news.stages.title')).toBeNull()
    const more = within(document.getElementById('more')!)
    expect(more.getByRole('heading', { name: 'features.more.ai.title' })).toBeInTheDocument()
    expect(helpLinksOf('more')).toEqual([helpHref('ai-assistants')])
    expect(document.querySelector('.features-more')).toHaveAttribute('data-count', '5')
  })

  it('links the apps page', () => {
    renderPage()
    expect(screen.getByRole('link', { name: 'features.apps.link' })).toHaveAttribute(
      'href',
      paths.apps()
    )
  })

  it('leads from each feature to its help pages', () => {
    renderPage()
    expect(helpLinksOf('rides')).toEqual(
      (['join-ride', 'create-ride', 'ride-program'] as const).map(helpHref)
    )
    expect(helpLinksOf('routes')).toEqual(
      (['generate-route', 'retouch-route', 'find-route'] as const).map(helpHref)
    )
    expect(helpLinksOf('weather')).toEqual([helpHref('ride-weather')])
    expect(helpLinksOf('devices')).toEqual([helpHref('send-to-gps')])
    expect(helpLinksOf('trips')).toEqual((['join-trip', 'organize-trip'] as const).map(helpHref))
    expect(helpLinksOf('apps')).toEqual((['install-app', 'device-apps'] as const).map(helpHref))
    expect(helpLinksOf('plan')).toEqual([helpHref('plans')])
  })

  it('shows the free plan and its limits', () => {
    renderPage()
    const plan = within(document.getElementById('plan')!)
    for (const key of [
      'features.plan.included.point1',
      'features.plan.limits.point1',
      'features.plan.limits.point2',
      'features.plan.limits.more',
    ]) {
      expect(plan.getByText(key)).toBeInTheDocument()
    }
  })

  it('has no plan to show on a single-team site', () => {
    singleTeam = true
    renderPage()
    expect(document.getElementById('plan')).toBeNull()
    expect(chipHrefs()).toEqual(SECTIONS.filter((id) => id !== 'plan').map((id) => `#${id}`))
  })

  it('leads to the help centre', () => {
    renderPage()
    expect(screen.getByRole('link', { name: 'features.help.link' })).toHaveAttribute(
      'href',
      paths.help()
    )
  })

  it('shows the routes chapter: three ways and the library', () => {
    renderPage()
    const routes = document.getElementById('routes')!
    for (const key of [
      'features.routes.generate.title',
      'features.routes.trace.title',
      'features.routes.retouch.title',
      'features.routes.library.point6',
    ]) {
      expect(within(routes).getAllByText(key).length).toBeGreaterThan(0)
    }
  })

  // `hidden`: the sticky bar is hidden by CSS at jsdom's viewport width, yet in the markup.
  const links = (name: string) => screen.queryAllByRole('link', { name, hidden: true })

  it('offers team creation and browsing in the hero to a visitor', () => {
    renderPage()
    const hero = within(document.querySelector<HTMLElement>('.features-hero')!)
    expect(hero.getByRole('link', { name: 'features.cta.createTeam' })).toHaveAttribute(
      'href',
      paths.teamsNew()
    )
    expect(hero.getByRole('link', { name: 'features.cta.browseTeams' })).toHaveAttribute(
      'href',
      paths.teams()
    )
    expect(hero.queryByRole('link', { name: 'features.cta.signIn' })).toBeNull()
    // Final band and sticky bar.
    expect(links('features.cta.browseTeams').length).toBe(2)
    expect(links('features.cta.signUp').length).toBe(2)
    expect(links('features.cta.signIn').length).toBe(1)
    expect(links('features.cta.generate').length).toBe(0)
    expect(links('features.cta.backToFeed').length).toBe(0)
  })

  it('keeps the hero sign-up on a single-team site', () => {
    singleTeam = true
    renderPage()
    expect(links('features.cta.signUp').length).toBe(3)
    expect(links('features.cta.signIn').length).toBe(2)
    expect(links('features.cta.browseTeams').length).toBe(0)
    expect(links('features.cta.createTeam').length).toBe(0)
  })

  it('opens the generator of a member who may generate', () => {
    auth.isAuthenticated = true
    generator.team = { slug: 'vc-craponne' }
    renderPage()
    expect(screen.getByRole('link', { name: /features\.cta\.generate/ })).toHaveAttribute(
      'href',
      paths.routeGenerate('vc-craponne')
    )
    expect(links('features.cta.browseTeams').length).toBe(2)
    expect(links('features.cta.backToFeed').length).toBe(1)
    expect(links('features.cta.signUp').length).toBe(0)
    expect(links('features.cta.signIn').length).toBe(0)
    expect(links('features.cta.createTeam').length).toBe(0)
  })

  it('opens the generator of a member with a generator team on a single-team site', () => {
    auth.isAuthenticated = true
    singleTeam = true
    generator.team = { slug: 'x' }
    renderPage()
    expect(screen.getByRole('link', { name: /features\.cta\.generate/ })).toHaveAttribute(
      'href',
      paths.routeGenerate('x')
    )
    expect(links('features.cta.browseTeams').length).toBe(0)
  })

  it('falls back to browsing teams for a member with no generator team', () => {
    auth.isAuthenticated = true
    renderPage()
    expect(links('features.cta.generate').length).toBe(0)
    expect(links('features.cta.browseTeams').length).toBe(2)
    expect(links('features.cta.backToFeed').length).toBe(1)
  })

  it('shows nothing extra to such a member on a single-team site', () => {
    auth.isAuthenticated = true
    singleTeam = true
    renderPage()
    expect(links('features.cta.generate').length).toBe(0)
    expect(links('features.cta.browseTeams').length).toBe(0)
    expect(links('features.cta.backToFeed').length).toBe(1)
  })

  it('holds the hero buttons back while the team listing loads', () => {
    auth.isAuthenticated = true
    generator.isPending = true
    renderPage()
    const hero = within(document.querySelector<HTMLElement>('.features-hero')!)
    expect(hero.queryByRole('link', { name: /features\.cta\.generate/ })).toBeNull()
    expect(hero.queryByRole('link', { name: /features\.cta\.browseTeams/ })).toBeNull()
  })

  it('draws the GPS and privacy pastilles with readable variants', () => {
    renderPage()
    const gps = document.getElementById('devices')!.querySelector('.mantine-ThemeIcon-root')!
    expect(gps).toHaveAttribute('data-variant', 'light')
    expect(gps.getAttribute('style') ?? '').not.toContain('gray')
    const icons = document.getElementById('more')!.querySelectorAll('.mantine-ThemeIcon-root')
    expect(icons[3]).toHaveAttribute('data-variant', 'default')
  })

  it('draws the trip on « Tous »: the bar of its stages, then one card each', () => {
    renderPage()
    const trips = within(document.getElementById('trips')!)
    expect(trips.getByText('rides.group.all')).toBeInTheDocument()
    expect(trips.getAllByText(/^features\.demo\.trip\.stage\dTitle$/)).toHaveLength(4)
  })

  it('renders its illustrations inert: hidden from assistive tech, nothing focusable', () => {
    const { container } = renderPage()
    const frames = container.querySelectorAll('[aria-hidden="true"]')
    expect(frames.length).toBeGreaterThanOrEqual(6)
    const groupText = within(document.getElementById('rides')!).getByText(
      'rides.group.participantsTitle'
    )
    expect(groupText.closest('[aria-hidden="true"]')).not.toBeNull()
    for (const frame of frames) {
      expect(frame.querySelector('a, button, input, [tabindex]')).toBeNull()
    }
  })
})
