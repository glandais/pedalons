import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RouteRetouchOfferDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
const offerState = vi.hoisted(() => ({
  current: { data: undefined, isLoading: false } as {
    data?: RouteRetouchOfferDto
    isLoading: boolean
  },
}))
vi.mock('../routeRetouch/useRouteRetouchOffer', () => ({
  useRouteRetouchOffer: () => offerState.current,
}))

import { RealignEndButton } from './RealignEndButton'

const MOVE: RouteRetouchOfferDto = { available: true, operations: ['RESIZE', 'MOVE_END'] }

function renderButton(state: { data?: RouteRetouchOfferDto; isLoading?: boolean }) {
  offerState.current = { isLoading: false, ...state }
  const onRealign = vi.fn()
  render(
    <MantineProvider>
      <RealignEndButton teamSlug="club" routeSlug="r" onRealign={onRealign} testId="realign" />
    </MantineProvider>
  )
  return onRealign
}

const button = () => screen.getByTestId('realign') as HTMLButtonElement
const reason = () => screen.queryByTestId('realign-reason')?.textContent

afterEach(cleanup)

describe('RealignEndButton (WEB-242)', () => {
  it('opens the retouch with the offer when the finish can move', () => {
    const onRealign = renderButton({ data: MOVE })
    expect(button().disabled).toBe(false)
    expect(reason()).toBeUndefined()
    fireEvent.click(button())
    expect(onRealign).toHaveBeenCalledWith(MOVE)
  })

  it.each([
    [{ available: false, operations: [], unavailableReason: 'NOT_READY' }, "en cours d'analyse"],
    [{ available: false, operations: [], unavailableReason: 'NOT_ALLOWED' }, 'tracer des parcours'],
    [
      { available: false, operations: [], unavailableReason: 'ENGINE_UNAVAILABLE' },
      'moteur de retouche est indisponible',
    ],
    [
      { available: false, operations: [], unavailableReason: 'UNSUPPORTED' },
      'ne peut pas être retouché',
    ],
    [{ available: true, operations: ['RESIZE'] }, "déplacer l'arrivée"],
  ] as [RouteRetouchOfferDto, string][])('greys it with the reason: %o', (offer, why) => {
    const onRealign = renderButton({ data: offer })
    expect(button().disabled).toBe(true)
    expect(reason()).toContain(why)
    fireEvent.click(button())
    expect(onRealign).not.toHaveBeenCalled()
  })

  it('says the offer could not be read', () => {
    renderButton({ data: undefined })
    expect(button().disabled).toBe(true)
    expect(reason()).toContain("n'a pas pu être vérifiée")
  })

  it('waits while the offer loads, with no reason yet', () => {
    renderButton({ isLoading: true })
    expect(button().hasAttribute('data-loading')).toBe(true)
    expect(reason()).toBeUndefined()
  })
})
