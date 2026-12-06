import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { RouteInUseDetails, RouteInUseUsageDto } from '@/api/dto'
import { PublicationType } from '@/api/dto'
import { RefusalDialog } from '@/components/visibility/RefusalDialog'
import { paths } from '@/config/paths'
import { routeInUseOf } from './routeInUse'

export interface RouteInUseRefusalHandler {
  /** Takes a failed call: a `ROUTE_IN_USE` refusal opens the dialog and returns true. */
  offer: (error: unknown) => boolean
  /** The dialog, to render once in the page. */
  dialog: ReactNode
}

/**
 * The permanent deletion of a route refused because rides, trips or stages still use it (deleted
 * ones included): the counts, and, for who may read the trash, a link to each of them.
 */
export function useRouteInUseRefusal(teamSlug: string): RouteInUseRefusalHandler {
  const { t } = useTranslation()
  const [details, setDetails] = useState<RouteInUseDetails | null>(null)

  const offer = (error: unknown) => {
    const found = routeInUseOf(error)
    if (!found) return false
    setDetails(found)
    return true
  }

  const label = (usage: RouteInUseUsageDto) => {
    const base = usage.stageName
      ? t('routes.purgeBlocked.stage', { trip: usage.name, stage: usage.stageName })
      : usage.name
    return usage.deleted ? `${base} (${t('routes.purgeBlocked.deleted')})` : base
  }

  const counts = details
    ? [
        details.rides > 0 && t('routes.purgeBlocked.rides', { count: details.rides }),
        details.trips > 0 && t('routes.purgeBlocked.trips', { count: details.trips }),
        details.stages > 0 && t('routes.purgeBlocked.stages', { count: details.stages }),
      ]
        .filter(Boolean)
        .join(', ')
    : ''

  const links = (details?.usages ?? []).map((usage, index) => ({
    key: `${usage.type}-${usage.slug}-${usage.stageName ?? ''}-${index}`,
    label: label(usage),
    to:
      usage.type === PublicationType.TRIP
        ? paths.trip(teamSlug, usage.slug)
        : paths.ride(teamSlug, usage.slug),
  }))
  // The dialog lists links only: the mark of a cut list goes with the counts
  const more = details?.truncated ? ` ${t('routes.purgeBlocked.truncated')}` : ''

  return {
    offer,
    dialog: (
      <RefusalDialog
        opened={!!details}
        onClose={() => setDetails(null)}
        title={t('routes.purgeBlocked.title')}
        message={`${t('routes.purgeBlocked.message')} ${counts}${more}`.trim()}
        links={links}
        testId="route-purge-blocked"
      />
    ),
  }
}
