import type { ReactNode } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

const config: { mapStyles: unknown[] } = { mapStyles: [] }
vi.mock('@/api/endpoints/configuration/configuration', () => ({
  useGetConfig: () => ({ data: config }),
}))
vi.mock('./DemoMapView', () => ({
  DemoMapView: (p: { scene: string; styleUrl: string }) => (
    <div data-testid="demo-map-view" data-scene={p.scene} data-style={p.styleUrl} />
  ),
}))

import { DemoMap } from './DemoMap'

interface Observed {
  cb: (entries: { isIntersecting: boolean }[]) => void
  opts: IntersectionObserverInit
  disconnect: () => void
}
let last: Observed | undefined

function stubObserver() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      disconnect = vi.fn()
      observe = vi.fn()
      constructor(cb: Observed['cb'], opts: IntersectionObserverInit) {
        last = { cb, opts, disconnect: this.disconnect }
      }
    }
  )
}

const wrap = (children: ReactNode, scheme?: 'dark') => (
  <MantineProvider forceColorScheme={scheme}>{children}</MantineProvider>
)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute('data-mantine-color-scheme')
  config.mapStyles = [
    {
      id: 'cycling-road',
      label: 'Route',
      group: 'vector',
      url: 'https://x/road.json',
      darkVariant: 'https://x/road-dark.json',
    },
  ]
  last = undefined
})

config.mapStyles = [
  {
    id: 'cycling-road',
    label: 'Route',
    group: 'vector',
    url: 'https://x/road.json',
    darkVariant: 'https://x/road-dark.json',
  },
]

describe('DemoMap', () => {
  it('shows an inert placeholder until the box nears the viewport', () => {
    stubObserver()
    render(wrap(<DemoMap scene="group" />))
    const box = screen.getByTestId('demo-map')
    expect(box).toHaveAttribute('aria-hidden', 'true')
    expect(box).toHaveAttribute('inert')
    expect(screen.queryByTestId('demo-map-view')).toBeNull()
    expect(last?.opts.rootMargin).toBe('200px 0px')
  })

  it('mounts the map once near, on the default style, and stops observing', async () => {
    stubObserver()
    render(wrap(<DemoMap scene="generator" />))
    act(() => last!.cb([{ isIntersecting: true }]))
    const view = await screen.findByTestId('demo-map-view')
    expect(view).toHaveAttribute('data-style', 'https://x/road.json')
    expect(view).toHaveAttribute('data-scene', 'generator')
    expect(last!.disconnect).toHaveBeenCalled()
  })

  it('follows the dark scheme', async () => {
    stubObserver()
    render(wrap(<DemoMap scene="group" />, 'dark'))
    act(() => last!.cb([{ isIntersecting: true }]))
    expect(await screen.findByTestId('demo-map-view')).toHaveAttribute(
      'data-style',
      'https://x/road-dark.json'
    )
  })

  it('stays a placeholder when no basemap is served', async () => {
    config.mapStyles = []
    stubObserver()
    render(wrap(<DemoMap scene="group" />))
    act(() => last!.cb([{ isIntersecting: true }]))
    await expect(screen.findByTestId('demo-map-view', {}, { timeout: 100 })).rejects.toThrow()
    expect(screen.queryByTestId('demo-map-view')).toBeNull()
  })

  it('stays a placeholder without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(wrap(<DemoMap scene="group" />))
    expect(screen.getByTestId('demo-map')).toBeInTheDocument()
    expect(screen.queryByTestId('demo-map-view')).toBeNull()
  })
})
