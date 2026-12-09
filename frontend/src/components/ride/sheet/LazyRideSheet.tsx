import { lazy, Suspense, useSyncExternalStore } from 'react'
import { Center, Loader } from '@mantine/core'
import type { RideFormProps } from '../form/rideFormTypes'

// Loaded on demand, in the browser only: the server and the hydration show the loader, so the
// pages that hold the sheet ship without it (docs/LEDGER_*.md WEB-256).
const RideSheet = lazy(() => import('./RideSheet').then((m) => ({ default: m.RideSheet })))

const noSubscription = () => () => {}

/** False on the server and while hydrating, true after. */
function useHydrated() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  )
}

/** The ride form, « la feuille de sortie », mounted once the page is hydrated. */
export function LazyRideSheet(props: RideFormProps) {
  const hydrated = useHydrated()
  const loading = (
    <Center py="xl">
      <Loader />
    </Center>
  )
  return <Suspense fallback={loading}>{hydrated ? <RideSheet {...props} /> : loading}</Suspense>
}
