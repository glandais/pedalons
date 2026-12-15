import { useGetPlace } from '@/api/endpoints/places/places'

/**
 * The internal notes of a team's place, or undefined when there are none or the reader may not
 * read them (`enabled` false: no request is made). Shares its cache with `PlaceSelect`.
 */
export function usePlaceNotes(
  teamSlug: string,
  placeId: string | undefined,
  enabled: boolean
): string | undefined {
  const { data } = useGetPlace(teamSlug, placeId ?? '', {
    query: { enabled: enabled && !!placeId, staleTime: 300_000, retry: false },
    request: { skipErrorToast: true },
  })
  if (!enabled) return undefined
  return data?.notes?.trim() ? data.notes : undefined
}
