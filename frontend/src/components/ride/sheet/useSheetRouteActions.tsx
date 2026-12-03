import { useState, type ReactNode } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import {
  SurfaceType as SurfaceTypes,
  type CompassPoint,
  type GeoPoint,
  type Practice,
  type RideRequest,
  type RouteRetouchOfferDto,
  type SurfaceType,
  type TeamDetailDto,
  type WindDirection,
} from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { teamAccess } from '@/lib/teamAccess'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import type { GeneratedHandoff } from '@/lib/routeGenerator'
import { practiceGeneratorType, practiceRouterProfile } from '@/lib/practice'
import { formatDayMonth } from '@/utils/dateFormat'
import { EditRouteModal } from '../../route/EditRouteModal'
import { RouteGeneratorModal } from '../../routeGenerator/RouteGeneratorModal'
import { RouteDeriveModal } from '../../routeRetouch/RouteDeriveModal'
import type { RideFormDerived } from '../form/useRideFormDerived'
import type { RouteMenuSource, RouteTarget } from '../form/rideFormTypes'
import { sameAsSources } from '../form/rideRouteSources'
import type { GroupBlock } from './groupBlocks'
import { RouteChoicePanel } from './RouteChoicePanel'
import { SheetDrawModal } from './SheetDrawModal'
import { targetPractice, variantSources } from './sheetRoutes'
import { useSheetRouteCreation, type SheetRouteCreation } from './useSheetRouteCreation'
import { useSheetRouteRelease } from './useSheetRouteRelease'

/** What the choice panel is opened for. */
export type PanelIntent = 'add' | 'changeBlock' | 'splitGroup'

export interface PanelRequest {
  target: RouteTarget
  intent: PanelIntent
}

/** What the panel and the answers know of the ride they choose a route for. */
export interface SheetRouteContext {
  start?: GeoPoint
  end?: GeoPoint
  startName?: string
  endName?: string
  /** « 5 déc. »: the ride's day. */
  dateLabel: string
  /** The sector the wind is forecast to come from at departure. */
  wind?: WindDirection
  windSpeedText?: string
  canSortByLastUsed: boolean
  teamSlug: string
  /** Where the generator starts from, and the names of the places it cannot place. */
  weatherPoint?: GeoPoint
  unplaced: { start?: string; end?: string }
  /** The longest route of the ride, km: the generator's first distance. */
  longestKm?: number
}

export interface SheetTargetInfo {
  /** « Groupe A et Groupe B ». */
  subject: string
  practice: Practice | undefined
  /** The route of the target's first group. */
  routeSlug: string | undefined
}

export interface SheetRouteCore {
  team: TeamDetailDto
  setTargetRoute(target: RouteTarget, slug: string | undefined): void
  openPanel(target: RouteTarget, intent: PanelIntent): void
  /** The generator, over the panel, started from the ride and the given distance and direction. */
  openGenerator(target: RouteTarget, preset: { distanceKm?: number; bearing?: CompassPoint }): void
  openDraw(target: RouteTarget): void
  /** « Remplacer le tracé »: the route's own edit form, unchanged. */
  openEdit(slug: string): void
  openRealign(target: RouteTarget, slug: string, offer: RouteRetouchOfferDto): void
  sameAsFor(target: RouteTarget): RouteMenuSource[]
  variantSourcesFor(target: RouteTarget): RouteMenuSource[]
  targetInfo(target: RouteTarget): SheetTargetInfo
  routeInfo(slug: string): { name?: string; surfaceType?: SurfaceType; mark: string }
  context: SheetRouteContext
  creation: SheetRouteCreation
  /** A creation is under way: the groups' indices must not move. */
  busy: boolean
  /** The sentence under « Utiliser cette proposition »: what is created, and its cost in quota. */
  proposalHelp: string
  /** « Variante du parcours de Route 1, 61 km en commun », when the route is a variant made here. */
  lineageLabel(slug: string, blocks: GroupBlock[]): string | undefined
}

export interface SheetRouteActions extends SheetRouteCore {
  /** Panel, generator, planner, retouch and edit dialogs, the file input and the questions: render once. */
  overlays: ReactNode
}

