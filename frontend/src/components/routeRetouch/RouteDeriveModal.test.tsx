import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RouteRetouchOfferDto, TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const getRoute = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/routes/routes', () => ({ useGetRoute: getRoute }))
const retouchProps = vi.hoisted(() => ({
  current: undefined as Record<string, unknown> | undefined,
}))
vi.mock('./RouteRetouchModal', () => ({
  RouteRetouchModal: (props: Record<string, unknown>) => {
    retouchProps.current = props
    return <div>retouch</div>
  },
}))

import { RouteDeriveModal } from './RouteDeriveModal'

const quota = { used: 1, limit: 20 }
const team = { slug: 'team', plannerQuota: quota } as unknown as TeamDetailDto
const offer = { available: true, operations: ['RESIZE'] } as RouteRetouchOfferDto

function renderModal(opened = true, onOpen = vi.fn()) {
  render(
    <MantineProvider>
      <RouteDeriveModal
        opened={opened}
        onClose={vi.fn()}
        team={team}
        routeSlug="r1"
        offer={offer}
        onOpen={onOpen}
      />
    </MantineProvider>
  )
  return onOpen
}

afterEach(() => {
  cleanup()
  getRoute.mockReset()
  retouchProps.current = undefined
})

describe('RouteDeriveModal', () => {
  it('renders nothing and does not enable the query when closed', () => {
    getRoute.mockReturnValue({ data: undefined, isError: false })
    renderModal(false)
    expect(getRoute).toHaveBeenCalledWith('team', 'r1', { query: { enabled: false } })
    expect(retouchProps.current).toBeUndefined()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows a loader while loading', () => {
    getRoute.mockReturnValue({ data: undefined, isError: false })
    renderModal()
    expect(getRoute).toHaveBeenCalledWith('team', 'r1', { query: { enabled: true } })
    expect(screen.getByText('Chargement...')).toBeTruthy()
    expect(retouchProps.current).toBeUndefined()
  })

  it('shows the error', () => {
    getRoute.mockReturnValue({ data: undefined, isError: true })
    renderModal()
    expect(screen.getByText('Erreur lors du chargement')).toBeTruthy()
  })

  it('hands the route to the retouch dialog in resize mode, without onEdit', () => {
    const route = { slug: 'r1' }
    getRoute.mockReturnValue({ data: route, isError: false })
    const onOpen = renderModal()
    const p = retouchProps.current!
    expect(p.route).toBe(route)
    expect(p.initialMode).toBe('resize')
    expect(p.onEdit).toBeUndefined()
    expect(p.plannerQuota).toBe(quota)
    expect(p.offer).toBe(offer)
    const handoff = { polyline: 'x', type: 'ROAD', distanceM: 1 }
    ;(p.onOpen as (h: unknown) => void)(handoff)
    expect(onOpen).toHaveBeenCalledWith(handoff)
  })
})
