import type { RideDto, RideGroupDto, RouteDetailDto } from '@/api/dto'
import { climbRefs, type ClimbRef } from '@/lib/climbSections'
import { groupsRegisteredFirst } from './rideGroupData'
import { routeItemId } from './rideMapRoutes'

/**
 * One column of a ride's « Cols et montées » on « Tous » (ledger WEB-340): a route, with the group or
 * groups that ride it — or a group without a route, alone.
 */
export interface RideClimbColumn {
  /** `routeItemId(slug)`, or `group-${id}` for a group without a route. */
  key: string
  routeSlug?: string
  route?: RouteDetailDto
  /** In the bar's order. */
  groups: RideGroupDto[]
  /** The group a click opens: the first, which is the reader's when they ride this route. */
  target: RideGroupDto
  /** `climbRefs` of the route, the numbering of the group's own page; empty without route or climb. */
  refs: ClimbRef[]
}

/**
 * The columns, in the bar's order (the reader's group first). A route whose lot did not load is
 * left out rather than drawn empty, which would say « Aucune montée » wrongly.
 */
export function rideClimbColumns(
  ride: RideDto,
  routesBySlug: ReadonlyMap<string, RouteDetailDto>
): RideClimbColumn[] {
  const columns: RideClimbColumn[] = []
  const bySlug = new Map<string, RideClimbColumn>()
  for (const group of groupsRegisteredFirst(ride.groups ?? [], ride.registeredGroupId)) {
    const slug = group.routeSlug
    if (!slug) {
      columns.push({ key: `group-${group.id}`, groups: [group], target: group, refs: [] })
      continue
    }
    const known = bySlug.get(slug)
    if (known) {
      known.groups.push(group)
      continue
    }
    const route = routesBySlug.get(slug)
    if (!route) continue
    const column: RideClimbColumn = {
      key: routeItemId(slug),
      routeSlug: slug,
      route,
      groups: [group],
      target: group,
      refs: climbRefs(route.tracks),
    }
    bySlug.set(slug, column)
    columns.push(column)
  }
  return columns
}

export const columnsHaveClimbs = (columns: readonly RideClimbColumn[]) =>
  columns.some((c) => c.refs.length > 0)
