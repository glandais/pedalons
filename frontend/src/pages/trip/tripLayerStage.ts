import type { TripDto, TripStageDto } from '@/api/dto'
import { isSameDay } from '@/utils/dateFormat'
import { isUnderWay } from '@/utils/publicationTiming'
import { supportedZone } from '@/utils/zoneLabel'

/**
 * The stage whose layers the trip's one map offers (docs/LEDGER_*.md WEB-329, §4 of the plan; apart from `tripMapStages`, which `tripDetailData.ts` loads at once, to keep the date helpers out of its imports): the
 * stage shown when it has a route (none otherwise); on « Tous », today's stage while the trip is
 * under way (`isUnderWay`, the day read in the stage's own zone, `isSameDay`) when it has a route,
 * else the first stage that has one.
 */
export function tripLayerStage(
  trip: TripDto,
  shown: TripStageDto | undefined,
  now: number = Date.now()
): TripStageDto | undefined {
  if (shown) return shown.route?.slug ? shown : undefined
  const stages = (trip.stages ?? []).filter((stage) => stage.route?.slug)
  if (isUnderWay(trip, now)) {
    const today = stages.find((stage) =>
      isSameDay(stage.dateTime, supportedZone(stage.timezone) || trip.timezone, new Date(now))
    )
    if (today) return today
  }
  return stages[0]
}
