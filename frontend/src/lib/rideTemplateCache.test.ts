import { describe, expect, it } from 'vitest'
import { QueryObserver } from '@tanstack/react-query'
import {
  getGetTemplateQueryKey,
  getListTemplatesQueryKey,
} from '@/api/endpoints/ride-templates/ride-templates'
import { makeQueryClient } from './queryClient'
import { refreshRideTemplates } from './rideTemplateCache'

describe('refreshRideTemplates (WEB-386)', () => {
  it('forgets the details and lists of the team that nothing shows', () => {
    const client = makeQueryClient()
    const detail = getGetTemplateQueryKey('velo', 'dimanche')
    const list = getListTemplatesQueryKey('velo', { page: 0, size: 50 })
    client.setQueryData(detail, { nextNumber: 12 } as never)
    client.setQueryData(list, { templates: [{ nextNumber: 12 }] } as never)

    refreshRideTemplates(client, 'velo')

    expect(client.getQueryState(detail)).toBeUndefined()
    expect(client.getQueryState(list)).toBeUndefined()
  })

  it('keeps what a screen shows, and reads it again', async () => {
    const client = makeQueryClient()
    const queryKey = getGetTemplateQueryKey('velo', 'dimanche')
    client.setQueryData(queryKey, { nextNumber: 12 } as never)
    const seen: unknown[] = []
    const observer = new QueryObserver(client, {
      queryKey: queryKey as readonly unknown[],
      queryFn: async () => ({ nextNumber: 20 }),
      staleTime: 60_000,
    })
    const stop = observer.subscribe(({ data }) => seen.push(data))

    refreshRideTemplates(client, 'velo')

    // Still there while it is read: the sheet being filled in must not be unmounted
    expect(client.getQueryData(queryKey)).toEqual({ nextNumber: 12 })
    await expect.poll(() => client.getQueryData(queryKey)).toEqual({ nextNumber: 20 })
    expect(seen).not.toContain(undefined)
    stop()
  })

  it('leaves another team and the rest of this one alone', () => {
    const client = makeQueryClient()
    const others = [
      getGetTemplateQueryKey('velo-club', 'dimanche'),
      getListTemplatesQueryKey('autre'),
      ['/api/teams/velo/publications'],
    ]
    for (const key of others) client.setQueryData(key, {} as never)

    refreshRideTemplates(client, 'velo')

    expect(others.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([
      false,
      false,
      false,
    ])
  })
})
