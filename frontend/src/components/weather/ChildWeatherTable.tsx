import { useTranslation } from 'react-i18next'
import { Anchor, Box, Group, Paper, Stack, Table, Title, VisuallyHidden } from '@mantine/core'
import type { WeatherLegDto } from '@/api/dto'
import { WeatherStatus } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { CHILD_WEATHER_ANCHOR } from '@/components/publication/useWeatherFocus'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useUnits } from '@/hooks/useUnits'
import type { TrackStroke } from '@/lib/routeColors'
import { withKeptScroll } from '@/lib/reveal'
import { WeatherIcon } from './WeatherIcon'
import { WindFromArrow } from './WindFromArrow'
import { isSnow } from './usePrecipitationLabels'
import { hasForecast, showsSummary, temperatureRange } from './weatherDisplay'

export interface ChildWeatherRow {
  id: string
  title: string
  /** Its view, opened on its « Météo du parcours » (`#meteo`, `withKeptScroll({ scrollTo })`). */
  to: string
  stroke?: TrackStroke
  /** In bold: the reader's group. */
  emphasized?: boolean
  leg: WeatherLegDto
  /** The zone its times read in: the ride's for every group, each stage's own. */
  timezone: string
}

export interface ChildWeatherTableProps {
  /**
   * In display order. A row whose leg carries no times is left out; nothing at all under two rows,
   * or with no forecast among them.
   */
  rows: readonly ChildWeatherRow[]
  /**
   * The departure with its day (« sam. 12 avr. · 09:00 », a trip's stages) or its time alone (a
   * ride's groups, one day).
   */
  departure: 'time' | 'day'
  title: string
  caption: string
  /** The first column's header: « Groupe », « Étape ». */
  childColumn: string
  titleId: string
  testId: string
  rowTestId: string
}

/** Legs that carry times: the others (no route, nothing sampled) have nothing to compare. */
const hasTimes = (leg: WeatherLegDto) =>
  hasForecast(leg.status) || leg.status === WeatherStatus.NOT_YET_AVAILABLE

const NONE = '–'

/**
 * The children's weather side by side, one row per child (a ride's groups, a trip's stages;
 * docs/LEDGER_*.md WEB-328, from WEB-310) — start, arrival, temperature, wind, rain, the same
 * figures as a child's card line (`RideWeatherSummaryLine`, read on `WeatherLegDto.summary`) and
 * its formatters. Each row reads its times in its own zone. A leg with no forecast says « – » rather
 * than a guess; nothing at all unless two rows have times and one has a forecast. Below 64em the
 * cards' weather lines are enough (`.ride-wide-only`).
 */
export function ChildWeatherTable({
  rows: allRows,
  departure,
  title,
  caption,
  childColumn,
  titleId,
  testId,
  rowTestId,
}: ChildWeatherTableProps) {
  const { t } = useTranslation()
  const rows = allRows.filter((row) => hasTimes(row.leg))
  if (rows.length < 2 || !rows.some(({ leg }) => hasForecast(leg.status))) return null

  return (
    <Paper
      withBorder
      p="lg"
      component="section"
      aria-labelledby={titleId}
      className="ride-wide-only"
      data-testid={testId}
    >
      <Stack gap="sm">
        <Title order={3} size="h4" id={titleId}>
          {title}
        </Title>
        <Box style={{ overflowX: 'auto' }}>
          <Table verticalSpacing={6} horizontalSpacing="xs" fz="sm">
            <Table.Caption>
              <VisuallyHidden>{caption}</VisuallyHidden>
            </Table.Caption>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{childColumn}</Table.Th>
                <Table.Th>{t('rides.weather.groups.departure')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.arrival')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.temperature')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.wind')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.rain')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((row) => (
                <ChildWeatherTableRow
                  key={row.id}
                  row={row}
                  departure={departure}
                  testId={rowTestId}
                />
              ))}
            </Table.Tbody>
          </Table>
        </Box>
      </Stack>
    </Paper>
  )
}

function ChildWeatherTableRow({
  row,
  departure,
  testId,
}: {
  row: ChildWeatherRow
  departure: 'time' | 'day'
  testId: string
}) {
  const { t } = useTranslation()
  const { temperatureRange: rangeText, speed, percent } = useUnits()
  const { formatTime, formatDeparture, isGuessedText } = useRendezvousFormat(row.timezone)
  const { leg, stroke } = row
  const summary = leg.summary && showsSummary(leg.summary) ? leg.summary : undefined
  const forecast = summary && hasForecast(summary.status) ? summary : undefined
  const range = forecast && temperatureRange(forecast)
  const probability = forecast?.rainAlert?.probability ?? forecast?.maxPrecipitationProbability
  return (
    <Table.Tr data-testid={testId}>
      <Table.Td>
        <Group gap={6} wrap="nowrap">
          {stroke && (
            <TraceSwatch variant="bar" size={16} color={stroke.color} dashed={stroke.dashed} />
          )}
          <Anchor
            component={PrefetchLink}
            to={row.to}
            // Straight to the child's « Météo du parcours » (`#meteo`), not to the bar
            state={withKeptScroll({ scrollTo: CHILD_WEATHER_ANCHOR })}
            fw={row.emphasized ? 700 : 500}
            inherit
            style={{ whiteSpace: 'nowrap' }}
          >
            {row.title}
          </Anchor>
        </Group>
      </Table.Td>
      <Table.Td style={{ whiteSpace: 'nowrap' }} suppressHydrationWarning={isGuessedText}>
        {departure === 'day'
          ? formatDeparture(leg.startTime, { relative: false })
          : formatTime(leg.startTime)}
      </Table.Td>
      <Table.Td style={{ whiteSpace: 'nowrap' }} suppressHydrationWarning={isGuessedText}>
        {formatTime(leg.arrivalTime)}
      </Table.Td>
      <Table.Td style={{ whiteSpace: 'nowrap' }}>
        {forecast && (forecast.condition || range) ? (
          <Group gap={4} wrap="nowrap">
            <WeatherIcon
              condition={forecast.condition}
              daylight={forecast.daylight ?? true}
              size={16}
            />
            {range && rangeText(range.min, range.max)}
          </Group>
        ) : (
          NONE
        )}
      </Table.Td>
      <Table.Td style={{ whiteSpace: 'nowrap' }}>
        {forecast?.wind ? (
          <>
            <WindFromArrow wind={forecast.wind} size={16} /> {speed(forecast.wind.speed)}
          </>
        ) : (
          NONE
        )}
      </Table.Td>
      <Table.Td style={{ whiteSpace: 'nowrap' }}>
        {probability === undefined
          ? NONE
          : isSnow(forecast?.rainAlert?.condition ?? forecast?.condition)
            ? t('rides.weather.summary.snow', { probability: percent(probability) })
            : percent(probability)}
      </Table.Td>
    </Table.Tr>
  )
}
