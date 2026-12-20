import type { QueryClient } from '@tanstack/react-query'
import { prefetchGetAvailableServicesQuery } from '@/api/endpoints/gps-services/gps-services'
import { prefetchListPairedDevicesQuery } from '@/api/endpoints/users/users'
import { pathVariants } from '@/config/paths'
import { useAuthStore } from '@/store/authStore'

const hammerheadStepPaths = new Set(Object.values(pathVariants.deviceHammerhead()))

/**
 * Whether the page opens on the Hammerhead step of a Karoo: its fallback QR (`/karoo/hammerhead`),
 * or the return of the Hammerhead OAuth. Nothing there says that a Karoo is paired
 * (docs/LEDGER_*.md MOB-285).
 */
export const isHammerheadStep = (pathname: string, searchParams: URLSearchParams): boolean =>
  hammerheadStepPaths.has(pathname) ||
  searchParams.has('gps_connected') ||
  searchParams.has('gps_error')

/**
 * How the Hammerhead step reads the paired devices. A failure is final and silent: the page then
 * claims nothing about the Karoo, which needs neither a toast nor seconds of retries.
 */
export const PAIRED_DEVICES_READ = {
  query: { retry: false },
  request: { skipErrorToast: true },
}

/**
 * `DeviceVerifyPage` serves both `device-verify-garmin` and `device-verify-karoo` — same
 * component, the only difference (`isKarooPage`) is read from `location.pathname` at render time,
 * nothing server-derivable. The page renders `useGpsConnections()` unconditionally, which calls
 * `useGetAvailableServices({ query: { enabled: isAuthenticated } })` — the same gate `route-detail`
 * already prefetches behind in `pages/route/routeDetailData.ts`. Both routes are
 * `auth: 'authenticated'`, so a signed-out
 * visitor never reaches this page server-side, but the gate is kept explicit rather than assumed,
 * matching the reference pattern.
 *
 * The paired devices are read on the Hammerhead step only ({@link isHammerheadStep}): right after a
 * code is authorized, the Karoo may not be in that list yet (docs/LEDGER_*.md API-63).
 *
 * Prefetch-only, like `pages/auth/profileData.ts`: there is no `use<Screen>Data` because the page
 * consumes `useGpsConnections` directly, not a screen-specific hook.
 */
export async function prefetchDeviceVerify(queryClient: QueryClient, url: URL): Promise<void> {
  if (useAuthStore.getState().isAuthenticated) {
    await Promise.all([
      prefetchGetAvailableServicesQuery(queryClient),
      isHammerheadStep(url.pathname, url.searchParams)
        ? prefetchListPairedDevicesQuery(queryClient, PAIRED_DEVICES_READ)
        : undefined,
    ])
  }
}
