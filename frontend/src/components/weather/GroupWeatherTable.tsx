import { useTranslation } from 'react-i18next'
import { Anchor, Box, Group, Paper, Stack, Table, Title, VisuallyHidden } from '@mantine/core'
import type { RideDto, RideWeatherDto, WeatherLegDto } from '@/api/dto'
import { WeatherStatus } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useUnits } from '@/hooks/useUnits'
import type { TrackStroke } from '@/lib/routeColors'
import { withKeptScroll } from '@/lib/reveal'
import { groupsRegisteredFirst } from '@/pages/ride/rideGroupData'
import { groupTitle } from '@/utils/groupTitle'
import { WeatherIcon } from './WeatherIcon'
import { WindFromArrow } from './WindFromArrow'
import { isSnow } from './usePrecipitationLabels'
import { hasForecast, showsSummary, temperatureRange } from './weatherDisplay'

interface GroupWeatherTableProps {
  ride: RideDto
  weather: RideWeatherDto | undefined
  /** A group's address, `?color=` kept: the row leads there. */
  groupTo: (groupId: string) => string
  /** The colour of the group's trace on the map, as the cards draw it. */
  trackStrokeOf: (groupId: string) => TrackStroke | undefined
}

/** Legs that carry times: the others (no route, nothing sampled) have nothing to compare. */
const hasTimes = (leg: WeatherLegDto) =>
  hasForecast(leg.status) || leg.status === WeatherStatus.NOT_YET_AVAILABLE

const NONE = '–'

/**
 * « Tous » on a wide screen: the groups' weather side by side, one row per group (docs/LEDGER_*.md
 * WEB-310) — start, arrival, temperature, wind, rain, the same figures as a group's card line
 * (`RideWeatherSummaryLine`, read on `WeatherLegDto.summary`) and its formatters. The reader's group
 * first, as the cards. A group with no leg is not a row, a leg with no forecast says « – » rather
 * than a guess; nothing at all unless two groups have a leg and one has a forecast. Below 64em the
 * cards' weather lines are enough (`.ride-wide-only`).
 */
export function GroupWeatherTable({
  ride,
  weather,
  groupTo,
  trackStrokeOf,
}: GroupWeatherTableProps) {
  const { t } = useTranslation()
  const { temperatureRange: rangeText, speed, percent } = useUnits()
  const { formatTime, isGuessedText } = useRendezvousFormat(ride.timezone)

  if (!weather || !hasForecast(weather.status)) return null
  const rows = groupsRegisteredFirst(ride.groups ?? [], ride.registeredGroupId).flatMap((group) => {
    const leg = weather.legs.find((l) => l.groupId === group.id)
    return leg && hasTimes(leg) ? [{ group, leg }] : []
  })
  if (rows.length < 2 || !rows.some(({ leg }) => hasForecast(leg.status))) return null

  return (
    <Paper
      withBorder
      p="lg"
      component="section"
      aria-labelledby="ride-groups-weather-title"
      className="ride-wide-only"
      data-testid="group-weather-table"
    >
      <Stack gap="sm">
        <Title order={3} size="h4" id="ride-groups-weather-title">
          {t('rides.weather.groups.title')}
        </Title>
        <Box style={{ overflowX: 'auto' }}>
          <Table verticalSpacing={6} horizontalSpacing="xs" fz="sm">
            <Table.Caption>
              <VisuallyHidden>{t('rides.weather.groups.caption')}</VisuallyHidden>
            </Table.Caption>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('rides.weather.groups.group')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.departure')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.arrival')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.temperature')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.wind')}</Table.Th>
                <Table.Th>{t('rides.weather.groups.rain')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map(({ group, leg }) => {
                const summary = leg.summary && showsSummary(leg.summary) ? leg.summary : undefined
                const forecast = summary && hasForecast(summary.status) ? summary : undefined
                const range = forecast && temperatureRange(forecast)
                const probability =
                  forecast?.rainAlert?.probability ?? forecast?.maxPrecipitationProbability
                const stroke = trackStrokeOf(group.id)
                return (
                  <Table.Tr key={group.id} data-testid="group-weather-row">
                    <Table.Td>
                      <Group gap={6} wrap="nowrap">
                        {stroke && (
                          <TraceSwatch
                            variant="bar"
                            size={16}
                            color={stroke.color}
                            dashed={stroke.dashed}
                          />
                        )}
                        <Anchor
                          component={PrefetchLink}
                          to={groupTo(group.id)}
                          // Straight to the group's « Météo du parcours » (`#meteo`), not to the bar
                          state={withKeptScroll({ scrollTo: 'meteo' })}
                          fw={group.registered ? 700 : 500}
                          inherit
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          {groupTitle(group.name, t)}
                        </Anchor>
                      </Group>
                    </Table.Td>
                    <Table.Td
                      style={{ whiteSpace: 'nowrap' }}
                      suppressHydrationWarning={isGuessedText}
                    >
                      {formatTime(leg.startTime)}
                    </Table.Td>
                    <Table.Td
                      style={{ whiteSpace: 'nowrap' }}
                      suppressHydrationWarning={isGuessedText}
                    >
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
                          <WindFromArrow wind={forecast.wind} size={16} />{' '}
                          {speed(forecast.wind.speed)}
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
              })}
            </Table.Tbody>
          </Table>
        </Box>
      </Stack>
    </Paper>
  )
}
