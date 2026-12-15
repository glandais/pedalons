import { useTranslation } from 'react-i18next'
import type { RideDto, RideWeatherDto } from '@/api/dto'
import type { TrackStroke } from '@/lib/routeColors'
import { groupsRegisteredFirst } from '@/pages/ride/rideGroupData'
import { groupTitle } from '@/utils/groupTitle'
import { ChildWeatherTable, type ChildWeatherRow } from './ChildWeatherTable'
import { hasForecast } from './weatherDisplay'

interface GroupWeatherTableProps {
  ride: RideDto
  weather: RideWeatherDto | undefined
  /** A group's address, `?color=` kept: the row leads there. */
  groupTo: (groupId: string) => string
  /** The colour of the group's trace on the map, as the cards draw it. */
  trackStrokeOf: (groupId: string) => TrackStroke | undefined
}

/**
 * « Tous » on a wide screen: the groups' weather side by side, one row per group (docs/LEDGER_*.md
 * WEB-310) — the ride's adapter of `ChildWeatherTable` (WEB-328). The reader's group first, as
 * the cards; a group with no leg is not a row.
 */
export function GroupWeatherTable({
  ride,
  weather,
  groupTo,
  trackStrokeOf,
}: GroupWeatherTableProps) {
  const { t } = useTranslation()
  if (!weather || !hasForecast(weather.status)) return null
  const rows = groupsRegisteredFirst(ride.groups ?? [], ride.registeredGroupId).flatMap(
    (group): ChildWeatherRow[] => {
      const leg = weather.legs.find((l) => l.groupId === group.id)
      return leg
        ? [
            {
              id: group.id,
              title: groupTitle(group.name, t),
              to: groupTo(group.id),
              stroke: trackStrokeOf(group.id),
              emphasized: group.registered,
              leg,
              timezone: ride.timezone,
            },
          ]
        : []
    }
  )
  return (
    <ChildWeatherTable
      rows={rows}
      departure="time"
      title={t('rides.weather.groups.title')}
      caption={t('rides.weather.groups.caption')}
      childColumn={t('rides.weather.groups.group')}
      titleId="ride-groups-weather-title"
      testId="group-weather-table"
      rowTestId="group-weather-row"
    />
  )
}
