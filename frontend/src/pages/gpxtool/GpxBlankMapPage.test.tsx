import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { paths } from '@/config/paths'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({ isAuthenticated: false }))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: state.isAuthenticated }) }))
vi.mock('@/components/common/PrefetchLink', () => ({
  PrefetchLink: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('@/components/map/MapFullscreenShell', () => ({
  MapFullscreenShell: ({
    leading,
    children,
  }: {
    leading: React.ReactNode
    children: React.ReactNode
  }) => (
    <div>
      {leading}
      {children}
    </div>
  ),
}))
vi.mock('@/hooks/useDocumentTitle', () => ({ useBarePageTitle: () => {} }))
vi.mock('@/hooks/useDefaultMapView', () => ({ useDefaultMapView: () => undefined }))
vi.mock('@/hooks/useMapViewParam', () => ({
  useMapViewParam: () => ({ initialView: undefined, onMoveEnd: () => {} }),
}))
vi.mock('@/components/map/PedalonsMap', () => ({ PedalonsMap: () => null }))
vi.mock('@/components/map/MapSearchControl', () => ({ MapSearchControl: () => null }))
vi.mock('@/components/map/MapFullscreenControl', () => ({ MapFullscreenControl: () => null }))
vi.mock('@/components/map/LocateControl', () => ({ LocateControl: () => null }))

import { GpxBlankMapPage } from './GpxBlankMapPage'

function back() {
  render(
    <MantineProvider>
      <MemoryRouter>
        <GpxBlankMapPage />
      </MemoryRouter>
    </MantineProvider>
  )
  return screen.getByRole('link', { name: 'Retour' })
}

describe('GpxBlankMapPage back button (WEB-374)', () => {
  afterEach(cleanup)

  it('goes back to the GPX tools when signed in', () => {
    state.isAuthenticated = true
    expect(back().getAttribute('href')).toBe(paths.gpxTools())
  })

  it('sends an anonymous visitor home, not to the sign-in the tools ask for', () => {
    state.isAuthenticated = false
    expect(back().getAttribute('href')).toBe(paths.home())
  })
})
