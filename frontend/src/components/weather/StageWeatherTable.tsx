import { useTranslation } from 'react-i18next'
import { Paper, Stack, Title } from '@mantine/core'
import type { TripDto, TripStageDto, TripWeatherDto } from '@/api/dto'
import { Status, WeatherStatus } from '@/api/dto'
import type { TrackStroke } from '@/lib/routeColors'
import { ChildWeatherTable, type ChildWeatherRow } from './ChildWeatherTable'
import { WeatherStatusNotice } from './WeatherStatusNotice'
import { hasForecast } from './weatherDisplay'

interface StageWeatherTableProps {
  trip: TripDto
  weather: TripWeatherDto | undefined
  /** A stage's address, `?color=` kept: the row leads there. */
  stageTo: (stage: TripStageDto) => string
  /** The colour of the stage's trace on the map (`tripMapStages`), as the bar and the cards draw it. */
  trackStrokeOf: (stageId: string) => TrackStroke | undefined
  isLoading: boolean
  isFetching: boolean
  onRetry: () => void
}

/**
 * « Tous » on a wide screen: the stages' weather side by side, one row per stage in the trip's
 * order, each dated and read in its own zone (docs/LEDGER_*.md WEB-329) — the trip's adapter of
 * `ChildWeatherTable` (WEB-328), as `GroupWeatherTable` is the ride's. No row in bold: one joins a
 * trip, not a stage. A stage with no leg is not a row; one with no route, or over, has no times and
 * is left out by the table.
 *
 * Unavailable — the server's UNAVAILABLE, or a read that failed — it says so with a retry, on every
 * width: no stage card tells it (docs/LEDGER_*.md WEB-343). « Not yet available » is on the cards.
 */
export function StageWeatherTable({
  trip,
  weather,
  stageTo,
  trackStrokeOf,
  isLoading,
  isFetching,
  onRetry,
}: StageWeatherTableProps) {
  const { t } = useTranslation()
  if (!weather || weather.status === WeatherStatus.UNAVAILABLE) {
    if (isLoading || trip.status === Status.CANCELLED) return null
    return (
      <Paper
        withBorder
        p="lg"
        component="section"
        aria-labelledby="trip-stages-weather-title"
        data-testid="stages-weather-unavailable"
      >
        <Stack gap="sm">
          <Title order={2} size="h4" id="trip-stages-weather-title">
            {t('trips.weather.stages.title')}
          </Title>
          <WeatherStatusNotice
            status={WeatherStatus.UNAVAILABLE}
            isFetching={isFetching}
            onRetry={onRetry}
          />
        </Stack>
      </Paper>
    )
  }
  if (!hasForecast(weather.status)) return null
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
