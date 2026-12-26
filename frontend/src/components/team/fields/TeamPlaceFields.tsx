import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Group, Stack, Text } from '@mantine/core'
import type { UseFormReturnType } from '@mantine/form'
import type { GeoJsonPoint, TeamRequest } from '@/api/dto'
import { useGetPlace } from '@/api/endpoints/places/places'
import { sameCoordinates } from '@/lib/geoPoint'
import { PlaceSelect } from '../../common/PlaceSelect'

interface TeamPlaceFieldsProps {
  form: UseFormReturnType<TeamRequest>
  teamSlug: string
  initialStartPlaceId?: string
  disabled?: boolean
}

/** The places a new ride of the team starts and ends at. */
export function TeamPlaceFields({
  form,
  teamSlug,
  initialStartPlaceId,
  disabled,
}: TeamPlaceFieldsProps) {
  const { t } = useTranslation()
  const startPlaceId = form.values.defaultStartPlaceId
  const currentGeometry = form.values.geometry as GeoJsonPoint | null | undefined

  // Changing the default start place offers to move the team's location there; nothing moves unless
  // the admin accepts. The place is read from the cache PlaceSelect fills.
  const [dismissedStartPlaceId, setDismissedStartPlaceId] = useState<string | undefined>()
  // The location is not on this page: an accepted proposal is said in words, with where it was
  // before, to put it back if the start place changes again.
  const [accepted, setAccepted] = useState<{
    placeId: string
    previous: GeoJsonPoint | null | undefined
  }>()
  const startPlaceQuery = useGetPlace(teamSlug, startPlaceId ?? '', {
    query: { enabled: !!startPlaceId },
  })
  const startPlaceGeometry = startPlaceQuery.data?.geometry as GeoJsonPoint | undefined
  const proposeLocation =
    !!startPlaceId &&
    startPlaceId !== initialStartPlaceId &&
    startPlaceId !== dismissedStartPlaceId &&
    !!startPlaceGeometry?.coordinates &&
    !sameCoordinates(startPlaceGeometry, currentGeometry)

  const changeStartPlace = (id: string | undefined) => {
    if (accepted && id !== accepted.placeId) {
      form.setFieldValue('geometry', accepted.previous ?? undefined)
      setAccepted(undefined)
    }
    form.setFieldValue('defaultStartPlaceId', id)
  }

  return (
    <>
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('teams.create.form.defaultStartPlace.label')}
        </Text>
        <PlaceSelect
          teamSlug={teamSlug}
          value={startPlaceId}
          onChange={changeStartPlace}
          filterStart
          disabled={disabled}
        />
        <Text size="xs" c="dimmed">
          {t('teams.create.form.defaultStartPlace.hint')}
        </Text>
      </Stack>
      {proposeLocation && (
        <Alert variant="light" data-testid="team-default-start-location-proposal">
          <Stack gap="xs">
            <Text size="sm">{t('teams.create.form.defaultStartPlace.useAsLocationHint')}</Text>
            <Group gap="xs">
              <Button
                size="compact-sm"
                disabled={disabled}
                onClick={() => {
                  setAccepted({ placeId: startPlaceId, previous: currentGeometry })
                  form.setFieldValue('geometry', startPlaceGeometry)
                }}
              >
                {t('teams.create.form.defaultStartPlace.useAsLocation')}
              </Button>
              <Button
                size="compact-sm"
                variant="default"
                disabled={disabled}
                onClick={() => setDismissedStartPlaceId(startPlaceId)}
              >
                {t('teams.create.form.defaultStartPlace.dismiss')}
              </Button>
            </Group>
          </Stack>
        </Alert>
      )}
      {accepted && (
        <Text size="sm" c="dimmed" data-testid="team-location-will-move">
          {t('teams.settings.departures.locationWillMove')}
        </Text>
      )}
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('teams.create.form.defaultEndPlace.label')}
        </Text>
        <PlaceSelect
          teamSlug={teamSlug}
          value={form.values.defaultEndPlaceId}
          onChange={(id) => form.setFieldValue('defaultEndPlaceId', id)}
          filterEnd
          disabled={disabled}
        />
        <Text size="xs" c="dimmed">
          {t('teams.create.form.defaultEndPlace.hint')}
        </Text>
      </Stack>
    </>
  )
}
