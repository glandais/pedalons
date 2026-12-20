import { useTranslation } from 'react-i18next'
import { Button, Group, Loader, Paper, Skeleton, Stack, Text, Title } from '@mantine/core'
import { IconCalendarTime, IconRefresh } from '@tabler/icons-react'
import { WeatherStatus } from '@/api/dto'
import type { DepartureWeatherState } from '@/hooks/useDepartureWeather'
import { useFormattedDate } from '@/utils/dateFormat'
import { DepartureWeather } from '../weather/DepartureWeather'
import { WeatherAttribution } from '../weather/WeatherAttribution'
import { WeatherStaleBadge } from '../weather/WeatherStaleBadge'

export interface RideFormWeatherProps {
  state: DepartureWeatherState
  /** Where the forecast is for: the ride's start place, or its route's start. */
  source: 'startPlace' | 'routeStart'
  routeName?: string
  /** The departure instant, ISO. */
  at: string
  /** The ride's zone. */
  zone: string
  /** On a draft's page rather than in the form: titled, and worded without the form (WEB-371). */
  onDraftPage?: boolean
}

/** The forecast at departure under the form's date and time (docs/LEDGER_*.md WEB-232). */
export function RideFormWeather({
  state,
  source,
  routeName,
  at,
  zone,
  onDraftPage = false,
}: RideFormWeatherProps) {
  const { t } = useTranslation()
  const { formatDate } = useFormattedDate()
  if (state.kind === 'idle') return null

  const body = () => {
    switch (state.kind) {
      case 'loading':
        return <Skeleton h={56} />
      case 'pending':
        return (
          <Group gap="xs">
            <Loader size="xs" />
            <Text size="sm" c="dimmed">
              {t('rides.departureWeather.pending')}
            </Text>
          </Group>
        )
      case 'unavailable':
      case 'error':
        return (
          <Group gap="sm">
            <Text size="sm">{t('rides.departureWeather.unavailable')}</Text>
            <Button
              variant="light"
              size="xs"
              leftSection={<IconRefresh size={14} aria-hidden />}
              onClick={state.retry}
            >
              {t('rides.weather.retry')}
            </Button>
          </Group>
        )
      case 'rateLimited':
        return <Text size="sm">{t('errors.api.DEPARTURE_WEATHER_RATE_LIMITED')}</Text>
      case 'ready': {
        const { departure, availableFrom, attribution } = state.weather
        switch (departure.status) {
          case WeatherStatus.OK:
          case WeatherStatus.STALE:
            return (
              <Stack gap="xs">
                <DepartureWeather
                  departure={departure}
                  time={at}
                  timezone={zone}
                  label={
                    source === 'routeStart'
                      ? t('rides.departureWeather.routeStart.label')
                      : undefined
                  }
                />
                {departure.status === WeatherStatus.STALE && (
                  <Group>
                    <WeatherStaleBadge />
                  </Group>
                )}
                <Text size="xs" c="dimmed">
                  {source === 'routeStart'
                    ? t('rides.departureWeather.routeStart.hint', { name: routeName ?? '' })
                    : t(
                        onDraftPage
                          ? 'rides.departureWeather.draft.hint'
                          : 'rides.departureWeather.hint'
                      )}
                </Text>
                <WeatherAttribution attribution={attribution} fetchedAt={departure.fetchedAt} />
              </Stack>
            )
          case WeatherStatus.NOT_YET_AVAILABLE:
            return (
              <Stack gap="xs">
                <Group gap="xs" wrap="nowrap">
                  <IconCalendarTime size={18} aria-hidden />
                  <Text size="sm">
                    {availableFrom
                      ? t('rides.weather.notYetAvailable', { date: formatDate(availableFrom) })
                      : t('rides.weather.notYetAvailableNoDate')}
                  </Text>
                </Group>
                <WeatherAttribution attribution={attribution} fetchedAt={undefined} />
              </Stack>
            )
          case WeatherStatus.OUT_OF_RANGE:
            return <Text size="sm">{t('rides.departureWeather.past')}</Text>
          default:
            return null
        }
      }
    }
  }

  const content = body()
  if (content === null) return null

  return (
    <Paper
      withBorder
      p={onDraftPage ? 'lg' : 'sm'}
      component={onDraftPage ? 'section' : 'div'}
      aria-labelledby={onDraftPage ? 'ride-draft-weather-title' : undefined}
      data-testid="ride-form-weather"
      data-state={state.kind}
      data-status={state.kind === 'ready' ? state.weather.departure.status : undefined}
    >
      {onDraftPage ? (
        <Stack gap="md">
          <Title order={3} size="h4" id="ride-draft-weather-title">
            {t('rides.weather.departureTitle')}
          </Title>
          {content}
        </Stack>
      ) : (
        content
      )}
    </Paper>
  )
}
