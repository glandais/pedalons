import { useState } from 'react'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import {
  ErrorCode,
  RouteRetouchOperation,
  RouteRetouchUnavailable,
  SurfaceType as SurfaceTypes,
  type RetouchedRouteDto,
  type RouteDto,
  type RouteLineageDto,
  type SurfaceType,
  type RouteRetouchOfferDto,
  type RouteRetouchResponse,
} from '@/api/dto'
import { ApiClientError, apiErrorCode } from '@/lib/apiError'
import type { GeneratedHandoff } from '@/lib/routeGenerator'
import { routeRetouchRequest } from '@/lib/routeRetouch'
import type { RouteTarget } from '../form/rideFormTypes'
import { useDeriveOffers } from '../routeMenu/useDeriveOffers'
import { routeRetouchQueryOptions } from '../../routeRetouch/useRouteRetouch'
import { batchEligible, realignedLineage } from './sheetFinish'
import { variantSharedM } from './sheetRoutes'
import type { SheetRouteCreation } from './useSheetRouteCreation'

/** What the sheet shows of the realignment of one route to the ride's finish. */
export type RealignState =
  /** Nothing is offered (or the route does not end away): the verdict alone. */
  | { kind: 'unoffered' }
  | { kind: 'notReady' }
  | { kind: 'offered'; offer: RouteRetouchOfferDto }
  | { kind: 'queued' }
  | { kind: 'asking' }
  | {
      kind: 'proposal'
      offer: RouteRetouchOfferDto
      answer: RouteRetouchResponse
      candidate: RetouchedRouteDto
    }
  | {
      kind: 'refused'
      error: unknown
      /** The queue stopped on the rate limit before this route was asked. */
      notAsked: boolean
      retryAfterSeconds?: number
    }
  | { kind: 'kept' }

export interface SheetRealign {
  stateOf(slug: string): RealignState
  /** Puts the routes in the queue: one request at a time, each route its own. */
  ask(slugs: string[]): void
  keep(slug: string): void
  retry(slug: string): void
  /** The seed the proposal of a route was asked with. */
  seedOf(slug: string): number
  /** « Autres propositions »: the next seed of the same request. */
  more(slug: string): void
  /** The routes « Recaler les N parcours » would ask for. */
  eligible: string[]
  progress: { done: number; count: number }
  /**
   * The proposal chosen on the map becomes a new route given to the target; the original stays as
   * it is. The share it keeps with its own parent (a variant made here) follows, and the variants
   * made from it become variants of the new one.
   */
  accept(
    target: RouteTarget,
    slug: string,
    handoff: GeneratedHandoff,
    chosen?: { candidate: RetouchedRouteDto; answer: RouteRetouchResponse }
  ): Promise<RouteDto | undefined>
}

interface Entry {
  slug: string
  placeId: string
  /** The route's track mark when it was asked: the cache key must not follow the groups' routes. */
  mark: string
}

/** The wait told by a rate-limit answer that gives none (the limit is 30 requests per 15 minutes). */
const DEFAULT_LIMIT_WAIT_S = 15 * 60

const isRateLimited = (error: unknown) =>
  apiErrorCode(error) === ErrorCode.ROUTE_GENERATOR_RATE_LIMITED

/** A rate-limit answer is over once the wait it told (or the default one) has passed. */
function limitExpired(error: unknown, at: number): boolean {
  if (!isRateLimited(error)) return false
  const wait = error instanceof ApiClientError ? error.retryAfterSeconds : undefined
  return Date.now() - at >= (wait ?? DEFAULT_LIMIT_WAIT_S) * 1000
}

/**
 * The realignment of the routes that end away from the ride's finish, for the whole sheet (docs/LEDGER_*.md
 * WEB-251). Nothing is asked on its own: the offers are read (they do not count against the limit), a
 * request leaves only when a person asks, one at a time in the order asked, and stops at the first
 * rate-limit answer — the routes after it say they were not asked. Every state is keyed by the
 * route and the finish place: choosing another finish makes the previous proposals disappear.
 */
