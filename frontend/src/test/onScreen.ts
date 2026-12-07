import { vi } from 'vitest'

/**
 * Every observed element is at once wholly on screen: a map behind `DeferredMap` mounts. Pass
 * it to the file's `beforeEach`; setup.ts puts the silent mock back for the next file.
 */
export function stubOnScreen() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private readonly cb: (entries: unknown[]) => void) {}
      observe = (target: Element) =>
        this.cb([{ target, isIntersecting: true, intersectionRatio: 1 }])
      unobserve = () => {}
      disconnect = () => {}
    }
  )
}
