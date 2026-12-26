import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { Button, Checkbox, Group, Stack, TextInput } from '@mantine/core'
import { useCreateTeam, getListTeamsQueryKey } from '@/api/endpoints/teams/teams'
import type { GeoJsonPoint, TeamDetailDto, TeamRequest } from '@/api/dto'
import { CreateTeamBody } from '@/api/zod/teams/teams.zod'
import { paths } from '@/config/paths'
import { zodFormValidator } from '@/lib/formUtils'
import { useBrowserTimezone } from '@/utils/timezones'
import { PrefetchLink } from '../common/PrefetchLink'
import { StickyActions } from '../common/StickyActions'
import { TeamFeatureFields } from './fields/TeamFeatureFields'
import { TeamIdentityFields } from './fields/TeamIdentityFields'
import { TeamTimezoneField } from './fields/TeamTimezoneField'
import { TeamVisibilityFields } from './fields/TeamVisibilityFields'

interface TeamFormProps {
  initialValues: TeamRequest
  onSuccess: (team: TeamDetailDto) => void
}

/** The creation of a team. Its settings are edited one subject per page (`TeamSettingsForm`). */
export function TeamForm({ initialValues, onSuccess }: TeamFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  // A picked place whose position is still being looked up (docs/LEDGER_*.md API-129).
  const [geocoding, setGeocoding] = useState(false)

  // « It is also our meeting point »: only with a location to place it on
  // (docs/LEDGER_*.md API-303). Sent as `meetingPlace`, else left out.
  const [meetingPlaceOn, setMeetingPlaceOn] = useState(false)
  const [meetingPlaceName, setMeetingPlaceName] = useState('')
  const [meetingPlaceAddress, setMeetingPlaceAddress] = useState('')

  const createMutation = useCreateTeam()
  const disabled = createMutation.isPending

  const form = useForm<TeamRequest>({
    validate: zodFormValidator<TeamRequest>(CreateTeamBody),
    initialValues,
    validateInputOnChange: true,
  })

  const hasLocation = !!(form.values.geometry as GeoJsonPoint | null | undefined)?.coordinates
  const meetingPlaceActive = hasLocation && meetingPlaceOn
  const meetingPlaceMissingName = meetingPlaceActive && !meetingPlaceName.trim()

  // A new team starts in its creator's zone (plan §2.1), set once hydrated: useForm reads its
  // initial values only once, and the server rendering the page does not know the browser's zone.
  // Left empty when unknown, the backend falls back to Europe/Paris (docs/LEDGER_*.md API-60).
  const browserZone = useBrowserTimezone()
  const { setFieldValue } = form
  const timezoneValue = form.values.timezone
  useEffect(() => {
    if (browserZone && !timezoneValue) setFieldValue('timezone', browserZone)
  }, [browserZone, timezoneValue, setFieldValue])

  const handleSubmit = (values: TeamRequest) => {
    if (geocoding) return
    const address = meetingPlaceAddress.trim()
    const meetingPlace = meetingPlaceActive
      ? { name: meetingPlaceName.trim(), ...(address && { address }) }
      : undefined
    createMutation.mutate(
      { data: { ...values, meetingPlace } },
      {
        onSuccess: (team) => {
          queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
          notifications.show({ message: i18next.t('teams.notifications.created'), color: 'green' })
          onSuccess(team)
          navigate(paths.team(team.slug))
        },
      }
    )
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <TeamIdentityFields
          form={form}
          disabled={disabled}
          create
          onResolvingChange={setGeocoding}
        />

        {hasLocation && (
          <Stack gap="xs">
            <Checkbox
              label={t('teams.create.form.meetingPlace.enabled')}
              description={t('teams.create.form.meetingPlace.hint')}
              checked={meetingPlaceOn}
              onChange={(e) => setMeetingPlaceOn(e.currentTarget.checked)}
              disabled={disabled}
              data-testid="team-meeting-place"
            />
            {meetingPlaceOn && (
              <>
                <TextInput
                  label={t('teams.create.form.meetingPlace.nameLabel')}
                  placeholder={t('teams.create.form.meetingPlace.namePlaceholder')}
                  withAsterisk
                  maxLength={250}
                  value={meetingPlaceName}
                  onChange={(e) => setMeetingPlaceName(e.currentTarget.value)}
                  disabled={disabled}
                />
                <TextInput
                  label={t('teams.create.form.meetingPlace.addressLabel')}
                  maxLength={250}
                  value={meetingPlaceAddress}
                  onChange={(e) => setMeetingPlaceAddress(e.currentTarget.value)}
                  disabled={disabled}
                />
              </>
            )}
          </Stack>
        )}

        <TeamTimezoneField form={form} disabled={disabled} />
        <TeamVisibilityFields form={form} disabled={disabled} create />
        <TeamFeatureFields form={form} disabled={disabled} />

        <StickyActions in="page">
          <Group justify="flex-end">
            <Button variant="default" component={PrefetchLink} to={paths.teams()}>
              {t('actions.cancelAction')}
            </Button>
            <Button
              type="submit"
              disabled={disabled || geocoding || !form.isValid() || meetingPlaceMissingName}
              loading={disabled}
            >
              {disabled ? t('status.creating') : t('teams.create.button')}
            </Button>
          </Group>
        </StickyActions>
      </Stack>
    </form>
  )
}
