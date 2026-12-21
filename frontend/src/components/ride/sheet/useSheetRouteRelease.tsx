import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { getGetRouteUsagesQueryOptions, useDeleteRoute } from '@/api/endpoints/routes/routes'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { RouteHiddenUsagesNote } from '../../route/RouteDeleteMessage'
import type { RouteHost } from '../../route/choice/routeHost'
import { otherUsages, releasedSlugs } from './sheetRoutes'
import type { SheetRouteCreation } from './useSheetRouteCreation'

/**
 * The question asked when a route made for this ride leaves it and serves nowhere else: « Garder
 * ce parcours dans la banque » or « Le supprimer » (docs/LEDGER_*.md WEB-250). A route of the
 * library is simply detached. One request, `GET …/usages`, at the moment of the removal and for
 * that route only — never one per row — then one more before « Le supprimer » deletes it: the
 * answer may come long after, and the backend deletes a route that is in use without a word
 * (docs/LEDGER_*.md API-246). A route read as used elsewhere, or one the reader could not
 * delete, or an unreadable answer, asks nothing: the route stays in the library.
 *
 * The question waits for the removal to be saved (WEB-264): a route deleted while the ride still
 * names it — a published ride not yet republished, a draft whose save has not landed — would leave
 * the ride pointing at nothing. `confirmSaved` is told what the server now holds and asks about the
 * candidates it no longer names; a route put back in a group meanwhile is not asked about.
 */