/**
 * Every way to give a group, or a block of groups, a route in the ride sheet: one panel
 * (`RouteChoicePanel`), the answers in place of a group without a route, and the creation that
 * needs no route form (docs/LEDGER_*.md WEB-250). Replaces `useRideRouteActions` inside the sheet
 * only; the previous form keeps that one and its menu.
 */
export function useSheetRouteActions({
  form,
  team,
  teamSlug,
  derived,
  label,
  currentSlug,
}: {
  form: UseFormReturnType<RideRequest>
  team: TeamDetailDto
  teamSlug: string
  derived: RideFormDerived
  label: (index: number) => string
  /** The ride being edited: its own usages are not « elsewhere ». */
  currentSlug?: string
}): SheetRouteActions {
  const { i18n, t } = useTranslation()
  const units = useUnits()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const groups = form.values.groups
  const { routesBySlug, startPoint, endPoint, wind } = derived
  const language = i18n.language
  const dateLabel = derived.weatherAt
    ? formatDayMonth(derived.weatherAt, language, derived.rideZone)
    : ''

  const creation = useSheetRouteCreation({ form, team, label, dateLabel })
  const release = useSheetRouteRelease({
    teamSlug,
    groupSlugs: groups.map((g) => g.routeSlug),
    currentRideSlug: currentSlug,
    creation,
  })

  const [panel, setPanel] = useState<PanelRequest | null>(null)
  const [generator, setGenerator] = useState<{
    target: RouteTarget
    distanceKm?: number
    bearing?: CompassPoint
  } | null>(null)
  const [draw, setDraw] = useState<RouteTarget | null>(null)
  const [editingRoute, setEditingRoute] = useState<string | null>(null)
  const [editingGenerated, setEditingGenerated] = useState<GeneratedHandoff | undefined>()
  const [realign, setRealign] = useState<{
    target: RouteTarget
    routeSlug: string
    offer: RouteRetouchOfferDto
  } | null>(null)

  const names = new Intl.ListFormat(language, { type: 'conjunction' })
  const subjectOf = (target: RouteTarget) => names.format(target.indices.map(label))
  const targetInfo = (target: RouteTarget): SheetTargetInfo => ({
    subject: subjectOf(target),
    practice: targetPractice(groups, target),
    routeSlug: groups[target.indices[0]]?.routeSlug,
  })

  const weather = derived.weather
  const windSpeed =
    weather.kind === 'ready' ? weather.weather.departure.conditions?.wind.speed : undefined
  const longestM = Math.max(
    0,
    ...groups.map((g) => (g.routeSlug ? (routesBySlug.get(g.routeSlug)?.distance ?? 0) : 0))
  )
  const context: SheetRouteContext = {
    start: startPoint,
    end: endPoint,
    startName: derived.startPlaceName,
    endName: derived.endPlaceName,
    dateLabel,
    wind,
    windSpeedText: windSpeed !== undefined ? units.speed(windSpeed) : undefined,
    canSortByLastUsed: teamAccess(team, isPlatformAdmin).isOrganizer,
    teamSlug,
    weatherPoint: derived.weatherPoint,
    unplaced: { start: derived.unplacedStart, end: derived.unplacedEnd },
    longestKm: longestM > 0 ? longestM / 1000 : undefined,
  }

  const setTargetRoute = (target: RouteTarget, slug: string | undefined) => {
    for (const i of target.indices) form.setFieldValue(`groups.${i}.routeSlug`, slug)
  }

  const lineageLabel = (slug: string, blocks: GroupBlock[]): string | undefined => {
    const lineage = creation.lineage.get(slug)
    if (!lineage) return undefined
    const distance = units.distance(lineage.sharedM)
    const parentBlock = blocks.find((b) => b.routeSlug === lineage.parentSlug)
    return parentBlock
      ? t('rides.sheet.lineage.groups', {
          name: names.format(parentBlock.indices.map(label)),
          distance,
        })
      : t('rides.sheet.lineage.route', { route: lineage.parentName, distance })
  }

  const actions: SheetRouteCore = {
    team,
    setTargetRoute,
    openPanel: (target, intent) => setPanel({ target, intent }),
    openGenerator: (target, preset) => setGenerator({ target, ...preset }),
    openDraw: (target) => setDraw(target),
    openEdit: (slug) => setEditingRoute(slug),
    openRealign: (target, routeSlug, offer) => setRealign({ target, routeSlug, offer }),
    sameAsFor: (target) => sameAsSources(groups, target, routesBySlug, label, language),
    variantSourcesFor: (target) =>
      variantSources(groups, target, routesBySlug, label, targetPractice(groups, target)),
    targetInfo,
    routeInfo: (slug) => {
      const route = routesBySlug.get(slug)
      return { name: route?.name, surfaceType: route?.surfaceType, mark: `${route?.updatedAt}` }
    },
    context,
    creation,
    busy: creation.pending !== null,
    proposalHelp: [
      t('rides.sheet.answer.useProposalHelp'),
      creation.cost.kind === 'counted'
        ? t('rides.sheet.answer.cost', {
            limit: creation.cost.limit,
            remaining: creation.cost.remaining,
          })
        : undefined,
    ]
      .filter(Boolean)
      .join(' '),
    lineageLabel,
  }

  const drawTarget = draw
  const generatorPractice = generator ? targetPractice(groups, generator.target) : undefined
  const drawPractice = drawTarget ? targetPractice(groups, drawTarget) : undefined

  const overlays = (
    <>
      {panel && (
        <RouteChoicePanel
          request={panel}
          routes={actions}
          childOpen={generator !== null || drawTarget !== null}
          onClose={() => setPanel(null)}
        />
      )}

      {generator && (
        <RouteGeneratorModal
          opened
          onClose={() => setGenerator(null)}
          team={team}
          initialParams={{
            start: derived.weatherPoint,
            end: endPoint,
            type: generatorPractice ? practiceGeneratorType(generatorPractice) : undefined,
            distanceKm: generator.distanceKm,
            bearing: generator.bearing,
            unplaced: { start: derived.unplacedStart, end: derived.unplacedEnd },
          }}
          onUse={(candidate, type) => {
            const target = generator.target
            setGenerator(null)
            setPanel(null)
            void creation.fromPolyline(
              target,
              candidate.polyline,
              creation.surfaceFor(target, SurfaceTypes[type])
            )
          }}
        />
      )}

      {drawTarget && (
        <SheetDrawModal
          opened
          onClose={() => setDraw(null)}
          team={team}
          start={startPoint}
          profile={drawPractice ? practiceRouterProfile(drawPractice) : undefined}
          title={t('rides.sheet.draw.title', { name: subjectOf(drawTarget) })}
          onDone={(payload) => {
            setDraw(null)
            setPanel(null)
            void creation.fromPlanner(drawTarget, payload, creation.surfaceFor(drawTarget))
          }}
        />
      )}

      {realign && (
        <RouteDeriveModal
          opened
          onClose={() => setRealign(null)}
          team={team}
          routeSlug={realign.routeSlug}
          offer={realign.offer}
          variant="realign"
          endPlaceId={form.values.endPlaceId ?? form.values.startPlaceId}
          openLabel={t('rides.sheet.answer.useProposal')}
          openHelp={actions.proposalHelp}
          onEdit={
            routesBySlug.get(realign.routeSlug)?.permissions?.canEdit
              ? (handoff) => {
                  // The route itself gets the new finish: the ride keeps it by its slug
                  setEditingGenerated(handoff)
                  setEditingRoute(realign.routeSlug)
                  setRealign(null)
                }
              : undefined
          }
          onOpen={(handoff) => {
            const target = realign.target
            setRealign(null)
            void creation.fromPolyline(
              target,
              handoff.polyline,
              creation.surfaceFor(target, SurfaceTypes[handoff.type])
            )
          }}
        />
      )}

      <EditRouteModal
        team={team}
        routeSlug={editingRoute}
        initialGenerated={editingGenerated}
        onClose={() => {
          setEditingRoute(null)
          setEditingGenerated(undefined)
        }}
      />
      {creation.overlays}
      {release.dialog}
    </>
  )

  return { ...actions, overlays }
}
