import { useSyncExternalStore } from 'react'
import {
  isRideSheetEnabled,
  setRideSheetEnabled,
  subscribeRideSheetFlag,
} from '@/lib/rideSheetFlag'

// On the server and while hydrating, the default: the sheet, which `RideFormChooser` only mounts once
// hydrated. React then reads the browser's choice and renders again, with no hydration mismatch.
const serverSnapshot = () => true

export function useRideSheetFlag(): [boolean, (on: boolean) => void] {
  return [
    useSyncExternalStore(subscribeRideSheetFlag, isRideSheetEnabled, serverSnapshot),
    setRideSheetEnabled,
  ]
}
