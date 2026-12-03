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

function renderModal(
  opened = true,
  onOpen = vi.fn(),
  extra: Partial<React.ComponentProps<typeof RouteDeriveModal>> = {}
) {
  render(
    <MantineProvider>
      <RouteDeriveModal
        opened={opened}
        onClose={vi.fn()}
        team={team}
        routeSlug="r1"
        offer={offer}
        onOpen={onOpen}
        {...extra}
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
    // The distance on the app's slider, no finish to move (WEB-242)
    expect(p.modes).toEqual(['resize'])
    expect(p.distanceInput).toBe('slider')
    expect(p.onEdit).toBeUndefined()
    expect(p.plannerQuota).toBe(quota)
    expect(p.offer).toBe(offer)
    const handoff = { polyline: 'x', type: 'ROAD', distanceM: 1 }
    ;(p.onOpen as (h: unknown) => void)(handoff)
    expect(onOpen).toHaveBeenCalledWith(handoff)
  })
})

describe('RouteDeriveModal, « Recaler l’arrivée » (WEB-242)', () => {
  it('opens the finish tab alone on the ride’s place, and passes « Remplacer le tracé »', () => {
    getRoute.mockReturnValue({ data: { slug: 'r1' }, isError: false })
    const onEdit = vi.fn()
    renderModal(true, vi.fn(), { variant: 'realign', endPlaceId: 'finish', onEdit })
    const p = retouchProps.current!
    expect(p.initialMode).toBe('moveEnd')
    expect(p.modes).toEqual(['moveEnd'])
    expect(p.initialEndPlaceId).toBe('finish')
    expect(p.onEdit).toBe(onEdit)
  })

  it('passes the distance already chosen and the labels on, for « Dérivé de » only (WEB-250)', () => {
    getRoute.mockReturnValue({ data: { slug: 'r1' }, isError: false })
    renderModal(true, vi.fn(), {
      initialTargetKm: 60,
      initialSeed: 1,
      openLabel: 'Utiliser',
      openHelp: 'Aide',
    })
    const p = retouchProps.current!
    expect(p.initialTargetKm).toBe(60)
    expect(p.initialSeed).toBe(1)
    expect(p.openLabel).toBe('Utiliser')
    expect(p.openHelp).toBe('Aide')
  })
})
