import { useTranslation } from 'react-i18next'
import type { TripStageDto } from '@/api/dto'
import {
  PublicationChildBar,
  type ChildBarTestIds,
} from '@/components/publication/PublicationChildBar'
import { useUnits } from '@/hooks/useUnits'
import type { TrackStroke } from '@/lib/routeColors'
import { formatDepartureDay, useEffectiveTimezone } from '@/utils/dateFormat'
import { supportedZone } from '@/utils/zoneLabel'

/** The trip's test ids: the ride's, with `stage` for `group`. */
const TRIP_BAR_TEST_IDS: ChildBarTestIds = {
  bar: 'stage-bar',
  all: 'stage-bar-all',
  item: 'stage-bar-item',
}

interface TripStageBarProps {
  /** The trip's stages, in the trip's order (never reordered: one joins the trip, not a stage). */
  stages: readonly TripStageDto[]
  /** The stage shown; `undefined` is « Tous ». */
  shownId: string | undefined
  /** « Tous »: always the trip's bare address (no `?vue=tous`, docs/LEDGER_*.md WEB-329). */
  allTo: string
  /** A stage's view, `?color=` kept. */
  stageTo: (stage: TripStageDto) => string
  /** The page is on a stage's address: moving to another stage replaces the entry. */
  onStageUrl: boolean
  /** The stroke of the stage's trace on the overview map (`tripMapStages`). */
  trackStrokeOf: (stageId: string) => TrackStroke | undefined
}

/**
 * The bar of a trip (docs/LEDGER_*.md WEB-329): « Tous », then one link per stage, in the trip's
 * order. The trip's adapter of the shared bar (WEB-328): it only builds the items. Each stage is
 * dated in its own zone, which is why `formatDepartureDay` and not `useRendezvousFormat`.
 */
export function TripStageBar({
  stages,
  shownId,
  allTo,
  stageTo,
  onStageUrl,
  trackStrokeOf,
}: TripStageBarProps) {
  const { t, i18n } = useTranslation()
  const { distance } = useUnits()
  const { timezone: readerZone, isGuessed } = useEffectiveTimezone()

  const items = stages.map((stage, i) => {
    const zone = supportedZone(stage.timezone)
    return {
      id: stage.id,
      to: stageTo(stage),
      title: t('trips.stage.option', { index: i + 1, name: stage.name }),
      subtitle:
        formatDepartureDay(stage.dateTime, i18n.language, zone || readerZone, t) +
        (stage.route?.distance !== undefined ? ` · ${distance(stage.route.distance)}` : ''),
      subtitleGuessed: !zone && isGuessed,
      stroke: trackStrokeOf(stage.id),
    }
  })

  return (
    <PublicationChildBar
      items={items}
      shownId={shownId}
      allTo={allTo}
      allSubtitle={t('trips.card.stageCount', { count: stages.length })}
      onChildUrl={onStageUrl}
      ariaLabel={t('trips.stage.selector')}
      testIds={TRIP_BAR_TEST_IDS}
    />
  )
}
