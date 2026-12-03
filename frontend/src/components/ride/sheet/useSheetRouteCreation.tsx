import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  SurfaceType as SurfaceTypes,
  type RideRequest,
  type RouteDto,
  type RouteRequest,
  type SurfaceType,
  type TeamDetailDto,
} from '@/api/dto'
import { useCreateRoute } from '@/api/endpoints/routes/routes'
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
import { relinkChildren } from './sheetFinish'
import { loadCreatedHere, saveCreatedHere } from './sheetMemory'
import {
  plannerSaveCost,
  sheetRouteName,
  sheetRouteVisibility,
  targetPractice,
  type SaveCost,
} from './sheetRoutes'

/** Where a variant comes from, kept while the sheet is open (nothing stores it, ledger WEB-250). */
export interface Lineage {
  parentSlug: string
  parentName: string
  /** Metres the variant shares with its parent, exact: `keptShare × originalDistanceM`. */
  sharedM: number
}

export interface CreatedHere {
  name: string
  /** The creator may delete it: the question at its removal offers « Le supprimer » only then. */
  canDelete: boolean
}

export interface SheetRouteCreation {
  /** Creates from a polyline (generator, variant, realignment) and gives the route to the target. */
  fromPolyline(
    target: RouteTarget,
    polyline: string,
    surfaceType: SurfaceType,
    lineage?: Lineage
  ): Promise<RouteDto | undefined>
  /** Creates from the planner (a drawn track) and gives the route to the target. */
  fromPlanner(
    target: RouteTarget,
    payload: PlannerTrackPayload,
    surfaceType: SurfaceType
  ): Promise<RouteDto | undefined>
  /** Opens the file dialog for the target: run it in the click, nothing awaited before. */
  importGpx(target: RouteTarget): void
  /** The surface a route made for this target is given: its practice's, else `fallback`, else road. */
  surfaceFor(target: RouteTarget, fallback?: SurfaceType): SurfaceType
  /** A creation or an import is under way: the groups' indices must not move. */
  pending: RouteTarget | null
  createdHere: ReadonlyMap<string, CreatedHere>
  lineage: ReadonlyMap<string, Lineage>
  forget(slug: string): void
  /** The variants of `fromSlug` become variants of `toSlug`, its realigned copy (docs/LEDGER_*.md WEB-251). */
  relink(fromSlug: string, toSlug: string, toName: string, keptM: number): void
  cost: SaveCost
  /** The file input and the quota dialog, to render once. */
  overlays: ReactNode
}

/**
 * Every way to make a route from the ride sheet without a route form (docs/LEDGER_*.md WEB-250): the
 * route is created at once, named « {sortie} – {groupes} », its visibility aligned on the ride's
 * (never public), its surface from the groups' practice, and given to the groups. The geometry
 * always goes as points or planner state — never a GPX made here, which the quota does not count.
 * What was made for the ride is remembered in the tab (`sheetMemory`): it is « created for this ride »
 * until the tab is closed (the API does not say so, backend gap kept in the ledger).
 */
export function useSheetRouteCreation({
  form,
  team,
  label,
  dateLabel,
  rideId,
}: {
  form: UseFormReturnType<RideRequest>
  team: TeamDetailDto
  label: (index: number) => string
  dateLabel: string
  /** The ride, once it exists: what was made for it is kept in the tab under its id (`sheetMemory`). */
  rideId?: string
}): SheetRouteCreation {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const createRoute = useCreateRoute()
  const refusal = usePlannerQuotaRefusal(team.slug, team.role === 'ADMIN' || isPlatformAdmin)
  const [creating, setCreating] = useState<RouteTarget | null>(null)
  const [createdHere, setCreatedHere] = useState<ReadonlyMap<string, CreatedHere>>(() =>
    loadCreatedHere(rideId)
  )
  useEffect(() => {
    saveCreatedHere(rideId, createdHere)
  }, [rideId, createdHere])
  const [lineage, setLineage] = useState<ReadonlyMap<string, Lineage>>(new Map())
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

  /** Gives the route to the groups whose route is still the one they had when the gesture began. */
  const give = (
    target: RouteTarget,
    baseline: ReadonlyArray<string | undefined>,
    route: RouteDto,
    lineageOf?: Lineage
  ) => {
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
      return
    }
    setCreatedHere((map) =>
      new Map(map).set(route.slug, {
        name: route.name,
        canDelete: !!route.permissions?.canDelete,
      })
    )
    if (lineageOf) setLineage((map) => new Map(map).set(route.slug, lineageOf))
    notifications.show({
      message: t('rides.sheet.created', {
        name: route.name,
        groups: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
          given.map(label)
        ),
      }),
      color: 'green',
    })
  }

  const create = async (
    target: RouteTarget,
    surfaceType: SurfaceType,
    track: Pick<RouteRequest, 'points' | 'plannerState' | 'waypoints'>,
    gpxFile: File | undefined,
    counted: boolean,
    lineageOf?: Lineage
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
          },
          gpxFile,
        },
      })
      invalidateRouteQueries(queryClient, team.slug)
      if (counted) invalidatePlannerQuota(queryClient, team.slug)
      give(target, baseline, route, lineageOf)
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
    fromPolyline: (target, polyline, surfaceType, lineageOf) =>
      create(
        target,
        surfaceType,
        { points: decode2(polyline).map(([lng, lat]) => ({ lat, lng })) },
        undefined,
        true,
        lineageOf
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
    importGpx: (target) => {
      importBaseline.current = target.indices.map((i) => form.getValues().groups[i]?.routeSlug)
      gpxImport.open(target, surfaceFor(target))
    },
    surfaceFor,
    pending: creating ?? gpxImport.importing,
    createdHere,
    lineage,
    forget: (slug) => {
      setCreatedHere((map) => {
        const next = new Map(map)
        next.delete(slug)
        return next
      })
      setLineage((map) => {
        const next = new Map(map)
        next.delete(slug)
        return next
      })
    },
    relink: (fromSlug, toSlug, toName, keptM) => {
      // The copy given to no group (the groups changed meanwhile) takes no variant over
      if (!form.getValues().groups.some((g) => g.routeSlug === toSlug)) return
      setLineage((map) => relinkChildren(map, fromSlug, toSlug, toName, keptM))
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
