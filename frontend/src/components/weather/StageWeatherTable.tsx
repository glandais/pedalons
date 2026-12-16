import { useTranslation } from 'react-i18next'
import type { TripDto, TripStageDto, TripWeatherDto } from '@/api/dto'
import type { TrackStroke } from '@/lib/routeColors'
import { ChildWeatherTable, type ChildWeatherRow } from './ChildWeatherTable'
import { hasForecast } from './weatherDisplay'

interface StageWeatherTableProps {
  trip: TripDto
  weather: TripWeatherDto | undefined
  /** A stage's address, `?color=` kept: the row leads there. */
  stageTo: (stage: TripStageDto) => string
  /** The colour of the stage's trace on the map (`tripMapStages`), as the bar and the cards draw it. */
  trackStrokeOf: (stageId: string) => TrackStroke | undefined
}

/**
 * « Tous » on a wide screen: the stages' weather side by side, one row per stage in the trip's
 * order, each dated and read in its own zone (docs/LEDGER_*.md WEB-329) — the trip's adapter of
 * `ChildWeatherTable` (WEB-328), as `GroupWeatherTable` is the ride's. No row in bold: one joins a
 * trip, not a stage. A stage with no leg is not a row; one with no route, or over, has no times and
 * is left out by the table.
 */
export function StageWeatherTable({
  trip,
  weather,
  stageTo,
  trackStrokeOf,
}: StageWeatherTableProps) {
  const { t } = useTranslation()
  if (!weather || !hasForecast(weather.status)) return null
  const rows = (trip.stages ?? []).flatMap((stage, index): ChildWeatherRow[] => {
    const leg = weather.stages.find((w) => w.stageId === stage.id)?.leg
    return leg
      ? [
          {
            id: stage.id,
            title: t('trips.stage.option', { index: index + 1, name: stage.name }),
            to: stageTo(stage),
            stroke: trackStrokeOf(stage.id),
            leg,
            timezone: stage.timezone,
          },
        ]
      : []
  })
  return (
    <ChildWeatherTable
      rows={rows}
      departure="day"
      title={t('trips.weather.stages.title')}
      caption={t('trips.weather.stages.caption')}
      childColumn={t('trips.weather.stages.stage')}
      titleId="trip-stages-weather-title"
      testId="stage-weather-table"
      rowTestId="stage-weather-row"
    />
  )
}
