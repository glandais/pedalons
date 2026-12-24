import { describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'

vi.mock('@/lib/axiosInstance', () => ({ axiosMutator: vi.fn(() => Promise.resolve({})) }))

import { prefetchTeamMembers } from './teamMembersData'

describe('prefetchTeamMembers', () => {
  it('never reads the invitation link: its token would be written into the server HTML (API-340)', async () => {
    const client = new QueryClient()
    await prefetchTeamMembers(client, 'club', new URL('https://example.org/x'))
    const keys = client
      .getQueryCache()
      .getAll()
      .map((query) => JSON.stringify(query.queryKey))
    expect(keys.length).toBeGreaterThan(0)
    expect(keys.join()).not.toContain('invite-link')
  })
})
