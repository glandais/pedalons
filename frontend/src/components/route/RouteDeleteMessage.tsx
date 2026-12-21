import { useTranslation } from 'react-i18next'
import { Text } from '@mantine/core'
import { useGetRouteUsages } from '@/api/endpoints/routes/routes'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'

/**
 * « N sorties ou voyages que vous ne voyez pas utilisent aussi ce parcours » — the number only, never
 * a name (docs/LEDGER_*.md API-250). Nothing when the count is absent or zero; deleting stays possible.
 */
export function RouteHiddenUsagesNote({ count }: { count?: number }) {
  const { t } = useTranslation()
  if (!count) return null
  return (
    <Text size="sm" mt="xs" data-testid="route-hidden-usages">
      {t('routes.detail.deleteConfirm.hidden', { count })}
    </Text>
  )
}

/**
 * The body of a route's « Supprimer » confirmation: the usual sentence, then the warning about the
 * rides and trips the person cannot see. Mounted only while the dialog is open, so the usages are
 * read at the moment of the question and never per card of a list.
 */
export function RouteDeleteMessage({
  teamSlug,
  routeSlug,
  message,
}: {
  teamSlug: string
  routeSlug: string
  message: string
}) {
  const { data } = useGetRouteUsages(teamSlug, routeSlug, {
    query: {
      staleTime: 0,
      enabled: !!teamSlug && !!routeSlug,
      // Asked by a click, on a list too: no hole in a route's `prefetch()`
      meta: { [CLIENT_ONLY_QUERY]: true },
    },
    request: { skipErrorToast: true },
  })
  return (
    <>
      {message}
      <RouteHiddenUsagesNote count={data?.hiddenCount} />
    </>
  )
}
