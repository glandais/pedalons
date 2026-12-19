import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  SurfaceType as SurfaceTypes,
  type RouteDto,
  type RouteLineageRequest,
  type RouteRequest,
  type RouteTakeOverRequest,
  type Practice,
  type SurfaceType,
  type TeamDetailDto,
  type Visibility,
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
import type { RouteTarget } from '../../ride/form/rideFormTypes'
import { useGpxRouteImport } from '../../ride/routeMenu/useGpxRouteImport'
import { plannerSaveCost, type SaveCost } from '../../ride/sheet/sheetRoutes'
import type { RouteHost } from './routeHost'

/** What the creation may tell the server about the new route's filiation (creation only, ledger API-246). */
export interface CreationExtra {
  lineage?: RouteLineageRequest
  takeOverVariants?: RouteTakeOverRequest
}

/** A route made here and given to a slot, as the creation's answer told it. */
interface MadeHere {
  id: string
  name: string
  canDelete: boolean
}

type Baseline = ReadonlyArray<string | undefined>

export interface RouteCreation {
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
  /** A creation or an import is under way: the slots' indices must not move. */
  pending: RouteTarget | null
  /**
   * Made for the entity being edited: made here and given to a slot, or told so by the server
   * (`createdForRideId`, read from the bulk) — and not answered yet.
   */
  isCreatedHere(slug: string): boolean
  /** Made for the entity being edited, here or before, whether or not its question was answered. */
  isMadeForHost(slug: string): boolean
  /** The creator may delete it: the question at its removal offers « Le supprimer » only then. */
  canDelete(slug: string): boolean
  nameOf(slug: string): string | undefined
  /** The routes made here that the server has not marked yet and that `slots` name: they go with the save. */
  unsentFor(slots: ReadonlyArray<{ routeSlug?: string }>): string[]
  /** Every route made here that no save has carried, named by the form or not: the server knows none. */
  neverSent(): string[]
  /** The save that carried `slugs` landed: the server marked them. */
  settle(slugs: readonly string[]): void
  /** The question about this route was answered: it is not asked again while the sheet stays open. */
  answered(slug: string): void
  cost: SaveCost
  /** The file input and the quota dialog, to render once. */
  overlays: ReactNode
}

/** What the creation asks of the form it makes routes for: the slots a route can be given to. */
export interface RouteSlots {
  /** The route a slot has now, read live; `null` when the slot is gone (a stage removed meanwhile). */
  slugAt(index: number): string | undefined | null
  setSlug(index: number, slug: string): void
  label(index: number): string
  /** The practice the target's slots share, when they have one. */
  practiceOf(target: RouteTarget): Practice | undefined
  /** The name of a route made for this target: the form's title and the target's. */
  nameFor(target: RouteTarget): string
  /** The visibility of a route made here, aligned on the form's: never public. */
  visibility(): Visibility
}

/**
 * Every way to make a route from a sheet without a route form (docs/LEDGER_*.md WEB-250, WEB-362): the
 * route is created at once, named and made visible by the form it is for (`RouteSlots`), its surface
 * from the target's practice, and given to the target. The geometry always goes as points or planner
 * state — never a GPX made here, which the quota does not count. What was made here goes to the
 * server with the form's save, which marks it (`isMarked`, ledgers `API-246`, `API-301`): nothing is
 * remembered in the tab. The refs here only cover the time between the creation and the save that
 * carries it.
 */
export function useRouteCreation({
  team,
  host,
  slots,
  isMarked,
  known,
}: {
  team: TeamDetailDto
  host: RouteHost
  slots: RouteSlots
  /** The server tells this route was made for the entity being edited. */
  isMarked: (slug: string) => boolean
  /** The routes seen while the sheet was open, by slug. */
  known: (slug: string) => Pick<RouteDto, 'name' | 'permissions'> | undefined
}): RouteCreation {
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
  const importBaseline = useRef<Baseline>([])
  // `creating` is state, seen one render late: two clicks in a row must not both create
  const creatingNow = useRef(false)

  const surfaceFor = (target: RouteTarget, fallback?: SurfaceType): SurfaceType => {
    const practice = slots.practiceOf(target)
    return practice ? practiceSurfaceType(practice) : (fallback ?? SurfaceTypes.ROAD)
  }
  const { nameFor, visibility } = slots
  // `null` (a slot gone) is never a baseline: a slot removed meanwhile then always reads as changed
  const baselineOf = (target: RouteTarget): Baseline =>
    target.indices.map((index) => slots.slugAt(index) ?? undefined)

  /**
   * Gives the route to the slots whose route is still the one they had when the gesture began;
   * false when none had.
   */
  const give = (target: RouteTarget, baseline: Baseline, route: RouteDto): boolean => {
    // Told before any is written: the slots are compared as they were, not as they become
    const unchanged = target.indices.map((index, at) => slots.slugAt(index) === baseline[at])
    const given = target.indices.filter((_, at) => unchanged[at])
    given.forEach((index) => slots.setSlug(index, route.slug))
    if (given.length === 0) {
      // The slots changed meanwhile: the route is in the library, given to nobody
      notifications.show({
        message: t(
          host === 'stage' ? 'trips.sheet.route.createdUnused' : 'rides.sheet.createdUnused',
          { name: route.name }
        ),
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
          given.map(slots.label)
        ),
      }),
      color: 'green',
    })
    return true
  }

  const copy = async (target: RouteTarget, sourceSlug: string): Promise<RouteDto | undefined> => {
    if (creatingNow.current || gpxImport.importing) return undefined
    creatingNow.current = true
    const baseline = baselineOf(target)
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
    const baseline = baselineOf(target)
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
      importBaseline.current = baselineOf(target)
      gpxImport.open(target, surfaceFor(target))
    },
    surfaceFor,
    pending: creating ?? gpxImport.importing,
    isCreatedHere: (slug) =>
      !answeredRef.current.has(slug) && (made.current.has(slug) || isMarked(slug)),
    isMadeForHost: (slug) => made.current.has(slug) || isMarked(slug),
    canDelete: (slug) => made.current.get(slug)?.canDelete ?? !!known(slug)?.permissions?.canDelete,
    nameOf: (slug) => made.current.get(slug)?.name ?? known(slug)?.name,
    unsentFor: (naming) => {
      const named = new Set(naming.map((slot) => slot.routeSlug))
      return [...unsent.current].filter((slug) => named.has(slug))
    },
    neverSent: () => [...unsent.current],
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
