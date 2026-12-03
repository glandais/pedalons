import { useMemo } from 'react'
import type { PlaceDetailDto } from '@/api/dto'
import { useListPlaces } from '@/api/endpoints/places/places'
import { useListPublications } from '@/api/endpoints/publications/publications'
import { placeSelectParams } from '@/components/common/placeSelectParams'
import { LIST_QUERY, LIST_REQUEST } from '@/lib/listQuery'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import { recentFinishes, recentFinishesParams, ridesOf } from './sheetFinish'

/**
 * The finishes the sheet offers as shortcuts, and the places it can name a route's end by (docs/LEDGER_*.md
 * WEB-251). Read off the team's last twenty past rides and the finish places `PlaceSelect` already
 * loads: no endpoint of their own, and a failed list simply offers nothing.
 */
export function useRecentFinishes(teamSlug: string, startPlaceId: string | undefined) {
  const rides = useListPublications(teamSlug, recentFinishesParams(), {
    query: { ...LIST_QUERY, meta: { [CLIENT_ONLY_QUERY]: true } },
    request: LIST_REQUEST,
  })
  const places = useListPlaces(teamSlug, placeSelectParams({ filterEnd: true }))
  const publications = rides.data?.publications
  const listed = places.data?.places
  return useMemo(() => {
    const list = ridesOf(publications)
    const known = new Map<string, PlaceDetailDto>()
    for (const place of listed ?? []) known.set(place.id, place)
    for (const ride of list) {
      if (ride.endPlace) known.set(ride.endPlace.id, ride.endPlace)
    }
    return { recent: recentFinishes(list, { startPlaceId }), known: [...known.values()] }
  }, [publications, listed, startPlaceId])
}
