import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TeamDetailDto, UserDto } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
const upload = vi.hoisted(() => ({ open: vi.fn() }))
vi.mock('@/components/route/useGpxUpload', () => ({
  useGpxUpload: () => ({ open: upload.open, progress: null }),
}))

import { useTeamCreateActions } from './useTeamCreateActions'

const team = (over: Record<string, unknown> = {}) =>
  ({
    slug: 'club',
    name: 'Les Vélos',
    role: 'ORGANIZER',
    enableRides: true,
    enableTrips: true,
    enableRoutes: true,
    enablePosts: true,
    ...over,
  }) as unknown as TeamDetailDto

function actionsOf(t: TeamDetailDto) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
  const { result } = renderHook(() => useTeamCreateActions(t), { wrapper })
  return Object.fromEntries(result.current.map((a) => [a.key, a]))
}

const SPENT = { limit: 20, used: 20, resetsOn: '2026-12-01' }

/** A spent monthly planner quota closes drawing and generating, not the import (docs/LEDGER_*.md BILL-10, WEB-227, WEB-228). */
describe('useTeamCreateActions at a full planner quota', () => {
  afterEach(() => {
    cleanup()
    useAuthStore.setState({ user: null })
  })

  it('leaves every action open while quota remains', () => {
    const actions = actionsOf(team({ plannerQuota: { ...SPENT, used: 19 } }))
    expect(actions.route.disabledReason).toBeUndefined()
    expect(actions['route-generate'].disabledReason).toBeUndefined()
  })

  it('closes drawing and generating with the reason, names the team and the month', () => {
    const actions = actionsOf(team({ plannerQuota: SPENT }))
    for (const key of ['route', 'route-generate']) {
      const reason = actions[key].disabledReason
      expect(reason).toBeTruthy()
      expect(reason).toContain('Les Vélos')
      expect(reason).toContain('décembre')
    }
  })

  it('keeps the GPX import and the rides, trips and posts open', () => {
    const actions = actionsOf(team({ plannerQuota: SPENT }))
    expect(actions['route-import'].disabledReason).toBeUndefined()
    expect(actions['route-import'].onClick).toBe(upload.open)
    for (const key of ['ride', 'trip', 'post']) expect(actions[key].disabledReason).toBeUndefined()
  })

  it('never closes anything on an unlimited quota', () => {
    const actions = actionsOf(team({ plannerQuota: { limit: null, used: 500, resetsOn: null } }))
    expect(actions.route.disabledReason).toBeUndefined()
    expect(actions['route-generate'].disabledReason).toBeUndefined()
  })

  it('exempts a platform admin', () => {
    useAuthStore.setState({
      user: { id: 'a', platformRole: 'PLATFORM_ADMIN' } as unknown as UserDto,
    })
    const actions = actionsOf(team({ plannerQuota: SPENT }))
    expect(actions.route.disabledReason).toBeUndefined()
    expect(actions['route-generate'].disabledReason).toBeUndefined()
  })
})
