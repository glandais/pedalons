import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { WeatherRainAlertDto } from '@/api/dto'
import { usePreferencesStore } from '@/store/preferencesStore'
import { WeatherRainBanner } from './WeatherRainBanner'

const alert = (distance: number | undefined): WeatherRainAlertDto => ({
  probability: 51,
  time: '2026-06-01T06:00:00Z',
  distance,
  condition: 'RAIN' as WeatherRainAlertDto['condition'],
})

const show = (distance: number | undefined) =>
  render(
    <MantineProvider>
      <WeatherRainBanner rainAlert={alert(distance)} timezone="Europe/Paris" />
    </MantineProvider>
  )

describe('WeatherRainBanner (WEB-322)', () => {
  afterEach(() => {
    cleanup()
    usePreferencesStore.setState({ unitSystem: 'METRIC' })
  })

  it('says « from the start » for rain at 0 m, never « à 0 km »', () => {
    show(0)
    expect(document.body.textContent).toContain('from the start')
    expect(document.body.textContent).not.toMatch(/0\.0/)
  })

  it('says « from the start » at 40 m, which rounds to 0,0 km', () => {
    show(40)
    expect(document.body.textContent).toContain('from the start')
  })

  it('keeps the distance once it reads 0,1 km', () => {
    show(100)
    expect(document.body.textContent).toContain('at 0.1')
    expect(document.body.textContent).not.toContain('from the start')
  })

  it('says « from the start » for 60 m in miles, 0,0 mi once rounded', () => {
    usePreferencesStore.setState({ unitSystem: 'IMPERIAL' })
    show(60)
    expect(document.body.textContent).toContain('from the start')
  })

  it('has no distance to say without one', () => {
    show(undefined)
    expect(document.body.textContent).not.toContain(' at ')
  })
})
