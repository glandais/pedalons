import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routeWeather } from '@/test/weatherFixtures'
import { TrackSurface, TrackSurfaceState, type GpxPreviewDto, type TrackDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({ isAuthenticated: false }))
const weatherState = vi.hoisted(() => ({ data: undefined as unknown }))
const copyState = vi.hoisted(() => ({ mutate: vi.fn() }))
const navState = vi.hoisted(() => ({ navigate: vi.fn() }))
const teamsState = vi.hoisted(() => ({
  teams: [] as { slug: string; name: string; enableRoutes: boolean; role?: string }[],
}))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: state.isAuthenticated }),
}))
vi.mock('@/hooks/useGpsConnections', () => ({
  useGpsConnections: () => ({
    connectedServices: [],
    uploadPreview: () => {},
    isUploadingPreview: false,
  }),
}))
vi.mock('@/api/endpoints/teams/teams', () => ({
  useListTeams: () => ({ data: { teams: teamsState.teams } }),
  getGetTeamQueryKey: (slug: string) => [`/api/teams/${slug}`],
}))
vi.mock('@/api/endpoints/gpx-previews/gpx-previews', () => ({
  createRouteFromPreview: vi.fn(),
  getListMyPreviewsQueryKey: () => ['/api/gpx-previews'],
  useCopyGpxPreview: () => ({ mutate: copyState.mutate, isPending: false }),
  useDeletePreview: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGetPreviewWeather: () => ({
    data: weatherState.data,
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
}))
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navState.navigate,
}))
vi.mock('@/components/route/RouteMapView', () => ({
  RouteMapView: () => <div data-testid="route-map" />,
}))

import { paths } from '@/config/paths'
import { GpxPreviewView } from './GpxPreviewView'
import { createRouteFromPreview } from '@/api/endpoints/gpx-previews/gpx-previews'
import { ApiClientError } from '@/lib/apiError'

const preview: GpxPreviewDto = {
  id: '0abcdefghijkl',
  name: 'Boucle des étangs',
  distance: 42_000,
  elevationGain: 350,
  elevationLoss: 350,
  hilliness: 8,
  elevationState: 'HD',
  owned: false,
  drawn: false,
  createdAt: '2026-10-15T08:00:00Z',
  gpxUrl: '/api/gpx-previews/0abcdefghijkl/gpx',
  fitUrl: '/api/gpx-previews/0abcdefghijkl/fit',
  tracks: [],
  waypoints: [],
}

