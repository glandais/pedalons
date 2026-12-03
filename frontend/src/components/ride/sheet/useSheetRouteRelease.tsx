import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { getGetRouteUsagesQueryOptions, useDeleteRoute } from '@/api/endpoints/routes/routes'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { otherUsages, releasedSlugs } from './sheetRoutes'
import type { SheetRouteCreation } from './useSheetRouteCreation'

/**
 * The question asked when a route made for this ride leaves it and serves nowhere else: « Garder
 * ce parcours dans la banque » or « Le supprimer » (docs/LEDGER_*.md WEB-250). A route of the
 * library is simply detached. One request, `GET …/usages`, at the moment of the removal and for
 * that route only — never one per row. A route read as used elsewhere, or one the reader could not
 * delete, or an unreadable answer, asks nothing: the route stays in the library.
 */
export function useSheetRouteRelease({
  teamSlug,
  groupSlugs,
  currentRideSlug,
  creation,
}: {
  teamSlug: string
  groupSlugs: (string | undefined)[]
  currentRideSlug?: string
  creation: SheetRouteCreation
}): { dialog: ReactNode; askAbout: (slugs: (string | undefined)[]) => Promise<void> } {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const deleteRoute = useDeleteRoute()
  const previous = useRef(groupSlugs)
  // What the asynchronous check reads when it lands: the ride as it is then, not as it was
  const latest = useRef({ groupSlugs, creation })
  latest.current = { groupSlugs, creation }
  const [queue, setQueue] = useState<string[]>([])
  // The deletion of a draft waits for the answers to its questions
  const waiting = useRef<{ slugs: Set<string>; done: () => void } | null>(null)

  const key = [...groupSlugs]
    .filter((s): s is string => !!s)
    .sort()
    .join(',')
  useEffect(() => {
    const released = releasedSlugs(previous.current, latest.current.groupSlugs)
    previous.current = latest.current.groupSlugs
    for (const slug of released) {
      if (!latest.current.creation.createdHere.get(slug)?.canDelete) continue
      void queryClient
        .fetchQuery(
          getGetRouteUsagesQueryOptions(teamSlug, slug, {
            query: { staleTime: 0, meta: { [CLIENT_ONLY_QUERY]: true } },
            request: { skipErrorToast: true },
          })
        )
        .then((answer) => {
          if (otherUsages(answer.usages, currentRideSlug).length > 0) return
          if (latest.current.groupSlugs.includes(slug)) return
          setQueue((q) => (q.includes(slug) ? q : [...q, slug]))
        })
        .catch(() => {
          // Unreadable: nothing is asked, the route stays in the library
        })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the slugs' key stands for `groupSlugs`
  }, [key])

  const current = queue[0]
  const name = current ? (creation.createdHere.get(current)?.name ?? current) : ''
  // By slug, not « the first »: a close during the deletion must not drop the next question
  const next = (slug: string) => {
    setQueue((q) => q.filter((s) => s !== slug))
    const wait = waiting.current
    if (wait?.slugs.delete(slug) && wait.slugs.size === 0) {
      waiting.current = null
      wait.done()
    }
  }

  /**
   * The question for every route made for this ride that still serves it and nowhere else, when
   * the ride is deleted (a draft): resolves once each is answered, at once when none is asked.
   */
  const askAbout = async (slugs: (string | undefined)[]): Promise<void> => {
    const candidates = [...new Set(slugs)].filter(
      (slug): slug is string => !!slug && !!latest.current.creation.createdHere.get(slug)?.canDelete
    )
    const asked = await Promise.all(
      candidates.map((slug) =>
        queryClient
          .fetchQuery(
            getGetRouteUsagesQueryOptions(teamSlug, slug, {
              query: { staleTime: 0, meta: { [CLIENT_ONLY_QUERY]: true } },
              request: { skipErrorToast: true },
            })
          )
          .then((answer) => (otherUsages(answer.usages, currentRideSlug).length > 0 ? null : slug))
          // Unreadable: nothing is asked, the route stays in the library
          .catch(() => null)
      )
    )
    const toAsk = asked.filter((slug): slug is string => slug !== null)
    if (toAsk.length === 0) return
    await new Promise<void>((resolve) => {
      waiting.current = { slugs: new Set(toAsk), done: resolve }
      setQueue((q) => [...q, ...toAsk.filter((slug) => !q.includes(slug))])
    })
  }

  return {
    askAbout,
    dialog: (
      <ConfirmDialog
        isOpen={current !== undefined}
        variant="danger"
        title={t('rides.sheet.release.title')}
        message={t('rides.sheet.release.message', { name })}
        confirmText={t('rides.sheet.release.delete')}
        cancelText={t('rides.sheet.release.keep')}
        isLoading={deleteRoute.isPending}
        onClose={() => {
          // Escape and the backdrop must not answer a deletion under way
          if (!current || deleteRoute.isPending) return
          creation.forget(current)
          next(current)
        }}
        onConfirm={() => {
          if (!current) return
          const slug = current
          deleteRoute.mutateAsync({ teamSlug, routeSlug: slug }).then(
            () => {
              invalidateRouteQueries(queryClient, teamSlug, slug)
              notifications.show({
                message: t('rides.sheet.release.deleted', { name }),
                color: 'green',
              })
              creation.forget(slug)
              next(slug)
            },
            () => {
              // Refused or failed (announced): the route stays in the library
              creation.forget(slug)
              next(slug)
            }
          )
        }}
      />
    ),
  }
}
