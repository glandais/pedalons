import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  SurfaceType as SurfaceTypes,
  type CompassPoint,
  type GeoPoint,
  type Practice,
  type RetouchedRouteDto,
  type RouteRetouchOfferDto,
  type RouteRetouchResponse,
  type RouteDetailDto,
  type TeamDetailDto,
  type WindDirection,
} from '@/api/dto'
import { practiceGeneratorType, practiceRouterProfile } from '@/lib/practice'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import type { RouteMenuSource, RouteTarget } from '../../ride/form/rideFormTypes'
import { RouteChoicePanel } from '../../ride/sheet/RouteChoicePanel'
import { SheetDrawModal } from '../../ride/sheet/SheetDrawModal'
import type { FinishVerdict } from '../../ride/sheet/sheetFinish'
import { useSheetRealign, type SheetRealign } from '../../ride/sheet/useSheetRealign'
import { RouteGeneratorModal } from '../../routeGenerator/RouteGeneratorModal'
import { RouteDeriveModal } from '../../routeRetouch/RouteDeriveModal'
import { EditRouteModal } from '../EditRouteModal'
import type { RouteHost } from './routeHost'
import type { RouteCreation } from './useRouteCreation'

/** What the choice panel is opened for. */
export type PanelIntent = 'add' | 'changeBlock' | 'splitGroup'

export interface PanelRequest {
  target: RouteTarget
  intent: PanelIntent
}

