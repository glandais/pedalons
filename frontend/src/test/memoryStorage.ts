/** A real in-memory `localStorage`: the setup file replaces the global by inert mocks. */
export function memoryStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  }
}

/** Puts a working `localStorage` behind the setup's mock; call the result to hand the mock back. */
export function useMemoryStorage() {
  const mock = { ...window.localStorage }
  Object.assign(window.localStorage, memoryStorage())
  return () => void Object.assign(window.localStorage, mock)
}
