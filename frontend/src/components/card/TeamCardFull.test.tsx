import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { UserDto } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'

const join = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }))

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('@/config/appConfig', () => ({ isSingleTeam: () => false, getAppConfig: () => null }))
vi.mock('@/api/endpoints/team-members/team-members', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/endpoints/team-members/team-members')>()),
  useJoinTeam: () => join,
}))
vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { TeamCard } from './TeamCard'
import { GRAVEL_TEAM } from '@/dev/cardGallery/fixtures'

/**
 * A full Essentielle team takes no more members: its card offers « Équipe complète » instead of
 * « Rejoindre l'équipe », except to a platform admin (docs/LEDGER_*.md BILL-10, WEB-228).
 */
function renderCard(over: Record<string, unknown>) {
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TeamCard team={{ ...GRAVEL_TEAM, role: undefined, ...over }} showRole />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

function signIn(platformAdmin = false) {
  useAuthStore.setState({
    isAuthenticated: true,
    user: {
      id: 'u1',
      displayName: 'Camille',
      platformRole: platformAdmin ? 'PLATFORM_ADMIN' : 'USER',
    } as unknown as UserDto,
  })
}

describe('TeamCard of a full team', () => {
  beforeEach(() => {
    join.mutate.mockReset()
    join.isPending = false
    signIn()
  })
  afterEach(cleanup)

  it('offers a disabled « Équipe complète » at the cap, and no way to join', () => {
    renderCard({ memberCount: 25, memberLimit: 25 })
    const full = screen.getByRole('button', { name: 'Équipe complète' })
    expect((full as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByRole('button', { name: "Rejoindre l'équipe" })).toBeNull()
    fireEvent.click(full)
    expect(join.mutate).not.toHaveBeenCalled()
  })

  it('still lets one join a team with a place left', () => {
    renderCard({ memberCount: 24, memberLimit: 25 })
    expect(screen.queryByRole('button', { name: 'Équipe complète' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: "Rejoindre l'équipe" }))
    expect(join.mutate).toHaveBeenCalled()
  })

  it('has no cap on an unlocked team (no limit)', () => {
    renderCard({ memberCount: 400, memberLimit: undefined })
    expect(screen.queryByRole('button', { name: 'Équipe complète' })).toBeNull()
    expect(screen.getByRole('button', { name: "Rejoindre l'équipe" })).toBeTruthy()
  })

  it('exempts a platform admin from the cap', () => {
    signIn(true)
    renderCard({ memberCount: 25, memberLimit: 25 })
    expect(screen.queryByRole('button', { name: 'Équipe complète' })).toBeNull()
    expect(screen.getByRole('button', { name: "Rejoindre l'équipe" })).toBeTruthy()
  })
})
