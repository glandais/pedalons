import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { ClimbRef } from '@/lib/climbSections'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { ClimbList } from './ClimbList'

afterEach(cleanup)

const climb = { startDistance: 2000, endDistance: 4000, elevationGain: 80, averageGradient: 4 }

describe('ClimbList', () => {
  it('counts the km from the start of the route, on a second track too (MOB-265)', () => {
    const refs = [
      { number: 1, trackIndex: 0, climb, offset: 0 },
      { number: 2, trackIndex: 1, climb, offset: 10_000 },
    ] as unknown as ClimbRef[]
    render(
      <MantineProvider>
        <ClimbList refs={refs} open={null} onOpen={() => {}} />
      </MantineProvider>
    )
    const rows = screen.getAllByTestId('route-climb-row').map((r) => r.textContent)
    expect(rows[0]).toMatch(/2,0\D+4,0/)
    expect(rows[1]).toMatch(/12,0\D+14,0/)
  })

  it('lists a climb without a category with no badge (API-338)', () => {
    const refs = [{ number: 1, trackIndex: 0, climb, offset: 0 }] as unknown as ClimbRef[]
    const { container } = render(
      <MantineProvider>
        <ClimbList refs={refs} open={null} onOpen={() => {}} />
      </MantineProvider>
    )
    expect(screen.getAllByTestId('route-climb-row')).toHaveLength(1)
    expect(container.querySelector('.mantine-Badge-root')).toBeNull()
  })
})
