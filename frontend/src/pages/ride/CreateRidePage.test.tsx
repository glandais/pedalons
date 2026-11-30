import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideTemplateDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))

const state = vi.hoisted(() => ({
  template: undefined as RideTemplateDto | undefined,
  templateLoading: false,
  templateSlugs: [] as Array<{ slug: string; enabled: boolean }>,
  mutate: vi.fn(),
  defaults: {} as { defaultStartPlace?: { id: string }; defaultEndPlace?: { id: string } },
}))

vi.mock('@/pages/ride/rideFormData', () => ({
  useCreateRideFormData: () => ({
    team: {
      data: {
        slug: 'velo-club',
        name: 'Vélo Club',
        role: 'ORGANIZER',
        enableRides: true,
        enableRoutes: true,
        visibility: 'PUBLIC',
        timezone: 'Europe/Paris',
        ...state.defaults,
      },
      isLoading: false,
    },
  }),
}))
vi.mock('../../api/endpoints/rides/rides', () => ({
  useCreateRide: () => ({ mutate: state.mutate, isPending: false }),
}))
vi.mock('../../api/endpoints/ride-templates/ride-templates', () => ({
  useGetTemplate: (_team: string, slug: string, options: { query: { enabled: boolean } }) => {
    state.templateSlugs.push({ slug, enabled: options.query.enabled })
    return options.query.enabled
      ? {
          data: state.templateLoading ? undefined : state.template,
          isLoading: state.templateLoading,
        }
      : { data: undefined, isLoading: false }
  },
}))
vi.mock('../../components/ride/RideEditor', () => ({
  RideEditor: ({
    initialValues,
    onSubmit,
  }: {
    initialValues: { name: string; startPlaceId?: string; endPlaceId?: string }
    onSubmit: (data: unknown) => void
  }) => (
    <div>
      <div data-testid="editor">{initialValues.name || '(vide)'}</div>
      <div data-testid="places">
        {initialValues.startPlaceId ?? '-'}|{initialValues.endPlaceId ?? '-'}
      </div>
      <button onClick={() => onSubmit(initialValues)}>submit</button>
    </div>
  ),
}))
vi.mock('../../components/ridetemplate/RideTemplatePickerModal', () => ({
  RideTemplatePickerModal: () => null,
}))

import { CreateRidePage } from './CreateRidePage'

const TEMPLATE = {
  id: 't1',
  slug: 'sortie-du-dimanche',
  name: 'Sortie du dimanche',
  markdown: '',
  visibility: 'PUBLIC',
  status: 'DRAFT',
  tags: [],
  groups: [{ name: 'Groupe A', routeSlug: 'monts-d-or' }],
} as unknown as RideTemplateDto

function renderAt(url: string, routerState?: unknown) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter
          initialEntries={[
            {
              pathname: url.split('?')[0],
              search: url.includes('?') ? `?${url.split('?')[1]}` : '',
              state: routerState,
            },
          ]}
        >
          <Routes>
            <Route path="/teams/:teamSlug/rides/new" element={<CreateRidePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('CreateRidePage — « Créer depuis un modèle »', () => {
  beforeEach(() => {
    state.template = TEMPLATE
    state.templateLoading = false
    state.templateSlugs = []
    state.mutate = vi.fn()
  })
  afterEach(cleanup)

  it('fills the form from the template named in the URL (mobile dashboard)', () => {
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    expect(state.templateSlugs).toContainEqual({ slug: 'sortie-du-dimanche', enabled: true })
    expect(screen.getByTestId('editor').textContent).toBe('Sortie du dimanche')
  })

  it('waits for the template rather than showing an empty form', () => {
    state.templateLoading = true
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    expect(screen.queryByTestId('editor')).toBeNull()
  })

  it('falls back to the plain form when the template cannot be read', () => {
    state.template = undefined
    renderAt('/teams/velo-club/rides/new?template=disparu')

    expect(screen.getByTestId('editor').textContent).toBe('(vide)')
  })

  it('numbers the ride when the template counts its rides (API-108)', () => {
    state.template = { ...TEMPLATE, nextNumber: 42 }
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    expect(screen.getByTestId('editor').textContent).toBe('Sortie du dimanche #42')
  })

  it('prefers the router state, and then reads nothing', () => {
    renderAt('/teams/velo-club/rides/new', { template: { ...TEMPLATE, name: 'Depuis le web' } })

    expect(state.templateSlugs.every((c) => !c.enabled)).toBe(true)
    expect(screen.getByTestId('editor').textContent).toBe('Depuis le web')
  })

  it("carries a group's practice from the template into the creation request", () => {
    state.template = {
      ...TEMPLATE,
      groups: [{ name: 'Groupe A', practice: 'MTB' }],
    } as unknown as RideTemplateDto
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    fireEvent.click(screen.getByText('submit'))

    expect(state.mutate).toHaveBeenCalledTimes(1)
    expect(state.mutate.mock.calls[0][0].data.groups[0].practice).toBe('MTB')
  })

  it("prefills the ride's start and end places from the template", () => {
    state.template = {
      ...TEMPLATE,
      startPlace: { id: 'p1', name: 'Place' },
      endPlace: { id: 'p2', name: 'Parc' },
    } as unknown as RideTemplateDto
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')

    fireEvent.click(screen.getByText('submit'))

    const data = state.mutate.mock.calls[0][0].data
    expect(data.startPlaceId).toBe('p1')
    expect(data.endPlaceId).toBe('p2')
  })
})

describe('CreateRidePage — the team default places', () => {
  beforeEach(() => {
    state.template = TEMPLATE
    state.templateLoading = false
    state.templateSlugs = []
    state.defaults = { defaultStartPlace: { id: 'ts' }, defaultEndPlace: { id: 'te' } }
  })
  afterEach(() => {
    cleanup()
    state.defaults = {}
  })

  it('prefills a new ride with the default start and end', () => {
    renderAt('/teams/velo-club/rides/new')
    expect(screen.getByTestId('places').textContent).toBe('ts|te')
  })

  it('leaves them empty when the team has none', () => {
    state.defaults = {}
    renderAt('/teams/velo-club/rides/new')
    expect(screen.getByTestId('places').textContent).toBe('-|-')
  })

  it('a ride from a template without places gets none of the defaults', () => {
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')
    expect(screen.getByTestId('places').textContent).toBe('-|-')
  })

  it("a ride from a template takes only the template's places", () => {
    state.template = { ...TEMPLATE, startPlace: { id: 'tpl-s' } } as unknown as RideTemplateDto
    renderAt('/teams/velo-club/rides/new?template=sortie-du-dimanche')
    expect(screen.getByTestId('places').textContent).toBe('tpl-s|-')
  })
})