export function useSheetRealign({
  teamSlug,
  placeId,
  slugsAway,
  mark,
  spent,
  creation,
  surfaceOf,
  lineageOf,
  variantsOf,
}: {
  teamSlug: string
  /** The ride's finish place, its start for a loop. */
  placeId: string | undefined
  /** The routes of the ride that end away from it. */
  slugsAway: string[]
  /** The track mark of a route (its last change): part of the cache key. */
  mark: (slug: string) => string
  spent: boolean
  creation: SheetRouteCreation
  /** The surface of a route of the ride, when known. */
  surfaceOf: (slug: string) => SurfaceType | undefined
  /** The route a route of the ride is a variant of, as the bulk tells it. */
  lineageOf: (slug: string) => RouteLineageDto | undefined
  /** The routes of the ride that are variants of `slug`, as the bulk tells it. */
  variantsOf: (slug: string) => string[]
}): SheetRealign {
  const queryClient = useQueryClient()
  const { offers } = useDeriveOffers(
    teamSlug,
    slugsAway,
    !spent && !!placeId && slugsAway.length > 0,
    true
  )
  const [queue, setQueue] = useState<Entry[]>([])
  const [seeds, setSeeds] = useState<Readonly<Record<string, number>>>({})
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  const [forced, setForced] = useState<ReadonlySet<string>>(new Set())

  const keyOf = (slug: string) => `${slug}@${placeId}`
  const seedOf = (slug: string) => seeds[keyOf(slug)] ?? 0
  // Every entry of the queue stays observed, whatever its place or whether its route still ends
  // away: the application forgets a failed request nobody observes (lib/queryClient.ts), and the
  // refusal or the rate-limit answer would then be asked again by itself.
  const options = queue.map((e) =>
    routeRetouchQueryOptions(
      teamSlug,
      e.slug,
      routeRetouchRequest(
        { mode: 'moveEnd', placeId: e.placeId },
        seeds[`${e.slug}@${e.placeId}`] ?? 0
      ),
      e.mark
    )
  )
  const shown = (e: Entry) => e.placeId === placeId && slugsAway.includes(e.slug)
  const fetching = (i: number) =>
    queryClient.getQueryState(options[i].queryKey)?.fetchStatus === 'fetching'

  // One request at a time: an entry may leave once every earlier one is settled, and none after a
  // rate-limit answer unless it was retried by hand. A request still in flight for an entry that
  // is no longer shown (its group changed route) holds the queue too.
  let priorSettled = !queue.some((e, i) => !shown(e) && fetching(i))
  let limited: unknown
  let limitedAt: number | undefined
  const plan = queue.map((e, i) => {
    if (!shown(e)) return { enabled: false, notAsked: false }
    const cached = queryClient.getQueryState(options[i].queryKey)
    const settled = cached?.status === 'success' || cached?.status === 'error'
    const notAsked = limited !== undefined && !settled && !forced.has(keyOf(e.slug))
    // A settled entry never leaves again by itself: enabling a failed query again would ask it anew
    const enabled = priorSettled && !notAsked && !settled
    if (!settled && !notAsked) priorSettled = false
    if (
      limited === undefined &&
      cached?.status === 'error' &&
      isRateLimited(cached.error) &&
      !limitExpired(cached.error, cached.errorUpdatedAt)
    ) {
      limited = cached.error
      limitedAt = cached.errorUpdatedAt
    }
    return { enabled, notAsked }
  })
  const results = useQueries({
    queries: options.map((option, i) => ({ ...option, enabled: plan[i].enabled })),
  })
  const indexOf = (slug: string) => queue.findIndex((e) => e.slug === slug && shown(e))

  const offered = (slug: string): RouteRetouchOfferDto | undefined => {
    const offer = offers.get(slug)
    return offer?.available && offer.operations.includes(RouteRetouchOperation.MOVE_END)
      ? offer
      : undefined
  }

  const stateOf = (slug: string): RealignState => {
    if (spent || !slugsAway.includes(slug)) return { kind: 'unoffered' }
    if (kept.has(keyOf(slug))) return { kind: 'kept' }
    const index = indexOf(slug)
    const offer = offers.get(slug)
    if (index >= 0) {
      const result = results[index]
      const candidate = result.data?.candidates[0]
      if (result.data && candidate && offer) {
        return { kind: 'proposal', offer, answer: result.data, candidate }
      }
      if (result.error || result.data) {
        return { kind: 'refused', error: result.error, notAsked: false }
      }
      if (plan[index].notAsked) {
        const told = limited instanceof ApiClientError ? limited.retryAfterSeconds : undefined
        // The wait told by the answer, less what has gone by since
        const seconds =
          told !== undefined && limitedAt !== undefined
            ? Math.max(0, Math.ceil(told - (Date.now() - limitedAt) / 1000))
            : told
        return { kind: 'refused', error: limited, notAsked: true, retryAfterSeconds: seconds }
      }
      return { kind: result.fetchStatus === 'fetching' ? 'asking' : 'queued' }
    }
    if (!offer) return { kind: 'unoffered' }
    if (!offer.available) {
      return offer.unavailableReason === RouteRetouchUnavailable.NOT_READY
        ? { kind: 'notReady' }
        : { kind: 'unoffered' }
    }
    return offered(slug) ? { kind: 'offered', offer } : { kind: 'unoffered' }
  }

  const eligible = batchEligible(
    slugsAway.map((slug) => ({
      slug,
      away: true,
      offered: stateOf(slug).kind === 'offered',
      handled: false,
    })),
    spent
  )
  const shownIndexes = queue.flatMap((e, i) => (shown(e) ? [i] : []))
  const settledCount = shownIndexes.filter(
    (i) => results[i].status !== 'pending' || plan[i].notAsked
  ).length

  return {
    stateOf,
    ask: (slugs) => {
      if (!placeId) return
      // A rate-limit answer is final only for its wait: a click after it is asked anew
      const expired = new Set(
        queue
          .filter((e, i) => {
            if (!slugs.includes(e.slug) || e.placeId !== placeId) return false
            const state = queryClient.getQueryState(options[i].queryKey)
            return state?.status === 'error' && limitExpired(state.error, state.errorUpdatedAt)
          })
          .map((e) => e.slug)
      )
      if (expired.size > 0) {
        for (const e of queue) {
          if (expired.has(e.slug) && e.placeId === placeId) {
            queryClient.removeQueries({
              queryKey: options[queue.indexOf(e)].queryKey,
              exact: true,
            })
          }
        }
        setForced((set) => new Set([...set].filter((k) => !expired.has(k.split('@')[0]))))
      }
      setQueue((current) => {
        const live = current.filter((e) => !(e.placeId === placeId && expired.has(e.slug)))
        const known = new Set(live.filter((e) => e.placeId === placeId).map((e) => e.slug))
        const added = slugs
          .filter((s) => !known.has(s))
          .map((slug) => ({ slug, placeId, mark: mark(slug) }))
        return added.length > 0 || live.length !== current.length ? [...live, ...added] : current
      })
    },
    keep: (slug) => setKept((set) => new Set(set).add(keyOf(slug))),
    retry: (slug) => {
      const index = indexOf(slug)
      if (index < 0) return
      if (plan[index].notAsked) setForced((set) => new Set(set).add(keyOf(slug)))
      else void results[index].refetch()
    },
    seedOf,
    more: (slug) => setSeeds((s) => ({ ...s, [keyOf(slug)]: (s[keyOf(slug)] ?? 0) + 1 })),
    accept: async (target, slug, handoff, chosen) => {
      const keptM = chosen ? variantSharedM(chosen.answer, chosen.candidate) : undefined
      // The copy keeps the share with its own parent, and takes the variants of the original over
      return creation.fromPolyline(
        target,
        handoff.polyline,
        creation.surfaceFor(target, surfaceOf(slug) ?? SurfaceTypes[handoff.type]),
        keptM === undefined
          ? undefined
          : {
              lineage: realignedLineage(lineageOf(slug), keptM),
              takeOverVariants: { fromRouteSlug: slug, keptM, variantSlugs: variantsOf(slug) },
            }
      )
    },
    eligible,
    progress: { done: settledCount, count: shownIndexes.length },
  }
}
