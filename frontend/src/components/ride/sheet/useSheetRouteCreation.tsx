import { useRef, useState, type ReactNode } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  SurfaceType as SurfaceTypes,
  type RideRequest,
  type RouteDetailDto,
  type RouteDto,
  type RouteLineageRequest,
  type RouteRequest,
  type RouteTakeOverRequest,
  type SurfaceType,
  type TeamDetailDto,
} from '@/api/dto'
import { useCreateRoute, useDuplicateRoute } from '@/api/endpoints/routes/routes'
import { defaultMedia } from '@/lib/apiUtils'
import { invalidatePlannerQuota } from '@/lib/plannerQuota'
import type { PlannerTrackPayload } from '@/lib/plannerSubmit'
import { practiceSurfaceType } from '@/lib/practice'
import { decode2 } from '@/lib/polyline'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import { usePlannerQuotaRefusal } from '../../planner/usePlannerQuotaRefusal'
import type { RouteTarget } from '../form/rideFormTypes'
import { useGpxRouteImport } from '../routeMenu/useGpxRouteImport'
import {
  plannerSaveCost,
  sheetRouteName,
  sheetRouteVisibility,
  targetPractice,
  type SaveCost,
} from './sheetRoutes'

/** What the creation may tell the server about the new route's filiation (creation only, ledger API-246). */
export interface CreationExtra {
  lineage?: RouteLineageRequest
  takeOverVariants?: RouteTakeOverRequest
}

/** A route made here and given to a group, as the creation's answer told it. */
interface MadeHere {
  id: string
  name: string
  canDelete: boolean
}

export interface SheetRouteCreation {
  /** Creates from a polyline (generator, variant, realignment) and gives the route to the target. */
  fromPolyline(
    target: RouteTarget,
    polyline: string,
    surfaceType: SurfaceType,
    extra?: CreationExtra
  ): Promise<RouteDto | undefined>
  /** Creates from the planner (a drawn track) and gives the route to the target. */
  fromPlanner(
    target: RouteTarget,
    payload: PlannerTrackPayload,
    surfaceType: SurfaceType
  ): Promise<RouteDto | undefined>
  /**
   * A copy of `sourceSlug` (`POST …/duplicate`: track, planner state, route points and media kept,
   * not counted in the quota), named and made visible as a route made by the sheet — never the
   * source's `PUBLIC` — and given to the target as a creation (docs/LEDGER_*.md WEB-260). Undefined when it failed or went to nobody.
   */
  fromCopy(target: RouteTarget, sourceSlug: string): Promise<RouteDto | undefined>
  /** Opens the file dialog for the target: run it in the click, nothing awaited before. */
  importGpx(target: RouteTarget): void
  /** The surface a route made for this target is given: its practice's, else `fallback`, else road. */
  surfaceFor(target: RouteTarget, fallback?: SurfaceType): SurfaceType
  /** A creation or an import is under way: the groups' indices must not move. */
  pending: RouteTarget | null
  /**
   * Made for this ride: made here and given to a group, or told so by the server
   * (`createdForRideId`, read from the bulk) — and not answered yet.
   */
  isCreatedHere(slug: string): boolean
  /** Made for this ride (here, or `createdForRideId`), whether or not its question was answered. */
  isMadeForRide(slug: string): boolean
  /** The creator may delete it: the question at its removal offers « Le supprimer » only then. */
  canDelete(slug: string): boolean
  nameOf(slug: string): string | undefined
  /** The routes made here that the server has not marked yet and that `groups` name: they go with the save. */
  unsentFor(groups: ReadonlyArray<{ routeSlug?: string }>): string[]
  /** The save that carried `slugs` landed: the server marked them. */
  settle(slugs: readonly string[]): void
  /** The question about this route was answered: it is not asked again while the sheet stays open. */
  answered(slug: string): void
  cost: SaveCost
  /** The file input and the quota dialog, to render once. */
  overlays: ReactNode
}