function renderView(shown: GpxPreviewDto = preview, client: QueryClient = new QueryClient()) {
  render(
    <QueryClientProvider client={client}>
      <MantineProvider>
        <MemoryRouter>
          <GpxPreviewView preview={shown} />
        </MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}

describe('GpxPreviewView', () => {
  beforeEach(() => {
    state.isAuthenticated = false
    teamsState.teams = []
    weatherState.data = undefined
  })
  afterEach(cleanup)

  describe('Dupliquer (WEB-180)', () => {
    it('is absent for an anonymous visitor', () => {
      renderView()
      expect(screen.queryByRole('button', { name: 'Dupliquer' })).toBeNull()
    })

    it('is a button for a signed-in non-owner, a menu item for the owner', async () => {
      state.isAuthenticated = true
      renderView()
      expect(screen.getByRole('button', { name: 'Dupliquer' })).toBeTruthy()
      cleanup()
      renderView({ ...preview, owned: true })
      expect(screen.queryByRole('button', { name: 'Dupliquer' })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Options de gestion' }))
      expect(await screen.findByRole('menuitem', { name: 'Dupliquer', hidden: true })).toBeTruthy()
      expect(await screen.findByRole('menuitem', { name: 'Supprimer', hidden: true })).toBeTruthy()
    })

    it('asks for the name, sends it, then opens the copy', async () => {
      state.isAuthenticated = true
      copyState.mutate.mockImplementation((_vars, options) =>
        options.onSuccess({ ...preview, id: '0copycopycopy' })
      )
      const client = new QueryClient()
      const invalidate = vi.spyOn(client, 'invalidateQueries')
      renderView(preview, client)
      fireEvent.click(screen.getByRole('button', { name: 'Dupliquer' }))
      const field = (await screen.findByRole('textbox', {
        name: /Nom du parcours/,
      })) as HTMLInputElement
      expect(field.value).toBe('Copie de Boucle des étangs')
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Dupliquer' }))
      await waitFor(() =>
        expect(copyState.mutate).toHaveBeenCalledWith(
          { previewId: preview.id, data: { name: 'Copie de Boucle des étangs' } },
          expect.anything()
        )
      )
      expect(navState.navigate).toHaveBeenCalledWith(paths.gpxToolsView('0copycopycopy'))
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['/api/gpx-previews'] })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    })
  })

  it('says the precise elevation is still being computed, only while the preview is PENDING', () => {
    renderView({ ...preview, elevationState: 'PENDING' })
    expect(screen.getByText(/Profil d'altitude provisoire/)).toBeTruthy()
    cleanup()
    renderView()
    expect(screen.queryByText(/Profil d'altitude provisoire/)).toBeNull()
    cleanup()
    renderView({ ...preview, elevationState: 'FAST' })
    expect(screen.queryByText(/Profil d'altitude provisoire/)).toBeNull()
  })

  it('shows the surface breakdown once the preview has it, and says when it is coming', () => {
    const withSurface = (extra: Partial<TrackDto>): GpxPreviewDto => ({
      ...preview,
      tracks: [{ line: { type: 'LineString', coordinates: [] }, climbs: [], ...extra }],
    })
    renderView(
      withSurface({
        surfaceState: TrackSurfaceState.READY,
        surfaces: [
          { from: 0, to: 3000, surface: TrackSurface.PAVED },
          { from: 3000, to: 4000, surface: TrackSurface.DIRT },
        ],
      })
    )
    expect(screen.getByTestId('route-surface-legend').textContent).toContain('Asphalte 75 %')
    expect(screen.getByTestId('route-surface-attribution')).toBeTruthy()
    cleanup()
    renderView(withSurface({ surfaceState: TrackSurfaceState.PENDING }))
    expect(screen.getByText('Revêtement en cours de calcul')).toBeTruthy()
    expect(screen.queryByTestId('route-surface-bar')).toBeNull()
    cleanup()
    renderView()
    expect(screen.queryByTestId('route-surface-summary')).toBeNull()
    expect(screen.queryByTestId('route-surface-pending')).toBeNull()
  })

  it('offers to share the preview to an anonymous visitor holding the link', () => {
    renderView()
    expect(screen.getByRole('heading', { name: 'Boucle des étangs' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Partager' })).toBeTruthy()
    // The account-only actions stay hidden.
    expect(screen.queryByText('Enregistrer comme parcours')).toBeNull()
  })

  it("puts the owner's actions in the header: « Modifier » link, « Enregistrer comme parcours »", () => {
    state.isAuthenticated = true
    renderView({ ...preview, owned: true })
    expect(screen.getByRole('link', { name: 'Modifier' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Enregistrer comme parcours' })).toBeTruthy()
  })

  it('gives an anonymous visitor only GPS and Partager', () => {
    renderView()
    expect(screen.getByText('GPS')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Partager' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Modifier' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Options de gestion' })).toBeNull()
  })

  it('keeps the share button for a signed-in member', () => {
    state.isAuthenticated = true
    renderView()
    expect(screen.getByRole('button', { name: 'Partager' })).toBeTruthy()
  })

  it('explains a promotion refused at the team quota in the dialog, not in a toast', async () => {
    // jsdom has no scrollIntoView, which the combobox calls on the picked option
    Element.prototype.scrollIntoView = vi.fn()
    state.isAuthenticated = true
    teamsState.teams = [{ slug: 'open', name: 'Les Copains', enableRoutes: true }]
    vi.mocked(createRouteFromPreview).mockRejectedValue(
      new ApiClientError(403, {
        code: 'PLANNER_QUOTA_REACHED',
        errorDetails: {
          type: 'PLANNER_QUOTA_REACHED',
          scope: 'TEAM',
          limit: 20,
          current: 20,
          resetsOn: '2026-12-01',
          teamName: 'Les Copains',
        },
      })
    )
    renderView({ ...preview, drawn: true, owned: true })
    fireEvent.click(screen.getByText('Enregistrer comme parcours'))
    fireEvent.click(await screen.findByRole('combobox'))
    // Mantine 9.9.1 hides an unpositioned dropdown (visibility: hidden) and jsdom never lays it
    // out, so the option has no accessible name: pick it by its text inside the listbox
    const listbox = screen.getByRole('listbox', { hidden: true })
    fireEvent.click(within(listbox).getByText('Les Copains'))
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByTestId('planner-quota-modal')).toBeTruthy()
    expect(screen.getByText(/Les Copains est en offre Essentielle/)).toBeTruthy()
    expect(screen.getByText(/repart le 1er décembre/)).toBeTruthy()
  })

  describe.each([
    ['ADMIN', true],
    ['ORGANIZER', false],
  ])('a team quota refusal for a team where the reader is %s (WEB-374)', (role, offered) => {
    it(offered ? 'links to the support page' : 'does not link to the support page', async () => {
      Element.prototype.scrollIntoView = vi.fn()
      state.isAuthenticated = true
      teamsState.teams = [{ slug: 'open', name: 'Les Copains', enableRoutes: true, role }]
      vi.mocked(createRouteFromPreview).mockRejectedValue(
        new ApiClientError(403, {
          code: 'PLANNER_QUOTA_REACHED',
          errorDetails: {
            type: 'PLANNER_QUOTA_REACHED',
            scope: 'TEAM',
            limit: 20,
            current: 20,
            resetsOn: '2026-12-01',
            teamName: 'Les Copains',
          },
        })
      )
      renderView({ ...preview, drawn: true, owned: true })
      fireEvent.click(screen.getByText('Enregistrer comme parcours'))
      fireEvent.click(await screen.findByRole('combobox'))
      const listbox = screen.getByRole('listbox', { hidden: true })
      fireEvent.click(within(listbox).getByText('Les Copains'))
      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
      const modal = await screen.findByTestId('planner-quota-modal')
      expect(within(modal).queryByText('Nous contacter') !== null).toBe(offered)
    })
  })

  describe('departure', () => {
    // The year shows only outside the current one: the clock is held in 2026.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-09-01T10:00:00Z'))
    })
    afterEach(() => vi.useRealTimers())

    const dated: GpxPreviewDto = {
      ...preview,
      departureTime: '2026-10-18T06:30:00Z',
      departureTimezone: 'Europe/Paris',
    }

    it('says when the track leaves, in the zone of its start, with the speed if there is one', () => {
      renderView({ ...dated, averageSpeed: 27 })
      // The one format, in 700 on its departure line (ledger BRAND-8)
      const line = screen.getByTestId('departure-line')
      expect(line.textContent).toMatch(/^dim\. 18 oct\. · 08:30/)
      expect(screen.getByText(/^dim\. 18 oct\. · 08:30$/).getAttribute('style') ?? '').toContain(
        'font-weight: 700'
      )
      expect(screen.getByText(/Vitesse moyenne : 27/)).toBeTruthy()
    })

    it('shows no speed that was not given', () => {
      renderView(dated)
      expect(screen.getByTestId('departure-line')).toBeTruthy()
      expect(screen.queryByText(/Vitesse moyenne/)).toBeNull()
    })

    it('offers the owner, and only them, to add a date', () => {
      renderView({ ...preview, owned: true })
      expect(screen.getByText('Ajouter une date de départ pour voir la météo')).toBeTruthy()
      cleanup()
      renderView()
      expect(screen.queryByText('Ajouter une date de départ pour voir la météo')).toBeNull()
      expect(screen.queryByTestId('departure-line')).toBeNull()
    })

    it('shows the weather of the track, and offers the wind colouring with a forecast', () => {
      weatherState.data = { ...routeWeather, legs: routeWeather.legs.slice(0, 1) }
      renderView(dated)
      expect(screen.getByRole('heading', { name: 'Météo du parcours' })).toBeTruthy()
      expect(screen.getByRole('radio', { name: /Météo/ })).toBeTruthy()
    })

    it('has no weather block and no wind mode without a date', () => {
      renderView()
      expect(screen.queryByRole('heading', { name: 'Météo du parcours' })).toBeNull()
      expect(screen.queryByRole('radio', { name: /Météo/ })).toBeNull()
    })
  })
})
