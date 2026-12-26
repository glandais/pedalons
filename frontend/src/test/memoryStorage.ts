/** A real in-memory `localStorage`: the setup file replaces the global by inert mocks. */
export function memoryStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size
    },
  }
}

/** Puts a working `localStorage` behind the setup's mock; call the result to hand the mock back. */
export function useMemoryStorage() {
  const mock = { ...window.localStorage }
  const storage = memoryStorage()
  Object.assign(window.localStorage, storage)
  // `Object.assign` would copy the count of today.
  Object.defineProperty(window.localStorage, 'length', {
    configurable: true,
    get: () => storage.length,
  })
  return () => {
    delete (window.localStorage as { length?: number }).length
    Object.assign(window.localStorage, mock)
  }
}
