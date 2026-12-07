import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { DeferredMap } from './DeferredMap'

let report: (intersectionRatio: number) => void
const disconnect = vi.fn()

const tree = (
  <MantineProvider>
    <DeferredMap height="calc(50svh + 2px)">
      <div data-testid="map" />
    </DeferredMap>
  </MantineProvider>
)

describe('DeferredMap (WEB-96)', () => {
  beforeEach(() => {
    disconnect.mockClear()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: unknown[]) => void) {
          report = (intersectionRatio) =>
            act(() => cb([{ isIntersecting: intersectionRatio > 0, intersectionRatio }]))
        }
        observe = vi.fn()
        disconnect = disconnect
      }
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('holds the room of the map, on the server too, without mounting it', () => {
    expect(renderToString(tree)).not.toContain('data-testid="map"')
    render(tree)
    expect(screen.queryByTestId('map')).toBeNull()
    const placeholder = screen.getByTestId('deferred-map').firstElementChild as HTMLElement
    expect(placeholder.style.cssText).toContain('calc(50svh + 2px)')
  })

  it('does not mount a map that only shows its top, at the bottom of a phone’s first screen', () => {
    render(tree)
    report(0.37)
    expect(screen.queryByTestId('map')).toBeNull()
  })

  it('mounts it once half of it is on screen, and keeps it when it scrolls away', () => {
    render(tree)
    report(0.5)
    expect(screen.getByTestId('map')).toBeTruthy()
    expect(disconnect).toHaveBeenCalled()
    report(0)
    expect(screen.getByTestId('map')).toBeTruthy()
  })

  it('mounts it from its first pixels on a wide screen, not before', () => {
    const phone = window.matchMedia
    vi.stubGlobal('matchMedia', (query: string) => ({ ...phone(query), matches: true }))
    render(tree)
    report(0)
    expect(screen.queryByTestId('map')).toBeNull()
    report(0.2)
    expect(screen.getByTestId('map')).toBeTruthy()
  })
})
