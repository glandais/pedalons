import { useSyncExternalStore } from 'react'
import {
  isRideSheetEnabled,
  setRideSheetEnabled,
  subscribeRideSheetFlag,
} from '@/lib/rideSheetFlag'

// On the server and while hydrating the previous form is shown, as in the server's HTML; React then
// reads the browser's choice and renders again, with no hydration mismatch.
const serverSnapshot = () => false

export function useRideSheetFlag(): [boolean, (on: boolean) => void] {
  return [
    useSyncExternalStore(subscribeRideSheetFlag, isRideSheetEnabled, serverSnapshot),
    setRideSheetEnabled,
  ]
}
