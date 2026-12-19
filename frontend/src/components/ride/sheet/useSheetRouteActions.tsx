import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import type {
  PlaceDetailDto,
  RideRequest,
  RouteDetailDto,
  SurfaceType,
  TeamDetailDto,
} from '@/api/dto'
import { focusAndReveal } from '@/lib/reveal'
import { useUnits } from '@/hooks/useUnits'
import { teamAccess } from '@/lib/teamAccess'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import { geoPointOf } from '@/lib/rideRouteGap'
import { formatDayMonth } from '@/utils/dateFormat'
import {
  useRouteGestures,
  type PanelRequest,
  type RouteGestures,
  type SheetRouteContext,
  type SheetTargetInfo,
} from '../../route/choice/useRouteGestures'
import type { RideFormDerived } from '../form/useRideFormDerived'
import type { RouteMenuSource, RouteTarget } from '../form/rideFormTypes'
import { sameAsSources } from '../form/rideRouteSources'
import type { GroupBlock } from './groupBlocks'
import { targetPractice, variantSources } from './sheetRoutes'
import { finishVerdict } from './sheetFinish'
import type { SheetReveal } from './useSheetReveal'
import { useSheetRouteCreation } from './useSheetRouteCreation'
import { useSheetRouteRelease } from './useSheetRouteRelease'

export type {
  PanelIntent,
  PanelRequest,
  SheetRouteContext,
  SheetTargetInfo,
} from '../../route/choice/useRouteGestures'

/** The gestures of the ride sheet: the shared ones, and what only several groups need. */
export interface SheetRouteCore extends RouteGestures {
  variantSourcesFor(target: RouteTarget): RouteMenuSource[]
  routeInfo(slug: string): { name?: string; surfaceType?: SurfaceType; mark: string }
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

  const { gestures, overlays } = useRouteGestures({
    team,
    context,
    creation,
    routeOf: (slug) => routesBySlug.get(slug),
    targetInfo,
    setTargetRoute,
    sameAsFor: (target) => sameAsSources(groups, target, routesBySlug, label, language),
    finishVerdictOf: verdictOf,
    slugsAway,
    variantsOf: (slug) => [
      ...new Set(
        groups
          .map((g) => g.routeSlug)
          .filter((s): s is string => !!s && routesBySlug.get(s)?.derivedFrom?.slug === slug)
      ),
    ],
    isLoop,
    usedElsewhere: release.usedElsewhere,
    onPanelOpen: (target) => {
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
    },
    panel,
    setPanel,
  })

  return {
    ...gestures,
    variantSourcesFor: (target) =>
      variantSources(groups, target, routesBySlug, label, targetPractice(groups, target)),
    routeInfo: (slug) => {
      const route = routesBySlug.get(slug)
      return { name: route?.name, surfaceType: route?.surfaceType, mark: `${route?.updatedAt}` }
    },
    lineageLabel,
    reveal,
    keyOf: (index) => groupKeys[index],
    askAboutRoutes: release.askAbout,
    confirmSaved: release.confirmSaved,
    whenAnswered: release.whenAnswered,
    releaseWaiting: release.waiting,
    overlays: (
      <>
        {overlays}
        {creation.overlays}
        {release.dialog}
      </>
    ),
  }
}
