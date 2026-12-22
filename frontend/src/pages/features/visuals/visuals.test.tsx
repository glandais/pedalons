import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { AppsVisual } from './AppsVisual'
import { GroupPageVisual } from './GroupPageVisual'
import { TripVisual } from './TripVisual'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))
vi.mock('./DemoMap', () => ({ DemoMap: () => <div data-testid="demo-map" /> }))

afterEach(cleanup)

const renderVisual = (visual: React.ReactNode) =>
  render(<MantineProvider>{visual}</MantineProvider>).container

const FOCUSABLE = 'a, button, input, [tabindex]'

describe('features visuals', () => {
  it('draws the bar of groups: « Tous », the joined group first, the shown one current', () => {
    const container = renderVisual(<GroupPageVisual />)
    const items = Array.from(container.querySelectorAll('.group-bar-item'))
    expect(items.map((item) => item.querySelector('.group-bar-name > span')!.textContent)).toEqual([
      'rides.group.all',
      'features.demo.ride.groupB',
      'features.demo.ride.groupA',
      'features.demo.ride.groupC',
    ])
    expect(items[1].textContent).toContain('rides.detail.groups.joined')
    expect(items[2]).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('features.demo.ride.title')).toBeInTheDocument()
    expect(screen.getByText('features.demo.ride.place')).toBeInTheDocument()
    expect(screen.getByText('28')).toBeInTheDocument()
    expect(container.querySelector(FOCUSABLE)).toBeNull()
  })

  it('draws the whole trip, then its stages with their full titles', () => {
    const container = renderVisual(<TripVisual />)
    expect(screen.getByTestId('demo-trip-profile').querySelectorAll('svg')).toHaveLength(4)
    expect(screen.getByText('features.demo.trip.stage2Title')).not.toHaveAttribute('data-truncate')
    expect(container.querySelector(FOCUSABLE)).toBeNull()
  })

  it('draws the phone and the bike computer, with nothing focusable', () => {
    const container = renderVisual(<AppsVisual />)
    expect(screen.getByText('Pédalons')).toBeInTheDocument()
    expect(screen.getByText('notifications.rideUpdated.dateTime')).toBeInTheDocument()
    expect(screen.getByText('features.demo.apps.edge')).toBeInTheDocument()
    expect(screen.getByText('features.demo.device.onDevice')).toBeInTheDocument()
    expect(container.querySelector(FOCUSABLE)).toBeNull()
  })
})
