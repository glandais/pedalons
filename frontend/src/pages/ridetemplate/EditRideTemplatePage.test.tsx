import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideTemplateRequest } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr' } }),
}))

const state = vi.hoisted(() => ({
  mutate: vi.fn(),
  groups: [{ id: 'g1', name: 'A', routeUnavailable: true, leaderUnavailable: false }] as object[],
}))
vi.mock('@/hooks/useCanonicalPath', () => ({ useCanonicalPath: () => {} }))
vi.mock('./rideTemplateFormData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./rideTemplateFormData')>()),
  useEditRideTemplateFormData: () => ({
    team: { data: { slug: 'velo', role: 'ORGANIZER', enableGroupLeader: true } },
    template: {
      data: {
        id: 't1',
        slug: 'social',
        name: 'Social',
        markdown: '',
        visibility: 'PUBLIC',
        status: 'PUBLISHED',
        tags: [],
        groups: state.groups,
      },
    },
  }),
}))
vi.mock('@/api/endpoints/ride-templates/ride-templates', () => ({
  useUpdateTemplate: () => ({ mutate: state.mutate, isPending: false }),
  getGetTemplateQueryKey: () => ['template'],
  getListTemplatesQueryKey: () => ['templates'],
}))
vi.mock('../../components/ridetemplate/RideTemplateEditor', () => ({
  RideTemplateEditor: ({
    initialValues,
    onSubmit,
  }: {
    initialValues: RideTemplateRequest
    onSubmit: (data: RideTemplateRequest) => void
  }) => <button onClick={() => onSubmit(initialValues)}>save</button>,
}))

import { EditRideTemplatePage } from './EditRideTemplatePage'

const client = new QueryClient()
const page = () => (
  <MantineProvider>
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/teams/velo/templates/social']}>
        <Routes>
          <Route
            path="/teams/:teamSlug/templates/:templateSlug"
            element={<EditRideTemplatePage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  </MantineProvider>
)

describe('EditRideTemplatePage (API-339)', () => {
  afterEach(() => {
    cleanup()
    state.mutate.mockReset()
  })

  it('never clears a route read after the form opened, which it never showed', () => {
    const unavailable = state.groups
    state.groups = [{ id: 'g1', name: 'A', routeUnavailable: false, leaderUnavailable: false }]
    const { rerender } = render(page())
    state.groups = [{ ...state.groups[0], routeSlug: 'monts' }]
    rerender(page())
    // The mocked editor sends what it is given: here, what the form opened on
    fireEvent.click(screen.getByText('save'))
    const [group] = state.mutate.mock.calls[0][0].data.groups
    expect(group.routeSlug).toBeUndefined()
    expect(group.clearRoute).toBeUndefined()
    state.groups = unavailable
  })

  it('asks about « Équipe » routes, then replays raising them', async () => {
    render(page())
    fireEvent.click(screen.getByText('save'))
    const [first, options] = state.mutate.mock.calls[0]
    expect(first.data.alignVisibility).toBeUndefined()
    expect(first.data.groups[0].clearRoute).toBe(true)

    act(() =>
      options.onError(
        new ApiClientError(400, {
          code: 'INCOMPATIBLE_VISIBILITY',
          errorDetails: {
            type: 'INCOMPATIBLE_VISIBILITY',
            routes: [
              { slug: 'monts', name: 'Monts', visibility: 'TEAM', proposedVisibility: 'PUBLIC' },
            ],
            usages: [],
          },
        })
      )
    )
    fireEvent.click(await screen.findByText('visibility.align.confirm'))
    expect(state.mutate.mock.calls[1][0].data.alignVisibility).toBe(true)
  })
})