/**
 * Every way to make a route from the ride sheet without a route form (docs/LEDGER_*.md WEB-250): the
 * route is created at once, named « {sortie} – {groupes} », its visibility aligned on the ride's
 * (never public), its surface from the groups' practice, and given to the groups. The geometry
 * always goes as points or planner state — never a GPX made here, which the quota does not count.
 * What was made for the ride goes to the server with the ride's save (`RideRequest.createdRouteSlugs`):
 * it reads back as `createdForRideId`, so nothing is remembered in the tab (ledger `API-246`). The
 * refs here only cover the time between the creation and the save that carries it.
 */
export function useSheetRouteCreation({
  form,
  team,
  label,
  dateLabel,
  rideId,
  known,
}: {
  form: UseFormReturnType<RideRequest>
  team: TeamDetailDto
  label: (index: number) => string
  dateLabel: string
  /** The ride, once it exists: a route is « made for this ride » when its `createdForRideId` is this id. */
  rideId?: string
  /** The bulk rows seen while the sheet was open, by slug. */
  known: (slug: string) => RouteDetailDto | undefined
}): SheetRouteCreation {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const createRoute = useCreateRoute()
  const duplicateRoute = useDuplicateRoute()
  const refusal = usePlannerQuotaRefusal(team.slug, team.role === 'ADMIN' || isPlatformAdmin)
  const [creating, setCreating] = useState<RouteTarget | null>(null)
  // Made here and given to a group; not yet marked by the server; the question already answered
  const made = useRef(new Map<string, MadeHere>())
  const unsent = useRef(new Set<string>())
  const answeredRef = useRef(new Set<string>())
  const importBaseline = useRef<Array<string | undefined>>([])
  // `creating` is state, seen one render late: two clicks in a row must not both create
  const creatingNow = useRef(false)

  const groupsOf = (target: RouteTarget) => target.indices.map(label)
  const surfaceFor = (target: RouteTarget, fallback?: SurfaceType): SurfaceType => {
    const practice = targetPractice(form.getValues().groups, target)
    return practice ? practiceSurfaceType(practice) : (fallback ?? SurfaceTypes.ROAD)
  }
  const nameFor = (target: RouteTarget) =>
    sheetRouteName({
      rideName: form.getValues().name ?? '',
      groupNames: groupsOf(target),
      dateLabel,
      language: i18n.language,
      t,
    })
  const visibility = () =>
    sheetRouteVisibility(
      form.getValues().visibility,
      team.allowedContentVisibilities.route,
      team.defaultContentVisibility
    )

  /**
   * Gives the route to the groups whose route is still the one they had when the gesture began;
   * false when none had.
   */
  const give = (
    target: RouteTarget,
    baseline: ReadonlyArray<string | undefined>,
    route: RouteDto
  ): boolean => {
    const current = form.getValues().groups
    const given = target.indices.filter((index, position) => {
      const unchanged = current[index]?.routeSlug === baseline[position]
      if (unchanged) form.setFieldValue(`groups.${index}.routeSlug`, route.slug)
      return unchanged
    })
    if (given.length === 0) {
      // The groups changed meanwhile: the route is in the library, given to nobody
      notifications.show({
        message: t('rides.sheet.createdUnused', { name: route.name }),
        color: 'green',
      })
      return false
    }
    made.current.set(route.slug, {
      id: route.id,
      name: route.name,
      canDelete: !!route.permissions?.canDelete,
    })
    unsent.current.add(route.slug)
    answeredRef.current.delete(route.slug)
    notifications.show({
      message: t('rides.sheet.created', {
        name: route.name,
        groups: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
          given.map(label)
        ),
      }),
      color: 'green',
    })
    return true
  }

  const copy = async (target: RouteTarget, sourceSlug: string): Promise<RouteDto | undefined> => {
    if (creatingNow.current || gpxImport.importing) return undefined
    creatingNow.current = true
    const baseline = target.indices.map((i) => form.getValues().groups[i]?.routeSlug)
    setCreating(target)
    try {
      const route = await duplicateRoute.mutateAsync({
        teamSlug: team.slug,
        routeSlug: sourceSlug,
        // The sheet's visibility, never the source's PUBLIC (docs/LEDGER_*.md WEB-260)
        data: { name: nameFor(target), visibility: visibility() },
      })
      invalidateRouteQueries(queryClient, team.slug)
      return give(target, baseline, route) ? route : undefined
    } catch {
      // Announced by the API's toast: the sheet stays as it was
      return undefined
    } finally {
      creatingNow.current = false
      setCreating(null)
    }
  }

  const create = async (
    target: RouteTarget,
    surfaceType: SurfaceType,
    track: Pick<RouteRequest, 'points' | 'plannerState' | 'waypoints'>,
    gpxFile: File | undefined,
    counted: boolean,
    extra?: CreationExtra
  ): Promise<RouteDto | undefined> => {
    if (creatingNow.current || gpxImport.importing) return undefined
    creatingNow.current = true
    const baseline = target.indices.map((i) => form.getValues().groups[i]?.routeSlug)
    setCreating(target)
    try {
      const route = await createRoute.mutateAsync({
        teamSlug: team.slug,
        data: {
          route: {
            name: nameFor(target),
            media: defaultMedia(),
            surfaceType,
            visibility: visibility(),
            excludedFromGenerator: false,
            ...track,
            ...extra,
          },
          gpxFile,
        },
      })
      invalidateRouteQueries(queryClient, team.slug)
      if (counted) invalidatePlannerQuota(queryClient, team.slug)
      give(target, baseline, route)
      return route
    } catch (error) {
      // PLANNER_QUOTA_REACHED has no toast: the dialog says it; any other error was announced
      refusal.offer(error)
      return undefined
    } finally {
      creatingNow.current = false
      setCreating(null)
    }
  }

  const gpxImport = useGpxRouteImport<RouteTarget>({
    team,
    fields: (target) => ({
      name: nameFor(target),
      visibility: visibility(),
      surfaceType: surfaceFor(target),
    }),
    onImported: (target, route) => give(target, importBaseline.current, route),
  })

  return {
    fromPolyline: (target, polyline, surfaceType, extra) =>
      create(
        target,
        surfaceType,
        { points: decode2(polyline).map(([lng, lat]) => ({ lat, lng })) },
        undefined,
        true,
        extra
      ),
    fromPlanner: (target, payload, surfaceType) =>
      create(
        target,
        surfaceType,
        {
          points: payload.points,
          plannerState: payload.plannerState,
          waypoints: payload.waypoints,
        },
        payload.file,
        !payload.file
      ),
    fromCopy: copy,
    importGpx: (target) => {
      importBaseline.current = target.indices.map((i) => form.getValues().groups[i]?.routeSlug)
      gpxImport.open(target, surfaceFor(target))
    },
    surfaceFor,
    pending: creating ?? gpxImport.importing,
    isCreatedHere: (slug) =>
      !answeredRef.current.has(slug) &&
      (made.current.has(slug) ||
        (rideId !== undefined && known(slug)?.createdForRideId === rideId)),
    isMadeForRide: (slug) =>
      made.current.has(slug) || (rideId !== undefined && known(slug)?.createdForRideId === rideId),
    canDelete: (slug) => made.current.get(slug)?.canDelete ?? !!known(slug)?.permissions?.canDelete,
    nameOf: (slug) => made.current.get(slug)?.name ?? known(slug)?.name,
    unsentFor: (groups) => {
      const named = new Set(groups.map((g) => g.routeSlug))
      return [...unsent.current].filter((slug) => named.has(slug))
    },
    settle: (slugs) => slugs.forEach((slug) => unsent.current.delete(slug)),
    answered: (slug) => {
      answeredRef.current.add(slug)
    },
    cost: plannerSaveCost(team.plannerQuota, isPlatformAdmin),
    overlays: (
      <>
        {gpxImport.input}
        {refusal.modal}
      </>
    ),
  }
}
