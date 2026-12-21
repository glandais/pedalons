import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { ReactNode } from 'react'
import type { WeatherLegDto, WeatherRainAlertDto } from '@/api/dto'
import { plain, routeLeg, routeWeather } from '@/test/weatherFixtures'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { useRouteVerdictTiles } from './useRouteVerdictTiles'

const wrapper = ({ children }: { children: ReactNode }) => (
  <MantineProvider>{children}</MantineProvider>
)

const rainSentence = (distance: number | undefined) => {
  const rainAlert = {
    probability: 60,
    time: '2026-06-01T06:00:00Z',
    distance,
    condition: 'RAIN',
  } as WeatherRainAlertDto
  const leg: WeatherLegDto = routeLeg({ rainAlert })
  const { result } = renderHook(
    () =>
      useRouteVerdictTiles({
        leg,
        departure: routeWeather.departure!,
        phases: [],
        timezone: 'Europe/Paris',
      }),
    { wrapper }
  )
  const tile = result.current.find((t) => t.key === 'rain')
  return plain(tile?.sentence.join(' '))
}

describe('the rain verdict of a route (WEB-374)', () => {
  afterEach(cleanup)

  it('says « dès le départ » for rain at the start, never « km 0 »', () => {
    const sentence = rainSentence(0)
    expect(sentence).toContain('Dès le départ')
    expect(sentence).not.toContain('km 0')
  })

  it('keeps the marker once it is past the first kilometre', () => {
    const sentence = rainSentence(15_000)
    expect(sentence).toContain('km 15')
    expect(sentence).not.toContain('Dès le départ')
  })
})
