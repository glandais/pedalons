import { useGetPlace } from '@/api/endpoints/places/places'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'

/**
 * The internal notes of a team's place, or undefined when there are none or the reader may not
 * read them (`enabled` false: no request is made). Shares its cache with `PlaceSelect`. Left to the
 * client: internal notes never go into the rendered HTML (docs/LEDGER_*.md WEB-330).
 */
export function usePlaceNotes(
  teamSlug: string,
  placeId: string | undefined,
  enabled: boolean
): string | undefined {
  const { data } = useGetPlace(teamSlug, placeId ?? '', {
    query: {
      enabled: enabled && !!placeId,
      staleTime: 300_000,
      retry: false,
      meta: { [CLIENT_ONLY_QUERY]: true },
    },
    request: { skipErrorToast: true },
  })
  if (!enabled) return undefined
  return data?.notes?.trim() ? data.notes : undefined
}
