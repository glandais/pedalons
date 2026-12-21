import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideTemplateDto, TeamDetailDto } from '@/api/dto'
import { getGetTeamQueryKey } from '../../api/endpoints/teams/teams'
import {
  getGetTemplateQueryKey,
  getListTemplatesQueryKey,
} from '../../api/endpoints/ride-templates/ride-templates'
import { getListPlacesQueryKey } from '../../api/endpoints/places/places'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const place = {
  id: 'p1',
  name: 'Gare',
  startPlace: true,
  endPlace: true,
  notes: 'Code 1234\nSonner deux fois',
}

vi.mock('../../api/endpoints/places/places', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/endpoints/places/places')>()),
  useListPlaces: () => ({ data: { places: [place], total: 1 }, isLoading: false }),
  useDeletePlace: () => ({
    mutate: (_vars: unknown, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.(),
    isPending: false,
  }),
}))

import { PlaceList } from './PlaceList'

afterEach(cleanup)

describe('PlaceList', () => {
  it('forgets what may name a deleted place: the team, whose default it was, and its ride templates', async () => {
    const queryClient = new QueryClient()
    const teamKey = getGetTeamQueryKey('velo-club')
    const placesKey = getListPlacesQueryKey('velo-club')
    queryClient.setQueryData(teamKey, {
      slug: 'velo-club',
      defaultStartPlace: place,
    } as unknown as TeamDetailDto)
    queryClient.setQueryData(placesKey, { places: [place], total: 1, page: 0, size: 20 })
    const templates = [
      getListTemplatesQueryKey('velo-club', { page: 0 }),
      getGetTemplateQueryKey('velo-club', 'dimanche'),
    ]
    const otherTeam = getGetTemplateQueryKey('velo-club-2', 'dimanche')
    for (const key of [...templates, otherTeam])
      queryClient.setQueryData(key, { startPlace: place } as unknown as RideTemplateDto)
    render(
      <MantineProvider>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <PlaceList teamSlug="velo-club" canManage />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le lieu' }))
    expect(queryClient.getQueryState(teamKey)?.isInvalidated).toBe(false)
    fireEvent.click(await screen.findByRole('button', { name: 'Supprimer', hidden: true }))

    await waitFor(() => expect(queryClient.getQueryState(teamKey)?.isInvalidated).toBe(true))
    expect(queryClient.getQueryState(placesKey)?.isInvalidated).toBe(true)
    for (const key of templates) expect(queryClient.getQueryData(key)).toBeUndefined()
    expect(queryClient.getQueryData(otherTeam)).toBeDefined()
  })

  it('shows the internal notes of a place, line breaks kept', () => {
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <PlaceList teamSlug="velo-club" canManage />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
    const notes = screen.getByText(/Code 1234/)
    expect(notes.textContent).toBe('Code 1234\nSonner deux fois')
    expect(notes).toHaveStyle({ whiteSpace: 'pre-line' })
  })
})
