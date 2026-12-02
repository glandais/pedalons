import type { TFunction } from 'i18next'
import type { GroupRequest } from '@/api/dto'
import type { RouteMenuSource } from '../routeMenu/RideRouteMenu'
import type { RouteTarget } from './rideFormTypes'

type GroupRoutes = ReadonlyArray<Pick<GroupRequest, 'routeSlug'>>

/** The name a group is shown under in the form: its own, else « Groupe n ». */
export function rideGroupName(
  groups: ReadonlyArray<Pick<GroupRequest, 'name'>>,
  index: number,
  t: TFunction
): string {
  return groups[index]?.name || t('rides.create.form.groups.defaultName', { number: index + 1 })
}

/** The groups outside the target with a route of their own, for « Même parcours que » and « Dérivé de ». */
export function ownRouteSources(
  groups: GroupRoutes,
  exclude: readonly number[],
  routesBySlug: ReadonlyMap<string, { distance?: number }>,
  label: (index: number) => string
): RouteMenuSource[] {
  return groups.flatMap((g, j) =>
    !exclude.includes(j) && g.routeSlug
      ? [
          {
            key: String(j),
            label: label(j),
            routeSlug: g.routeSlug,
            distanceM: routesBySlug.get(g.routeSlug)?.distance,
          },
        ]
      : []
  )
}

export function sameAsSources(
  groups: GroupRoutes,
  target: RouteTarget,
  routesBySlug: ReadonlyMap<string, { distance?: number }>,
  label: (index: number) => string,
  language: string
): RouteMenuSource[] {
  const own = groups[target.indices[0]]?.routeSlug
  const sources = ownRouteSources(groups, target.indices, routesBySlug, label)
  // One line per route: the groups riding the same one are named together
  // (« Groupe B et Groupe C »), under the first one's key (docs/LEDGER_*.md WEB-241).
  const byRoute = new Map<string, { first: RouteMenuSource; labels: string[] }>()
  for (const source of sources) {
    if (source.routeSlug === own) continue
    const entry = byRoute.get(source.routeSlug)
    if (entry) entry.labels.push(source.label)
    else byRoute.set(source.routeSlug, { first: source, labels: [source.label] })
  }
  const names = new Intl.ListFormat(language, { type: 'conjunction' })
  return [...byRoute.values()].map(({ first, labels }) => ({
    ...first,
    label: names.format(labels),
  }))
}

export function deriveSources(
  groups: GroupRoutes,
  target: RouteTarget,
  routesBySlug: ReadonlyMap<string, { distance?: number }>,
  label: (index: number) => string
): RouteMenuSource[] {
  const seen = new Set<string>()
  return ownRouteSources(groups, target.indices, routesBySlug, label).filter((source) => {
    if (seen.has(source.routeSlug)) return false
    seen.add(source.routeSlug)
    return true
  })
}

export function sameTarget(a: RouteTarget, b: RouteTarget): boolean {
  return a.indices.length === b.indices.length && a.indices.every((v, i) => v === b.indices[i])
}
