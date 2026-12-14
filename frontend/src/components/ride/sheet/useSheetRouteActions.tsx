import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import {
  SurfaceType as SurfaceTypes,
  type CompassPoint,
  type GeoPoint,
  type PlaceDetailDto,
  type RetouchedRouteDto,
  type RouteRetouchResponse,
  type Practice,
  type RideRequest,
  type RouteDetailDto,
  type RouteRetouchOfferDto,
  type SurfaceType,
  type TeamDetailDto,
  type WindDirection,
} from '@/api/dto'
import { focusAndReveal } from '@/lib/reveal'
import { useUnits } from '@/hooks/useUnits'
import { teamAccess } from '@/lib/teamAccess'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import { geoPointOf } from '@/lib/rideRouteGap'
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
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { SheetDrawModal } from './SheetDrawModal'
import { targetPractice, variantSources } from './sheetRoutes'
import { finishVerdict, type FinishVerdict } from './sheetFinish'
import type { SheetReveal } from './useSheetReveal'
import { useSheetRealign, type SheetRealign } from './useSheetRealign'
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
  /**
   * The ride being filled in, once it exists (its draft): left out of a route's last use in the
   * panel (docs/LEDGER_*.md WEB-260).
   */
  rideSlug?: string
  /** Where the generator starts from, and the names of the places it cannot place. */
  weatherPoint?: GeoPoint
  unplaced: { start?: string; end?: string }
  /** The longest route of the ride, km: the generator's first distance. */
  longestKm?: number
  /** The ride's finish place, its start for a loop: where a realignment aims. */
  endPlaceId?: string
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
  /**
   * The pencil of a block's route: its own edit form when the route was made for this ride and
   * serves nowhere else, else — once asked — a copy given to the target and edited instead (plan
   * §8, docs/LEDGER_*.md WEB-260).
   */
  openEdit(target: RouteTarget, slug: string): void
  /** The route whose usages the pencil is reading, if any: its button spins. */
  editChecking: string | null
  openRealign(target: RouteTarget, slug: string, offer: RouteRetouchOfferDto): void
  /** « Finir le tracé à la main »: the planner opened on the route's track, to draw its way to the finish. */
  openFinishByHand(target: RouteTarget, slug: string): void
  /** Where the route ends against the ride's finish; undefined when nothing can be said. */
  finishVerdictOf(slug: string): FinishVerdict | undefined
  /** The realignment of the routes ending away from the finish (docs/LEDGER_*.md WEB-251). */
  realign: SheetRealign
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
  /** Where the page goes after an action that moves groups, by group key (`useSheetReveal`). */
  reveal: SheetReveal
  /** The stable key of the group at this index, which follows the group through moves. */
  keyOf(index: number): string | undefined
}

export interface SheetRouteActions extends SheetRouteCore {
  /** The deletion of a draft: « Garder ce parcours ? » for each route made for it, answered before it goes. */
  askAboutRoutes: (slugs: (string | undefined)[]) => Promise<void>
  /**
   * The server holds a ride whose groups name these routes: the routes removed meanwhile are asked
   * about now (« Garder ce parcours ? »), not before the removal is saved (docs/LEDGER_*.md WEB-264).
   */
  confirmSaved: (saved: readonly (string | undefined)[]) => Promise<void>
  /** Resolves once every question asked is answered. */
  whenAnswered: () => Promise<void>
  /** A route removed from a group is being checked or waits for its question (`askAboutRoutes` reaches it). */
  releaseWaiting: () => boolean
  /** Panel, generator, planner, retouch and edit dialogs, the file input and the questions: render once. */
  overlays: ReactNode
}

/**
 * Every way to give a group, or a block of groups, a route in the ride sheet: one panel
 * (`RouteChoicePanel`), the answers in place of a group without a route, and the creation that
 * needs no route form (docs/LEDGER_*.md WEB-250).
 */
