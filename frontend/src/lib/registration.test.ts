import { describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { getListAllPublicationsQueryKey } from '@/api/endpoints/publications/publications'
import { invalidateRegistration } from './registration'

describe('invalidateRegistration', () => {
  const queryKey = [...getListAllPublicationsQueryKey(), { participating: true }]

  it('drops the answer of a list asked before the change, for a screen not shown yet (WEB-338)', async () => {
    const queryClient = new QueryClient()
    let answer!: (rides: string[]) => void
    const prefetch = queryClient.prefetchQuery({
      queryKey,
      queryFn: () => new Promise<string[]>((resolve) => (answer = resolve)),
      staleTime: 60_000,
    })

    invalidateRegistration(queryClient, 'velo')
    answer(['the ride just left'])
    await prefetch

    // The screen that opens reads the list again instead of the stale answer
    const read = await queryClient.fetchQuery({
      queryKey,
      queryFn: async () => [] as string[],
      staleTime: 60_000,
    })
    expect(read).toEqual([])
  })

  it('marks a list already read as stale', async () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(queryKey, ['the ride just left'])
    invalidateRegistration(queryClient, 'velo')
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true)
  })
})
