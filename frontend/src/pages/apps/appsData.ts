import type { QueryClient } from '@tanstack/react-query'
import { prefetchGetMyAndroidBetaQuery } from '@/api/endpoints/android-beta/android-beta'
import { PLAY_STORE_URL } from '@/lib/install/storeLinks'
import { useAuthStore } from '@/store/authStore'

/**
 * Whether the apps page takes sign-ups to the Android beta (docs/LEDGER_*.md API-299): only while
 * the app is not on the Play Store. Set `PLAY_STORE_URL`, and the page links the store instead.
 */
export const ANDROID_BETA_OPEN = PLAY_STORE_URL === null

/** `AndroidBetaAction`'s `useGetMyAndroidBeta()`, which only a signed-in visitor mounts. */
export async function prefetchApps(queryClient: QueryClient): Promise<void> {
  if (!ANDROID_BETA_OPEN || !useAuthStore.getState().isAuthenticated) return
  await prefetchGetMyAndroidBetaQuery(queryClient)
}
