import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { RouteRetouchUnavailable, type RouteRetouchOfferDto } from '@/api/dto'
import { getGetRouteRetouchOfferQueryOptions } from '@/api/endpoints/route-generator/route-generator'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'

/**
 * The retouch offers of the routes a group could be derived from (ledger `WEB-232`): one request
 * per candidate route, and only while the menu is open (`enabled`). The count is that of the ride's
 * groups, not a paginated list. Same options and same key as `useRouteRetouchOffer`, so the cache
 * is shared. A failing offer is simply absent from the map.
 */
export function useDeriveOffers(
  teamSlug: string,
  routeSlugs: string[],
  enabled: boolean,
  /** Asks again every minute for a route still being analysed (the ride sheet shows its waiting sentence). */
  pollNotReady = false
): { offers: Map<string, RouteRetouchOfferDto>; isPending: boolean } {
  const slugs = useMemo(() => [...new Set(routeSlugs)], [routeSlugs])
  const results = useQueries({
    queries: slugs.map((slug) =>
      getGetRouteRetouchOfferQueryOptions(teamSlug, slug, {
        query: {
          enabled,
          // A route still being analysed is asked again at the menu's next opening (WEB-241)
          staleTime: (query) =>
            query.state.data?.unavailableReason === RouteRetouchUnavailable.NOT_READY
              ? 0
              : 5 * 60_000,
          refetchInterval: (query) =>
            pollNotReady &&
            query.state.data?.unavailableReason === RouteRetouchUnavailable.NOT_READY
              ? 60_000
              : false,
          retry: false,
          refetchOnWindowFocus: false,
          meta: { [CLIENT_ONLY_QUERY]: true },
        },
        request: { skipErrorToast: true },
      })
    ),
  })
  const offers = new Map<string, RouteRetouchOfferDto>()
  results.forEach((result, index) => {
    if (result.data) offers.set(slugs[index], result.data)
  })
  const isPending = enabled && results.some((result) => result.isLoading)
  return { offers, isPending }
}