export function useSheetRouteActions({
  form,
  team,
  teamSlug,
  derived,
  label,
  currentSlug,
  rideId,
  knownPlaces = [],
  reveal,
  groupKeys,
}: {
  form: UseFormReturnType<RideRequest>
  team: TeamDetailDto
  teamSlug: string
  derived: RideFormDerived
  label: (index: number) => string
  /** The ride being edited: its own usages are not « elsewhere ». */
  currentSlug?: string
  /** Its id, once it exists: the routes whose `createdForRideId` is it were made for it. */
  rideId?: string
  /** The finish places the team knows, to name where a route ends (`useRecentFinishes`). */
  knownPlaces?: PlaceDetailDto[]
  reveal: SheetReveal
  groupKeys: string[]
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

  // The bulk rows seen while the sheet is open: a route that leaves the groups leaves the bulk's key
  const seen = useRef(new Map<string, RouteDetailDto>())
  routesBySlug.forEach((route, slug) => seen.current.set(slug, route))
  const creation = useSheetRouteCreation({
    form,
    team,
    label,
    dateLabel,
    rideId,
    known: (slug) => routesBySlug.get(slug) ?? seen.current.get(slug),
  })
  const release = useSheetRouteRelease({
    teamSlug,
    groupSlugs: groups.map((g) => g.routeSlug),
    currentRideSlug: currentSlug,
    creation,
  })

  const [panel, setPanel] = useState<PanelRequest | null>(null)
  // The button that opened the panel: the focus goes back to it when the panel closes, or, when
  // the route it gave moved the block (the button is gone), to the « Changer » of the block the first
  // group is in now (a block with no route: that group's « Modifier »)
  const opener = useRef<{ element: Element | null; top?: number; fallbackKey?: string } | null>(
    null
  )
  const panelWasOpen = useRef(false)
  useEffect(() => {
    if (panel) {
      panelWasOpen.current = true
      return
    }
    if (!panelWasOpen.current) return
    panelWasOpen.current = false
    const from = opener.current
    opener.current = null
    // Mantine returns the focus itself a moment after the unmount: only act if it is lost
    const timer = setTimeout(() => {
      const active = document.activeElement
      if (active && active !== document.body) return
      if (from?.element instanceof HTMLElement && from.element.isConnected) {
        focusAndReveal(from.element)
      } else {
        reveal.request({
          key: from?.fallbackKey,
          part: 'change',
          include: ['change'],
          focus: true,
          onlyIfFocusLost: true,
          // The block was rebuilt around the route it took: its « Changer » stays where the
          // button that opened the panel was, while the route card loads
          anchorTop: from?.top,
          hold: true,
        })
      }
    }, 50)
    return () => clearTimeout(timer)
  }, [panel, reveal])
  const [generator, setGenerator] = useState<{
    target: RouteTarget
    distanceKm?: number
    bearing?: CompassPoint
  } | null>(null)
  const [draw, setDraw] = useState<RouteTarget | null>(null)
  const [editingRoute, setEditingRoute] = useState<string | null>(null)
  const [editChecking, setEditChecking] = useState<string | null>(null)
  const [copyAsked, setCopyAsked] = useState<{ target: RouteTarget; slug: string } | null>(null)
  const [copying, setCopying] = useState(false)
  const [realignOpen, setRealign] = useState<{
    target: RouteTarget
    routeSlug: string
    offer: RouteRetouchOfferDto
    seed: number
  } | null>(null)
  const [finishByHand, setFinishByHand] = useState<{
    target: RouteTarget
    routeSlug: string
  } | null>(null)
  // The proposal opened on the map and its answer, told by the dialog just before it hands it over
  const chosen = useRef<{ candidate: RetouchedRouteDto; answer: RouteRetouchResponse } | undefined>(
    undefined
  )

  const startPlaceId = form.values.startPlaceId
  const finishPlaceId = form.values.endPlaceId ?? startPlaceId
  const isLoop = !form.values.endPlaceId || form.values.endPlaceId === startPlaceId
  const verdictOf = (slug: string) =>
    finishVerdict(
      {
        rideStart: startPoint,
        rideEnd: isLoop ? undefined : endPoint,
        endLoading: !isLoop && !endPoint && !derived.unplacedEnd,
        unplacedEnd: derived.unplacedEnd,
      },
      geoPointOf(routesBySlug.get(slug)?.end),
      knownPlaces
    )
  const slugsAway = [
    ...new Set(
      groups
        .map((g) => g.routeSlug)
        .filter((slug): slug is string => !!slug && verdictOf(slug)?.kind === 'away')
    ),
  ]
  const realign = useSheetRealign({
    teamSlug,
    placeId: finishPlaceId,
    slugsAway,
    mark: (slug) => `${routesBySlug.get(slug)?.updatedAt}`, // frozen in the queue entry when asked
    spent: creation.cost.kind === 'spent',
    creation,
    surfaceOf: (slug) => routesBySlug.get(slug)?.surfaceType,
    lineageOf: (slug) => routesBySlug.get(slug)?.derivedFrom,
    variantsOf: (slug) => [
      ...new Set(
        groups
          .map((g) => g.routeSlug)
          .filter((s): s is string => !!s && routesBySlug.get(s)?.derivedFrom?.slug === slug)
      ),
    ],
  })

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
    rideSlug: currentSlug,
    weatherPoint: derived.weatherPoint,
    unplaced: { start: derived.unplacedStart, end: derived.unplacedEnd },
    longestKm: longestM > 0 ? longestM / 1000 : undefined,
    endPlaceId: finishPlaceId,
  }

  const setTargetRoute = (target: RouteTarget, slug: string | undefined) => {
    for (const i of target.indices) form.setFieldValue(`groups.${i}.routeSlug`, slug)
  }

  const lineageLabel = (slug: string, blocks: GroupBlock[]): string | undefined => {
    const lineage = routesBySlug.get(slug)?.derivedFrom
    if (!lineage) return undefined
    const distance = units.distance(lineage.sharedM)
    const parentBlock = blocks.find((b) => b.routeSlug === lineage.slug)
    return parentBlock
      ? t('rides.sheet.lineage.groups', {
          name: names.format(parentBlock.indices.map(label)),
          distance,
        })
      : t('rides.sheet.lineage.route', { route: lineage.name, distance })
  }

  const actions: SheetRouteCore = {
    team,
    setTargetRoute,
    openPanel: (target, intent) => {
      opener.current = {
        element: document.activeElement,
        // Only a block's own « Changer » is replaced by the one of the rebuilt block
        top: /^sheet-route-\d+-change$/.test(
          document.activeElement?.getAttribute('data-testid') ?? ''
        )
          ? document.activeElement?.getBoundingClientRect().top
          : undefined,
        fallbackKey: groupKeys[target.indices[0]],
      }
      setPanel({ target, intent })
    },
    openGenerator: (target, preset) => setGenerator({ target, ...preset }),
    openDraw: (target) => setDraw(target),
    openEdit: (target, slug) => {
      if (editChecking !== null) return
      if (!creation.isMadeForRide(slug)) {
        setCopyAsked({ target, slug })
        return
      }
      // One request, at the click, for this route only; unreadable means « may serve elsewhere »
      setEditChecking(slug)
      void release
        .usedElsewhere(slug)
        .catch(() => true)
        .then((used) => {
          setEditChecking(null)
          if (used) setCopyAsked({ target, slug })
          else setEditingRoute(slug)
        })
    },
    editChecking,
    openRealign: (target, routeSlug, offer) =>
      setRealign({ target, routeSlug, offer, seed: realign.seedOf(routeSlug) }),
    openFinishByHand: (target, routeSlug) => setFinishByHand({ target, routeSlug }),
    finishVerdictOf: verdictOf,
    realign,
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
    reveal,
    keyOf: (index) => groupKeys[index],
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
          finish={isLoop ? undefined : endPoint}
          profile={drawPractice ? practiceRouterProfile(drawPractice) : undefined}
          title={t('rides.sheet.draw.title', { name: subjectOf(drawTarget) })}
          onDone={(payload) => {
            setDraw(null)
            setPanel(null)
            void creation.fromPlanner(drawTarget, payload, creation.surfaceFor(drawTarget))
          }}
        />
      )}

      {finishByHand && (
        <SheetDrawModal
          opened
          onClose={() => setFinishByHand(null)}
          team={team}
          start={startPoint}
          finish={isLoop ? undefined : endPoint}
          profile={
            targetPractice(groups, finishByHand.target)
              ? practiceRouterProfile(targetPractice(groups, finishByHand.target)!)
              : undefined
          }
          seedRouteSlug={finishByHand.routeSlug}
          title={t('rides.sheet.finish.drawTitle', {
            route: routesBySlug.get(finishByHand.routeSlug)?.name ?? '',
            place: derived.endPlaceName ?? derived.startPlaceName ?? '',
          })}
          onDone={(payload) => {
            const { target, routeSlug } = finishByHand
            setFinishByHand(null)
            void creation.fromPlanner(
              target,
              payload,
              creation.surfaceFor(target, routesBySlug.get(routeSlug)?.surfaceType)
            )
          }}
        />
      )}

      {realignOpen && (
        <RouteDeriveModal
          opened
          onClose={() => setRealign(null)}
          team={team}
          routeSlug={realignOpen.routeSlug}
          offer={realignOpen.offer}
          variant="realign"
          endPlaceId={finishPlaceId}
          initialSeed={realignOpen.seed}
          openLabel={t('rides.sheet.answer.useProposal')}
          openHelp={actions.proposalHelp}
          onChoose={(candidate, answer) => {
            chosen.current = { candidate, answer }
          }}
          onOpen={(handoff) => {
            const { target, routeSlug } = realignOpen
            setRealign(null)
            void realign.accept(target, routeSlug, handoff, chosen.current)
          }}
        />
      )}

      <EditRouteModal team={team} routeSlug={editingRoute} onClose={() => setEditingRoute(null)} />
      <ConfirmDialog
        testId="sheet-edit-copy-dialog"
        isOpen={copyAsked !== null}
        onClose={() => !copying && setCopyAsked(null)}
        onConfirm={() => {
          if (!copyAsked || copying) return
          const { target, slug } = copyAsked
          setCopying(true)
          void creation.fromCopy(target, slug).then((copy) => {
            setCopying(false)
            setCopyAsked(null)
            if (copy) setEditingRoute(copy.slug)
          })
        }}
        title={t('rides.sheet.editCopy.title')}
        message={t('rides.sheet.editCopy.message', {
          name: copyAsked ? (routesBySlug.get(copyAsked.slug)?.name ?? copyAsked.slug) : '',
        })}
        confirmText={t('rides.sheet.editCopy.confirm')}
        variant="info"
        isLoading={copying}
      />
      {creation.overlays}
      {release.dialog}
    </>
  )

  return {
    ...actions,
    askAboutRoutes: release.askAbout,
    confirmSaved: release.confirmSaved,
    whenAnswered: release.whenAnswered,
    releaseWaiting: release.waiting,
    overlays,
  }
}
