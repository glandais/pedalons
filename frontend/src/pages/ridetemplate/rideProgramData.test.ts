import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { PublicationListResponse, RideTemplateListResponse } from '@/api/dto'
import { getListPublicationsQueryKey } from '@/api/endpoints/publications/publications'
import { getListTemplatesQueryKey } from '@/api/endpoints/ride-templates/ride-templates'
import { templateLastRideParams } from '@/pages/ride/rideFormData'
import {
  PROGRAM_TEMPLATES_PARAMS,
  programmeRidesParams,
  useRideProgramData,
} from './rideProgramData'

// Every read stays pending: only what the cache was seeded with answers.
vi.mock('@/lib/axiosInstance', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  axiosMutator: () => new Promise(() => {}),
}))

const TEMPLATES = {
  templates: [
    { id: 'tA', slug: 'a', name: 'A', groups: [] },
    { id: 'tB', slug: 'b', name: 'B', groups: [] },
  ],
  total: 2,
} as unknown as RideTemplateListResponse
const list = (id: string) =>
  ({
    publications: [{ id, type: 'RIDE', groups: [], groupSummaries: [] }],
    total: 60,
  }) as unknown as PublicationListResponse

function setup(templates = TEMPLATES) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(getListTemplatesQueryKey('velo', PROGRAM_TEMPLATES_PARAMS), templates)
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      MemoryRouter,
      { initialEntries: ['/?template=a'] },
      createElement(QueryClientProvider, { client }, children)
    )
  const hook = () => renderHook(() => useRideProgramData('velo', true), { wrapper })
  return { client, hook }
}

describe('useRideProgramData (WEB-408)', () => {
  afterEach(cleanup)

  it('keeps the previous page of a template, never the rides of another one', async () => {
    const { client, hook } = setup()
    const { result } = hook()
    const { page, size } = result.current.filters
    act(() => {
      client.setQueryData(
        getListPublicationsQueryKey('velo', programmeRidesParams('tA', page, size)),
        list('rA')
      )
    })
    await waitFor(() => expect(result.current.rows.map((r) => r.id)).toEqual(['rA']))

    act(() => result.current.setFilters({ page: 1 }))
    await waitFor(() => expect(result.current.filters.page).toBe(1))
    expect(result.current.rows.map((r) => r.id)).toEqual(['rA'])

    // By way of the list of templates, as « Changer de modèle » does
    act(() => result.current.setFilters({ template: undefined, page: 0 }))
    await waitFor(() => expect(result.current.template).toBeUndefined())
    act(() => result.current.setFilters({ template: 'b', page: 0 }))
    await waitFor(() => expect(result.current.template?.id).toBe('tB'))
    expect(result.current.rows).toEqual([])
    expect(result.current.rides.isPending).toBe(true)
  })

  it('reads the last rides by the id, two templates of the same name apart (WEB-419)', async () => {
    const { client, hook } = setup({
      ...TEMPLATES,
      templates: TEMPLATES.templates.map((t) => ({ ...t, name: 'Sortie club' })),
    })
    for (const [id, ride] of [
      ['tA', 'rA'],
      ['tB', 'rB'],
    ]) {
      client.setQueryData(
        getListPublicationsQueryKey('velo', templateLastRideParams(id)),
        list(ride)
      )
    }
    const { result } = hook()
    expect(result.current.lastRides.data?.publications.map((p) => p.id)).toEqual(['rA'])
    act(() => result.current.setFilters({ template: 'b', page: 0 }))
    await waitFor(() => expect(result.current.template?.id).toBe('tB'))
    expect(result.current.lastRides.data?.publications.map((p) => p.id)).toEqual(['rB'])
  })
})