export function useSheetRouteRelease({
  teamSlug,
  groupSlugs,
  currentRideSlug,
  creation,
  host = 'ride',
}: {
  teamSlug: string
  groupSlugs: (string | undefined)[]
  /** The ride, or the trip, being edited: its own usage is not « elsewhere ». */
  currentRideSlug?: string
  creation: SheetRouteCreation
  /** The sheet asking: a ride's groups, or a trip's stages (docs/LEDGER_*.md WEB-362). */
  host?: RouteHost
}): {
  dialog: ReactNode
  askAbout: (slugs: (string | undefined)[], options?: { withRemoved?: boolean }) => Promise<void>
  confirmSaved: (saved: readonly (string | undefined)[]) => Promise<void>
  whenAnswered: () => Promise<void>
  waiting: () => boolean
  usedElsewhere: (slug: string) => Promise<boolean>
} {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const deleteRoute = useDeleteRoute()
  // « Le supprimer » under way: the usages read again, then the deletion
  const [deleting, setDeleting] = useState(false)
  // Rides and trips the reader cannot see that use a route, as the last read said (API-250)
  const [hidden, setHidden] = useState<Record<string, number>>({})
  const previous = useRef(groupSlugs)
  // What the asynchronous check reads when it lands: the ride as it is then, not as it was
  const latest = useRef({ groupSlugs, creation })
  latest.current = { groupSlugs, creation }
  // Removed from the form, serving nowhere else, waiting for the removal to be saved
  const candidates = useRef(new Set<string>())
  // The usage checks under way: a save that lands first waits for them
  const checking = useRef(new Set<Promise<void>>())
  // The questions to ask, kept in a ref too: a caller asks, then waits, before any render
  const queueRef = useRef<string[]>([])
  const [queue, setQueueState] = useState<string[]>([])
  const idle = useRef<Array<() => void>>([])
  const setQueue = (next: string[]) => {
    queueRef.current = next
    setQueueState(next)
    if (next.length === 0) {
      const waiting = idle.current
      idle.current = []
      waiting.forEach((resolve) => resolve())
    }
  }

  /** Whether anything but the ride being edited uses the route, as the server says now. */
  const usedElsewhere = async (slug: string): Promise<boolean> => {
    const answer = await queryClient.fetchQuery(
      getGetRouteUsagesQueryOptions(teamSlug, slug, {
        query: { staleTime: 0, meta: { [CLIENT_ONLY_QUERY]: true } },
        request: { skipErrorToast: true },
      })
    )
    setHidden((all) => ({ ...all, [slug]: answer.hiddenCount ?? 0 }))
    return otherUsages(answer.usages, currentRideSlug, host).length > 0
  }

  const key = [...groupSlugs]
    .filter((s): s is string => !!s)
    .sort()
    .join(',')
  useEffect(() => {
    // Put back (« Annuler les modifications », another route swapped back): nothing to ask any more
    for (const slug of [...candidates.current]) {
      if (latest.current.groupSlugs.includes(slug)) candidates.current.delete(slug)
    }
    const released = releasedSlugs(previous.current, latest.current.groupSlugs)
    previous.current = latest.current.groupSlugs
    for (const slug of released) {
      const here = latest.current.creation
      if (!here.isCreatedHere(slug) || !here.canDelete(slug)) continue
      const check: Promise<void> = usedElsewhere(slug)
        .then((used) => {
          if (used) return
          if (latest.current.groupSlugs.includes(slug)) return
          candidates.current.add(slug)
        })
        .catch(() => {
          // Unreadable: nothing is asked, the route stays in the library
        })
        .finally(() => checking.current.delete(check))
      checking.current.add(check)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the slugs' key stands for `groupSlugs`
  }, [key])

  const current = queue[0]
  const name = current ? (creation.nameOf(current) ?? current) : ''
  // By slug, not « the first »: a close during the deletion must not drop the next question
  const next = (slug: string) => setQueue(queueRef.current.filter((s) => s !== slug))

  const enqueue = (slugs: string[]) =>
    setQueue([...queueRef.current, ...slugs.filter((slug) => !queueRef.current.includes(slug))])

  /** Resolves once every question asked is answered, at once when none is. */
  const whenAnswered = (): Promise<void> =>
    queueRef.current.length === 0
      ? Promise.resolve()
      : new Promise<void>((resolve) => idle.current.push(resolve))

  /**
   * The server now holds a ride whose groups name `saved`: the removed routes it no longer names
   * are asked about. The question is queued when this returns; `whenAnswered` waits for the answers.
   */
  const confirmSaved = async (saved: readonly (string | undefined)[]): Promise<void> => {
    await Promise.allSettled([...checking.current])
    const named = new Set(saved)
    const ready = [...candidates.current].filter(
      (slug) => !named.has(slug) && !latest.current.groupSlugs.includes(slug)
    )
    ready.forEach((slug) => candidates.current.delete(slug))
    if (ready.length > 0) enqueue(ready)
  }

  /**
   * The question for every route made for this ride that still serves it and nowhere else, once
   * the ride is deleted (a draft) — the routes it still names and those removed from it and not
   * yet asked about: resolves once each is answered, at once when none is asked.
   */
  const askAbout = async (
    slugs: (string | undefined)[],
    // False when the entity stays as it was saved: it may still name what the form removed
    { withRemoved = true }: { withRemoved?: boolean } = {}
  ): Promise<void> => {
    await Promise.allSettled([...checking.current])
    const removed = withRemoved ? [...candidates.current] : []
    const candidatesNow = [...new Set([...slugs, ...removed])].filter(
      (slug): slug is string =>
        !!slug &&
        latest.current.creation.isCreatedHere(slug) &&
        latest.current.creation.canDelete(slug)
    )
    candidates.current.clear()
    const asked = await Promise.all(
      candidatesNow.map((slug) =>
        usedElsewhere(slug)
          .then((used) => (used ? null : slug))
          // Unreadable: nothing is asked, the route stays in the library
          .catch(() => null)
      )
    )
    const toAsk = asked.filter((slug): slug is string => slug !== null)
    if (toAsk.length === 0) return
    enqueue(toAsk)
    await whenAnswered()
  }

  const remove = async (slug: string): Promise<void> => {
    const routeName = creation.nameOf(slug) ?? slug
    setDeleting(true)
    try {
      // `undefined`: unreadable, and a route that may serve elsewhere is never deleted
      const used = await usedElsewhere(slug).catch(() => undefined)
      if (used === false) {
        await deleteRoute.mutateAsync({ teamSlug, routeSlug: slug })
        invalidateRouteQueries(queryClient, teamSlug, slug)
        notifications.show({
          message: t('rides.sheet.release.deleted', { name: routeName }),
          color: 'green',
        })
      } else {
        notifications.show({
          message: t(`rides.sheet.release.${used ? 'usedSince' : 'unchecked'}`, {
            name: routeName,
          }),
          color: 'yellow',
        })
      }
    } catch {
      // Refused or failed (announced): the route stays in the library
    } finally {
      setDeleting(false)
      creation.answered(slug)
      next(slug)
    }
  }

  return {
    askAbout,
    confirmSaved,
    whenAnswered,
    // A route removed and being checked, or waiting for its question: `askAbout` would reach it
    waiting: () => candidates.current.size > 0 || checking.current.size > 0,
    usedElsewhere,
    dialog: (
      <ConfirmDialog
        testId="sheet-release-dialog"
        isOpen={current !== undefined}
        variant="danger"
        title={t('rides.sheet.release.title')}
        message={
          <>
            {t(host === 'stage' ? 'trips.sheet.route.release' : 'rides.sheet.release.message', {
              name,
            })}
            <RouteHiddenUsagesNote count={current ? hidden[current] : undefined} />
          </>
        }
        confirmText={t('rides.sheet.release.delete')}
        cancelText={t('rides.sheet.release.keep')}
        isLoading={deleting}
        onClose={() => {
          // Escape and the backdrop must not answer a deletion under way
          if (!current || deleting) return
          creation.answered(current)
          next(current)
        }}
        onConfirm={() => {
          if (!current || deleting) return
          void remove(current)
        }}
      />
    ),
  }
}
