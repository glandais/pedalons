import { useTranslation } from 'react-i18next'
import { Anchor, Text } from '@mantine/core'
import type { TripStageDto } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { withKeptScroll } from '@/lib/reveal'

/** The comments' anchor (`#commentaires`), under the header and the bar (`CHILD_VIEW_SCROLL_MARGIN`). */
export const TRIP_COMMENTS_ANCHOR = 'commentaires'

interface TripThreadLinksProps {
  /** The stage whose thread is on screen; undefined: the trip's (« Tous »). */
  shownStage: TripStageDto | undefined
  stages: readonly TripStageDto[]
  allTo: string
  stageTo: (stage: TripStageDto) => string
  /** `TripDto.commentCount` (absent for whoever may not read). */
  tripCount: number | undefined
}

/**
 * From one thread to the other (docs/LEDGER_*.md WEB-329): a stage's view points at the trip's
 * thread, « Tous » at the threads of the stages that have comments. Both go through the
 * `scrollTo` of `useChildView`, as the weather table does.
 */
export function TripThreadLinks({
  shownStage,
  stages,
  allTo,
  stageTo,
  tripCount,
}: TripThreadLinksProps) {
  const { t } = useTranslation()
  const state = withKeptScroll({ scrollTo: TRIP_COMMENTS_ANCHOR })

  if (shownStage) {
    return (
      <Text size="sm" mb="xs" data-testid="trip-thread-link">
        {t('trips.comments.stageThread')}{' '}
        <Anchor component={PrefetchLink} to={allTo} replace state={state}>
          {t('trips.comments.tripThread', { count: tripCount ?? 0 })}
        </Anchor>
      </Text>
    )
  }

  const commented = stages
    .map((stage, i) => ({ stage, index: i + 1 }))
    .filter(({ stage }) => (stage.commentCount ?? 0) > 0)
  if (commented.length === 0) return null

  return (
    <Text size="sm" mb="xs" data-testid="stage-thread-links">
      {t('trips.comments.stageThreads')}{' '}
      {commented.map(({ stage, index }, i) => (
        <span key={stage.id}>
          {i > 0 && ' · '}
          <Anchor component={PrefetchLink} to={stageTo(stage)} state={state}>
            {t('trips.comments.stageThreadLink', {
              index,
              name: stage.name,
              count: stage.commentCount,
            })}
          </Anchor>
        </span>
      ))}
    </Text>
  )
}
