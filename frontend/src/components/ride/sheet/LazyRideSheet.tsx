import { lazy, Suspense } from 'react'
import { Center, Loader } from '@mantine/core'
import { useHydrated } from '@/hooks/useHydrated'
import type { RideFormProps } from '../form/rideFormTypes'

// Loaded on demand, in the browser only: the server and the hydration show the loader, so the
// pages that hold the sheet ship without it (docs/LEDGER_*.md WEB-256).
const RideSheet = lazy(() => import('./RideSheet').then((m) => ({ default: m.RideSheet })))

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
