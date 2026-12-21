import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const getRouteUsages = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/routes/routes', async () => {
  const { useQuery } = await import('@tanstack/react-query')
  return {
    useGetRouteUsages: (team: string, slug: string) =>
      useQuery({ queryKey: ['usages', team, slug], queryFn: () => getRouteUsages(team, slug) }),
  }
})

import { RouteDeleteMessage } from './RouteDeleteMessage'

function show() {
  const client = new QueryClient()
  render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <RouteDeleteMessage teamSlug="club" routeSlug="col" message="Supprimer ?" />
      </QueryClientProvider>
    </MantineProvider>
  )
  return client
}

afterEach(cleanup)

describe('RouteDeleteMessage (API-250)', () => {
  it('adds the count of rides or trips the reader cannot see', async () => {
    getRouteUsages.mockResolvedValue({ usages: [], hiddenCount: 1 })
    show()
    expect((await screen.findByTestId('route-hidden-usages')).textContent).toBe(
      'Une sortie ou un voyage que vous ne voyez pas utilise aussi ce parcours. Vous pouvez tout de même le supprimer.'
    )
    expect(screen.getByText(/Supprimer \?/)).toBeTruthy()
  })

  it('agrees in the plural', async () => {
    getRouteUsages.mockResolvedValue({ usages: [], hiddenCount: 3 })
    show()
    expect((await screen.findByTestId('route-hidden-usages')).textContent).toBe(
      '3 sorties ou voyages que vous ne voyez pas utilisent aussi ce parcours. Vous pouvez tout de même le supprimer.'
    )
  })

  it('stays silent when the count is absent', async () => {
    getRouteUsages.mockResolvedValue({ usages: [] })
    const client = show()
    await vi.waitFor(() =>
      expect(client.getQueryState(['usages', 'club', 'col'])?.status).toBe('success')
    )
    expect(screen.queryByTestId('route-hidden-usages')).toBeNull()
  })
})