/** What the panel and the answers know of the ride, or the stage, they choose a route for. */
export interface SheetRouteContext {
  /** What is being given a route; a ride by default. */
  host?: RouteHost
  /**
   * No finish is known and none is meant: a stage without a finish place ends where its route does,
   * where a ride without one is a loop.
   */
  openEnd?: boolean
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

/** Every gesture that gives a target a route, whatever the form it is in. */
export interface RouteGestures {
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
  targetInfo(target: RouteTarget): SheetTargetInfo
  context: SheetRouteContext
  creation: RouteCreation
  /** A creation is under way: the groups' indices must not move. */
  busy: boolean
  /** The sentence under « Utiliser cette proposition »: what is created, and its cost in quota. */
  proposalHelp: string
}

/** What the gestures ask of the form they serve: the ride sheet's groups, or a trip's stage. */
export interface RouteGesturesHost {
  team: TeamDetailDto
  context: SheetRouteContext
  creation: RouteCreation
  /** A route the form names, as its bulk request read it. */
  routeOf: (slug: string) => RouteDetailDto | undefined
  targetInfo: (target: RouteTarget) => SheetTargetInfo
  setTargetRoute: (target: RouteTarget, slug: string | undefined) => void
  sameAsFor: (target: RouteTarget) => RouteMenuSource[]
  finishVerdictOf: (slug: string) => FinishVerdict | undefined
  /** The routes the form gives to the slots of this host that end away from their finish. */
  slugsAway: string[]
  /** The routes of the form that are variants of `slug`. */
  variantsOf: (slug: string) => string[]
  /** The finish is the start: a drawing closes by itself, nothing is offered to reach it. */
  isLoop: boolean
  /** Whether anything but the entity being edited uses the route; rejects when it cannot be read. */
  usedElsewhere: (slug: string) => Promise<boolean>
  /** A panel opens: the host notes where the focus came from. */
  onPanelOpen: (target: RouteTarget) => void
  panel: PanelRequest | null
  setPanel: (panel: PanelRequest | null) => void
}

/**
 * The panel « Choisir un parcours » and everything it opens — the generator, the planner, the
 * realignment, the copy of a route of the library — for one host (docs/LEDGER_*.md WEB-362, extracted
 * from the ride sheet's WEB-250, WEB-251 and WEB-260). What is chosen goes to the host's target;
 * where the focus goes back to, and what a removed route is asked about, stay the host's.
 */
export function useRouteGestures({
  team,
  context,
  creation,
  routeOf,
  targetInfo,
  setTargetRoute,
  sameAsFor,
  finishVerdictOf,
  slugsAway,
  variantsOf,
  isLoop,
  usedElsewhere,
  onPanelOpen,
  panel,
  setPanel,
}: RouteGesturesHost): { gestures: RouteGestures; overlays: ReactNode } {
  const { t } = useTranslation()
  const stage = context.host === 'stage'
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

  const realign = useSheetRealign({
    teamSlug: context.teamSlug,
    placeId: context.endPlaceId,
    slugsAway,
    mark: (slug) => `${routeOf(slug)?.updatedAt}`, // frozen in the queue entry when asked
    spent: creation.cost.kind === 'spent',
    creation,
    surfaceOf: (slug) => routeOf(slug)?.surfaceType,
    lineageOf: (slug) => routeOf(slug)?.derivedFrom,
    variantsOf,
  })

  const gestures: RouteGestures = {
    team,
    setTargetRoute,
    openPanel: (target, intent) => {
      onPanelOpen(target)
      setPanel({ target, intent })
    },
    openGenerator: (target, preset) => setGenerator({ target, ...preset }),
    openDraw: (target) => setDraw(target),
    openEdit: (target, slug) => {
      if (editChecking !== null) return
      if (!creation.isMadeForHost(slug)) {
        setCopyAsked({ target, slug })
        return
      }
      // One request, at the click, for this route only; unreadable means « may serve elsewhere »
      setEditChecking(slug)
      void usedElsewhere(slug)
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
    finishVerdictOf,
    realign,
    sameAsFor,
    targetInfo,
    context,
    creation,
    busy: creation.pending !== null,
    proposalHelp: [
      t(stage ? 'trips.sheet.route.useProposalHelp' : 'rides.sheet.answer.useProposalHelp'),
      creation.cost.kind === 'counted'
        ? t('rides.sheet.answer.cost', {
            limit: creation.cost.limit,
            remaining: creation.cost.remaining,
          })
        : undefined,
    ]
      .filter(Boolean)
      .join(' '),
  }

  const drawTarget = draw
  const generatorPractice = generator ? targetInfo(generator.target).practice : undefined
  const drawPractice = drawTarget ? targetInfo(drawTarget).practice : undefined

  const overlays = (
    <>
      {panel && (
        <RouteChoicePanel
          request={panel}
          routes={gestures}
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
            start: context.weatherPoint,
            end: context.end,
            type: generatorPractice ? practiceGeneratorType(generatorPractice) : undefined,
            distanceKm: generator.distanceKm,
            bearing: generator.bearing,
            unplaced: context.unplaced,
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
          start={context.start}
          finish={isLoop ? undefined : context.end}
          profile={drawPractice ? practiceRouterProfile(drawPractice) : undefined}
          title={t('rides.sheet.draw.title', { name: targetInfo(drawTarget).subject })}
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
          start={context.start}
          finish={isLoop ? undefined : context.end}
          profile={
            targetInfo(finishByHand.target).practice
              ? practiceRouterProfile(targetInfo(finishByHand.target).practice!)
              : undefined
          }
          seedRouteSlug={finishByHand.routeSlug}
          title={t('rides.sheet.finish.drawTitle', {
            route: routeOf(finishByHand.routeSlug)?.name ?? '',
            place: context.endName ?? context.startName ?? '',
          })}
          onDone={(payload) => {
            const { target, routeSlug } = finishByHand
            setFinishByHand(null)
            void creation.fromPlanner(
              target,
              payload,
              creation.surfaceFor(target, routeOf(routeSlug)?.surfaceType)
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
          endPlaceId={context.endPlaceId}
          initialSeed={realignOpen.seed}
          openLabel={t('rides.sheet.answer.useProposal')}
          openHelp={gestures.proposalHelp}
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
        message={t(stage ? 'trips.sheet.route.editCopy' : 'rides.sheet.editCopy.message', {
          name: copyAsked ? (routeOf(copyAsked.slug)?.name ?? copyAsked.slug) : '',
        })}
        confirmText={t('rides.sheet.editCopy.confirm')}
        variant="info"
        isLoading={copying}
      />
    </>
  )

  return { gestures, overlays }
}
