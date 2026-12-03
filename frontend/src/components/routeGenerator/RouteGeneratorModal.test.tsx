import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { RouteGeneratorType } from '@/api/dto'
import type { TeamDetailDto } from '@/api/dto'
import { pointToParam } from '@/lib/routeGenerator'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const panelParams = vi.hoisted(() => ({
  current: undefined as Record<string, unknown> | undefined,
}))
vi.mock('./RouteGeneratorPanel', () => ({
  RouteGeneratorPanel: (props: { params: Record<string, unknown> }) => {
    panelParams.current = props.params
    return null
  },
}))
vi.mock('../map/MapFullscreenShell', () => ({
  MapFullscreenShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

import { RouteGeneratorModal, type RouteGeneratorInitialParams } from './RouteGeneratorModal'
import {
  GENERATOR_DEFAULT_DISCOVERY,
  GENERATOR_DEFAULT_KM,
  GENERATOR_MAX_KM,
  GENERATOR_MIN_KM,
} from '@/hooks/filters/routeGeneratorFilters'

const team = { slug: 'team' } as unknown as TeamDetailDto

function renderModal(initialParams?: RouteGeneratorInitialParams) {
  render(
    <MantineProvider>
      <RouteGeneratorModal
        opened
        onClose={vi.fn()}
        team={team}
        onUse={vi.fn()}
        initialParams={initialParams}
      />
    </MantineProvider>
  )
  return panelParams.current!
}

afterEach(() => {
  cleanup()
  panelParams.current = undefined
})

describe('RouteGeneratorModal initialParams', () => {
  it('presets start, end and type', () => {
    const start = { lat: 45.1, lng: 5.7 }
    const end = { lat: 45.2, lng: 5.8 }
    const params = renderModal({ start, end, type: RouteGeneratorType.GRAVEL })
    expect(params.start).toBe(pointToParam(start))
    expect(params.end).toBe(pointToParam(end))
    expect(params.type).toBe(RouteGeneratorType.GRAVEL)
    expect(params.distanceKm).toBe(GENERATOR_DEFAULT_KM)
    expect(params.discovery).toBe(GENERATOR_DEFAULT_DISCOVERY)
  })

  it('leaves everything absent without initialParams', () => {
    const params = renderModal()
    expect('start' in params).toBe(false)
    expect('end' in params).toBe(false)
    expect('type' in params).toBe(false)
    expect(params.distanceKm).toBe(GENERATOR_DEFAULT_KM)
  })

  it('a start alone is a loop', () => {
    const params = renderModal({ start: { lat: 1, lng: 2 } })
    expect(params.start).toBe(pointToParam({ lat: 1, lng: 2 }))
    expect('end' in params).toBe(false)
  })

  it("presets the distance, within the generator's bounds, and the wished direction (WEB-250)", () => {
    const params = renderModal({ distanceKm: 73.4, bearing: 'W' })
    expect(params.distanceKm).toBe(73)
    expect(params.bearing).toBe('W')
    expect(renderModal({ distanceKm: 100_000 }).distanceKm).toBe(GENERATOR_MAX_KM)
    expect(renderModal({ distanceKm: 1 }).distanceKm).toBe(GENERATOR_MIN_KM)
  })
})
