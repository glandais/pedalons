import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PlaceDetailDto, RouteDetailDto, StageRequest, TeamDetailDto } from '@/api/dto'
import { useTeamAccess } from '@/lib/teamAccess'
import { focusAndReveal } from '@/lib/reveal'
import { geoPointOf } from '@/lib/rideRouteGap'
import { formatDayMonth } from '@/utils/dateFormat'
import { wallTimeToInstant } from '@/utils/wallTime'
import { finishVerdict } from '../../ride/sheet/sheetFinish'
import type { RouteCreation } from '../../route/choice/useRouteCreation'
import {
  useRouteGestures,
  type PanelRequest,
  type SheetRouteContext,
} from '../../route/choice/useRouteGestures'
import { stageElementId, stageEnd, stageStart } from './stageLinks'

/** What the sheet gives each stage to choose its route with: made once, for all of them. */
export interface TripRoutes {
  creation: RouteCreation
  usedElsewhere: (slug: string) => Promise<boolean>
  routeOf: (slug: string | undefined) => RouteDetailDto | undefined
  placeOf: (placeId: string | undefined) => PlaceDetailDto | undefined
  setStageRoute: (key: string, slug: string | undefined) => void
  /** The places the trip names, to tell where a route ends. */
  places: PlaceDetailDto[]
  /** The longest route of the trip, km: the generator's first distance. */
  longestKm?: number
}

/** A stage as a target: by the number of its key, which follows it when it moves. */
export const stageSlot = (key: string) => Number(key.slice(1))
/** The key of a slot (`useTripDates` makes them, « s0 », « s1 »…). */
export const stageKeyOf = (slot: number) => `s${slot}`

/**
 * The route gestures of one stage (docs/LEDGER_*.md WEB-362, plan §6.1): the panel of the ride sheet,
 * opened from where the stage leaves — its start place, else the end of the previous stage — to its
 * finish place, on its own day. No practice and no wind: a stage has neither, and a trip is prepared
 * before any forecast.
 */
export function useStageRoutes({
  team,
  stageKey,
  stage,
  previous,
  zone,
  label,
  routes,
}: {
  team: TeamDetailDto
  stageKey: string
  stage: StageRequest
  previous: StageRequest | undefined
  zone: string
  label: string
  routes: TripRoutes
}) {
  const { i18n } = useTranslation()
  const { isOrganizer } = useTeamAccess(team)
  const { creation, routeOf, placeOf } = routes
  const slug = stage.routeSlug
  const route = routeOf(slug)

  const startPlace = placeOf(stage.startPlaceId)
  const endPlace = placeOf(stage.endPlaceId)
  // Its own route is the one being chosen: it does not say where the stage leaves from
  const unrouted = { ...stage, routeSlug: undefined }
  const start =
    stageStart(unrouted, placeOf, routeOf) ??
    (stage.startPlaceId || !previous ? undefined : stageEnd(previous, placeOf, routeOf))
  const end = stageEnd(unrouted, placeOf, routeOf)
  const unplacedEnd = endPlace && !end ? endPlace.name : undefined

  const context: SheetRouteContext = {
    host: 'stage',
    openEnd: !stage.endPlaceId,
    start,
    end,
    startName: stage.startPlaceId ? startPlace?.name : placeOf(previous?.endPlaceId)?.name,
    endName: endPlace?.name,
    dateLabel: formatDayMonth(wallTimeToInstant(stage.dateTime, zone), i18n.language, zone),
    canSortByLastUsed: isOrganizer,
    teamSlug: team.slug,
    weatherPoint: start ?? geoPointOf(route?.start),
    unplaced: {
      start: startPlace && !start ? startPlace.name : undefined,
      end: unplacedEnd,
    },
    longestKm: routes.longestKm,
    endPlaceId: stage.endPlaceId,
  }

  // Nothing to say without a finish place: the stage ends where its route does, it is not a loop
  const verdictOf = (asked: string) =>
    end
      ? finishVerdict(
          { rideStart: start ?? end, rideEnd: end },
          geoPointOf(routeOf(asked)?.end),
          routes.places
        )
      : undefined

  const [panel, setPanel] = useState<PanelRequest | null>(null)
  // The button that opened the panel is replaced when the stage takes a route: the focus goes to
  // the one that took its place. Mantine returns it itself otherwise, a moment after the unmount.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (panel) {
      wasOpen.current = true
      return
    }
    if (!wasOpen.current) return
    wasOpen.current = false
    const timer = setTimeout(() => {
      const active = document.activeElement
      if (active && active !== document.body) return
      focusAndReveal(document.getElementById(stageElementId(stageKey, 'route')))
    }, 50)
    return () => clearTimeout(timer)
  }, [panel, stageKey])

  const target = { indices: [stageSlot(stageKey)] }
  const { gestures, overlays } = useRouteGestures({
    team,
    context,
    creation,
    routeOf,
    targetInfo: () => ({ subject: label, practice: undefined, routeSlug: slug }),
    setTargetRoute: (_, next) => routes.setStageRoute(stageKey, next),
    sameAsFor: () => [],
    finishVerdictOf: verdictOf,
    slugsAway: slug && verdictOf(slug)?.kind === 'away' ? [slug] : [],
    variantsOf: () => [],
    isLoop: !stage.endPlaceId || stage.endPlaceId === stage.startPlaceId,
    usedElsewhere: routes.usedElsewhere,
    onPanelOpen: () => {},
    panel,
    setPanel,
  })
  return { target, gestures, overlays }
}
