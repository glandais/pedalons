import { useSyncExternalStore } from 'react'

const noSubscription = () => () => {}

/**
 * False on the server and while hydrating its markup, true after — and from the first render of a
 * component mounted later, by a navigation.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  )
}
