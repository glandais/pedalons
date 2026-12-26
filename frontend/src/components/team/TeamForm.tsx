import { StickyActions } from '@/components/common/StickyActions'
import { useNavigate } from 'react-router-dom'
import { invalidateTeamDashboard, invalidateTeamEventTimes } from '@/lib/teamDashboardCache'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useForm } from '@mantine/form'
import { zodFormValidator } from '@/lib/formUtils'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { lazy, useEffect, useState } from 'react'
import {
  TextInput,
  Select,
  Checkbox,
  Button,
  Group,
  Stack,
  Text,
  Divider,
  Title,
  Loader,
  Textarea,
  Alert,
  Radio,
} from '@mantine/core'
import {
  useCreateTeam,
  useUpdateTeam,
  getListTeamsQueryKey,
  getGetTeamQueryKey,
  usePreviewTeamTimezoneChange,
} from '@/api/endpoints/teams/teams'
import {
  getAdminGetTeamQueryKey,
  getAdminListTeamsQueryKey,
  useAdminGetTeam,
  useAdminUpdateTeamAttributes,
} from '@/api/endpoints/admin-teams/admin-teams'
import { SlugEditor } from '../common/SlugEditor'
import { Visibility, TeamDetailDto, TeamRequest, GeoJsonPoint, TeamTier } from '@/api/dto'
import { PlaceSelect } from '../common/PlaceSelect'
import { useGetPlace } from '@/api/endpoints/places/places'
import { LogoEditor } from '../common/LogoEditor'
import { MediaEditor } from '../common/MediaEditor'
import { GeocoderAutocomplete } from '../common/GeocoderAutocomplete'
import { DeferredMap } from '../map/DeferredMap'
import { sameCoordinates } from '@/lib/geoPoint'
import { paths } from '@/config/paths'
import { CreateTeamBody } from '@/api/zod/teams/teams.zod'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { TimezoneSelect } from '../common/TimezoneSelect'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { TeamPlanSummary, type TeamPlan } from './TeamPlanSummary'
import { TimezoneChangePreview } from './TimezoneChangePreview'
import { useBrowserTimezone } from '@/utils/timezones'

const teamSchema = CreateTeamBody

const TeamLocationMap = lazy(() =>
  import('./TeamLocationMap').then((m) => ({ default: m.TeamLocationMap }))
)
const LOCATION_MAP_HEIGHT = 160

interface TeamFormProps {
  teamSlug?: string
  teamId?: string
  initialValues: TeamRequest & {
    tier?: TeamTier
  }
  /** The plan the team's administration reads; the platform administration edits `tier` instead. */
  plan?: TeamPlan
  onSuccess: (team: TeamDetailDto) => void
  create: boolean
  onSlugChange?: (newSlug: string) => Promise<void>
}

export function TeamForm({
  teamSlug,
  teamId,
  initialValues,
  plan,
  onSuccess,
  create,
  onSlugChange,
}: TeamFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  // A picked place whose position is still being looked up (docs/LEDGER_*.md API-129).
  const [geocoding, setGeocoding] = useState(false)
  // The team's plan (docs/LEDGER_*.md BILL-10): read from TeamDetailDto like the flags. Its note is
  // for the platform admin only and comes from the admin endpoint; left untouched it is not sent,
  // so the PATCH keeps it (an omitted tierNote is left as it is, a blank one clears it). The tier
  // likewise: sent only when changed here, since the value read at mount may be stale — another
  // session may have unlocked the team meanwhile, and re-sending FREE would downgrade it
  // (docs/LEDGER_*.md WEB-225).
  const initialTier = initialValues.tier ?? TeamTier.FREE
  const [tier, setTier] = useState<TeamTier>(initialTier)
  const adminTeam = useAdminGetTeam(teamId ?? '', {
    query: { enabled: isPlatformAdmin && !!teamId && !create },
  })
  const [editedTierNote, setEditedTierNote] = useState<string | null>(null)
  const tierNote = editedTierNote ?? adminTeam.data?.tierNote ?? ''

  // Changing the default start place offers to move the team's location there; nothing moves unless
  // the admin accepts. The place is read from the cache PlaceSelect fills.
  const [dismissedStartPlaceId, setDismissedStartPlaceId] = useState<string | undefined>()

  // « It is also our meeting point »: a creation only, and only with a location to place it on
  // (docs/LEDGER_*.md API-303). Sent as `meetingPlace`, else left out.
  const [meetingPlaceOn, setMeetingPlaceOn] = useState(false)
  const [meetingPlaceName, setMeetingPlaceName] = useState('')
  const [meetingPlaceAddress, setMeetingPlaceAddress] = useState('')

  const createMutation = useCreateTeam()
  const updateMutation = useUpdateTeam()
  const adminAttrsMutation = useAdminUpdateTeamAttributes()
  const mutation = teamSlug ? updateMutation : createMutation

  function getSubmitButtonText(): string {
    if (mutation.isPending) {
      return create ? t('status.creating') : t('status.saving')
    }
    return create ? t('teams.create.button') : t('actions.save')
  }

  const form = useForm<TeamRequest>({
    validate: zodFormValidator<TeamRequest>(teamSchema),
    initialValues,
    validateInputOnChange: true,
  })

  const hasLocation = !!(form.values.geometry as GeoJsonPoint | null | undefined)?.coordinates
  const meetingPlaceActive = create && hasLocation && meetingPlaceOn
  const meetingPlaceMissingName = meetingPlaceActive && !meetingPlaceName.trim()

  const startPlaceId = form.values.defaultStartPlaceId
  const startPlaceQuery = useGetPlace(teamSlug ?? '', startPlaceId ?? '', {
    query: { enabled: !create && !!teamSlug && !!startPlaceId },
  })
  const startPlaceGeometry = startPlaceQuery.data?.geometry as GeoJsonPoint | undefined
  const currentGeometry = form.values.geometry as GeoJsonPoint | null | undefined
  const proposeLocation =
    !create &&
    !!startPlaceId &&
    startPlaceId !== initialValues.defaultStartPlaceId &&
    startPlaceId !== dismissedStartPlaceId &&
    !!startPlaceGeometry?.coordinates &&
    !sameCoordinates(startPlaceGeometry, currentGeometry)

  // The API stores the location's point, not its name (docs/LEDGER_*.md WEB-414): the address just
  // picked names it, else the default start place when it is that very point, else a small map.
  const [pickedLocation, setPickedLocation] = useState<{ point: GeoJsonPoint; name: string }>()
  const locationName =
    pickedLocation && sameCoordinates(pickedLocation.point, currentGeometry)
      ? pickedLocation.name
      : sameCoordinates(startPlaceGeometry, currentGeometry)
        ? startPlaceQuery.data?.name
        : undefined
  // Not while the start place loads: the map would show, then give way to its name.
  const showLocationMap = hasLocation && !locationName && !startPlaceQuery.isLoading

  // A new team starts in its creator's zone (plan §2.1), set once hydrated: useForm reads its
  // initial values only once, and the server rendering the page does not know the browser's zone.
  // Left empty when unknown, the backend falls back to Europe/Paris (docs/LEDGER_*.md API-60).
  const browserZone = useBrowserTimezone()
  const { setFieldValue } = form
  const timezoneValue = form.values.timezone
  useEffect(() => {
    if (create && browserZone && !timezoneValue) setFieldValue('timezone', browserZone)
  }, [create, browserZone, timezoneValue, setFieldValue])

  // A change of zone moves the team's upcoming place-less rendezvous at constant wall time (plan
  // §9): the backend lists them, the admin confirms before saving (docs/LEDGER_*.md API-60).
  const zoneChanged =
    !create && !!teamSlug && !!timezoneValue && timezoneValue !== initialValues.timezone
  const [pendingValues, setPendingValues] = useState<TeamRequest | null>(null)
  const preview = usePreviewTeamTimezoneChange(
    teamSlug ?? '',
    { timezone: timezoneValue ?? '' },
    { query: { enabled: zoneChanged, retry: false } }
  )

  // Going private turns every ride, route, post, trip, template and page of the team to « Équipe »
  // (decision D3, plan A3): said before it happens, never in silence.
  const goesPrivate = (values: TeamRequest) =>
    !create && initialValues.visibility !== Visibility.TEAM && values.visibility === Visibility.TEAM
  const [pendingPrivate, setPendingPrivate] = useState<TeamRequest | null>(null)

  const handleSubmit = (values: TeamRequest) => {
    if (geocoding) return
    if (goesPrivate(values)) {
      setPendingPrivate(values)
      return
    }
    afterPrivateConfirmed(values)
  }

  const afterPrivateConfirmed = (values: TeamRequest) => {
    if (zoneChanged) {
      // A preview that failed is cached in error under the same key: ask again rather than reopen
      // on the same error with Confirm disabled.
      if (preview.isError && !preview.isFetching) void preview.refetch()
      setPendingValues(values)
      return
    }
    save(values)
  }

  const save = (values: TeamRequest) => {
    if (create) {
      const address = meetingPlaceAddress.trim()
      const meetingPlace = meetingPlaceActive
        ? { name: meetingPlaceName.trim(), ...(address && { address }) }
        : undefined
      createMutation.mutate(
        { data: { ...values, meetingPlace } },
        {
          onSuccess: (team) => {
            queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
            notifications.show({
              message: i18next.t('teams.notifications.created'),
              color: 'green',
            })
            onSuccess(team)
            navigate(paths.team(team.slug))
          },
        }
      )
    } else if (teamSlug) {
      updateMutation.mutate(
        { teamSlug, data: values },
        {
          onSuccess: (team) => {
            queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(teamSlug) })
            invalidateTeamDashboard(queryClient, teamSlug)
            // The backend rewrote the instants of the team's place-less rendezvous.
            if (values.timezone !== initialValues.timezone) {
              invalidateTeamEventTimes(queryClient, teamSlug)
            }
            queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
            queryClient.setQueryData(getGetTeamQueryKey(team.slug), team)
            // Every piece of its content went « Équipe » with it (decision D3): nothing cached of
            // the team's rides, routes, posts or trips still holds.
            if (goesPrivate(values)) void queryClient.invalidateQueries()
            const attributes = {
              ...(tier !== initialTier && { tier }),
              ...(editedTierNote !== null && { tierNote: editedTierNote }),
            }
            if (isPlatformAdmin && teamId && Object.keys(attributes).length > 0) {
              adminAttrsMutation.mutate(
                { teamId, data: attributes },
                {
                  onSuccess: () => {
                    queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(team.slug) })
                    // The tier and its note show in the admin list and the admin record.
                    queryClient.invalidateQueries({ queryKey: getAdminGetTeamQueryKey(teamId) })
                    queryClient.invalidateQueries({ queryKey: getAdminListTeamsQueryKey() })
                    invalidateTeamDashboard(queryClient, team.slug)
                    notifications.show({
                      message: i18next.t('teams.notifications.updated'),
                      color: 'green',
                    })
                    onSuccess(team)
                    navigate(paths.team(team.slug))
                  },
                  onError: () => {
                    notifications.show({
                      message: i18next.t('teams.notifications.governanceUpdateFailed'),
                      color: 'red',
                    })
                  },
                }
              )
            } else {
              notifications.show({
                message: i18next.t('teams.notifications.updated'),
                color: 'green',
              })
              onSuccess(team)
              navigate(paths.team(team.slug))
            }
          },
        }
      )
    }
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <TextInput
          label={
            <>
              {t('teams.create.form.name.label')}
              {create && (
                <Text span c="red">
                  {' '}
                  *
                </Text>
              )}
            </>
          }
          placeholder={create ? t('teams.create.form.name.placeholder') : undefined}
          {...form.getInputProps('name')}
        />

        {/* With the name, not under « Description » (docs/LEDGER_*.md WEB-414). Merged into the
            form's current media: the text may have changed during the upload. */}
        {!create && teamSlug && (
          <LogoEditor
            logo={form.values.media.assets.logo}
            onChange={(logo) => {
              const media = form.getValues().media
              form.setFieldValue('media', { ...media, assets: { ...media.assets, logo } })
            }}
            teamSlug={teamSlug}
            disabled={mutation.isPending}
          />
        )}

        {!create && teamSlug && onSlugChange && (
          <SlugEditor currentSlug={teamSlug} baseUrl={paths.team('')} onSlugChange={onSlugChange} />
        )}

        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {t('form.description')}
          </Text>
          <MediaEditor
            value={form.values.media}
            onChange={(val) => form.setFieldValue('media', val)}
            placeholder={t('teams.create.form.description.placeholder')}
            minHeight="150px"
            disabled={mutation.isPending}
            ariaLabel={t('teams.create.form.description.placeholder')}
            teamSlug={teamSlug}
            hideLogo
          />
          <Text size="xs" c="dimmed">
            {t('form.charCount', {
              count: form.values.media.markdown.length || 0,
              max: 2000,
            })}
          </Text>
        </Stack>

        <Stack gap="xs">
          <GeocoderAutocomplete
            value={currentGeometry}
            onChange={(point, name) => {
              form.setFieldValue('geometry', point ?? undefined)
              setPickedLocation(point && name ? { point, name } : undefined)
            }}
            label={t('geocoder.label')}
            savedLabel={locationName ?? t('geocoder.savedPosition')}
            disabled={mutation.isPending}
            onResolvingChange={setGeocoding}
          />
          {showLocationMap && currentGeometry && (
            <DeferredMap height={`${LOCATION_MAP_HEIGHT}px`}>
              <TeamLocationMap point={currentGeometry} height={LOCATION_MAP_HEIGHT} />
            </DeferredMap>
          )}
        </Stack>

        {create && hasLocation && (
          <Stack gap="xs">
            <Checkbox
              label={t('teams.create.form.meetingPlace.enabled')}
              description={t('teams.create.form.meetingPlace.hint')}
              checked={meetingPlaceOn}
              onChange={(e) => setMeetingPlaceOn(e.currentTarget.checked)}
              disabled={mutation.isPending}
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
                  disabled={mutation.isPending}
                />
                <TextInput
                  label={t('teams.create.form.meetingPlace.addressLabel')}
                  maxLength={250}
                  value={meetingPlaceAddress}
                  onChange={(e) => setMeetingPlaceAddress(e.currentTarget.value)}
                  disabled={mutation.isPending}
                />
              </>
            )}
          </Stack>
        )}

        {!create && teamSlug && (
          <>
            <Stack gap={4}>
              <Text size="sm" fw={500}>
                {t('teams.create.form.defaultStartPlace.label')}
              </Text>
              <PlaceSelect
                teamSlug={teamSlug}
                value={form.values.defaultStartPlaceId}
                onChange={(id) => form.setFieldValue('defaultStartPlaceId', id)}
                filterStart
              />
              <Text size="xs" c="dimmed">
                {t('teams.create.form.defaultStartPlace.hint')}
              </Text>
            </Stack>
            {proposeLocation && (
              <Alert variant="light" data-testid="team-default-start-location-proposal">
                <Stack gap="xs">
                  <Text size="sm">
                    {t('teams.create.form.defaultStartPlace.useAsLocationHint')}
                  </Text>
                  <Group gap="xs">
                    <Button
                      size="compact-sm"
                      onClick={() => form.setFieldValue('geometry', startPlaceGeometry)}
                    >
                      {t('teams.create.form.defaultStartPlace.useAsLocation')}
                    </Button>
                    <Button
                      size="compact-sm"
                      variant="default"
                      onClick={() => setDismissedStartPlaceId(startPlaceId)}
                    >
                      {t('teams.create.form.defaultStartPlace.dismiss')}
                    </Button>
                  </Group>
                </Stack>
              </Alert>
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
              />
              <Text size="xs" c="dimmed">
                {t('teams.create.form.defaultEndPlace.hint')}
              </Text>
            </Stack>
          </>
        )}

        <TimezoneSelect
          label={t('teams.create.form.timezone.label')}
          description={t('teams.create.form.timezone.hint')}
          value={timezoneValue}
          onChange={(zone) => {
            if (zone) form.setFieldValue('timezone', zone)
          }}
          disabled={mutation.isPending}
          error={form.errors.timezone}
        />

        {/* The team's admins always choose its visibility and how a public or unlisted
            team is joined (docs/LEDGER_*.md API-228). */}
        <Select
          label={t('teams.create.form.visibility.label')}
          description={t('teams.create.form.visibility.hint')}
          data={[
            { value: Visibility.TEAM, label: t('visibility.team') },
            { value: Visibility.PUBLIC_UNLISTED, label: t('visibility.public_unlisted') },
            { value: Visibility.PUBLIC, label: t('visibility.public') },
          ]}
          allowDeselect={false}
          {...form.getInputProps('visibility')}
        />

        {form.values.visibility === Visibility.TEAM ? (
          <Text size="xs" c="dimmed" data-testid="team-private-hint">
            {t('teams.create.form.visibility.privateHint')}
          </Text>
        ) : (
          <Radio.Group
            label={t('teams.create.form.join.label')}
            value={(form.values.joinable ?? create) ? 'free' : 'request'}
            onChange={(value) => form.setFieldValue('joinable', value === 'free')}
            data-testid="team-joinable"
          >
            <Stack gap="xs" mt="xs">
              <Radio
                value="free"
                label={t('teams.create.form.join.free')}
                description={t('teams.create.form.join.freeHint')}
              />
              <Radio
                value="request"
                label={t('teams.create.form.join.request')}
                description={t('teams.create.form.join.requestHint')}
              />
            </Stack>
          </Radio.Group>
        )}

        <Checkbox
          label={t('teams.create.form.enableRoutes.label')}
          description={t('teams.create.form.enableRoutes.hint')}
          {...form.getInputProps('enableRoutes', { type: 'checkbox' })}
          onChange={(e) => {
            form.getInputProps('enableRoutes', { type: 'checkbox' }).onChange(e)
            if (!e.currentTarget.checked) {
              form.setFieldValue('enableRides', false)
              form.setFieldValue('enableTrips', false)
            }
          }}
        />

        <Checkbox
          label={t('teams.create.form.enableRides.label')}
          description={t('teams.create.form.enableRides.hint')}
          {...form.getInputProps('enableRides', { type: 'checkbox' })}
          disabled={!form.values.enableRoutes}
        />

        <Checkbox
          label={t('teams.create.form.enableTrips.label')}
          description={t('teams.create.form.enableTrips.hint')}
          {...form.getInputProps('enableTrips', { type: 'checkbox' })}
          disabled={!form.values.enableRoutes}
        />

        <Checkbox
          label={t('teams.create.form.enablePosts.label')}
          description={t('teams.create.form.enablePosts.hint')}
          {...form.getInputProps('enablePosts', { type: 'checkbox' })}
        />

        <Checkbox
          label={t('teams.create.form.enableAds.label')}
          description={t('teams.create.form.enableAds.hint')}
          {...form.getInputProps('enableAds', { type: 'checkbox' })}
        />

        {/* Off by default, unlike every other enable_* flag: turning it on shows the whole roster
            to every member, so it is an act the team takes rather than one a migration takes for
            it. Organisers see the directory either way — they need it to pick a group leader. */}
        <Checkbox
          label={t('teams.create.form.enableMemberDirectory.label')}
          description={t('teams.create.form.enableMemberDirectory.hint')}
          {...form.getInputProps('enableMemberDirectory', { type: 'checkbox' })}
        />

        {/* Group sizes and capitaines: on by default (and for every existing team); off hides and
            ignores them everywhere, the stored values are kept (docs/LEDGER_*.md API-237). */}
        <Checkbox
          label={t('teams.create.form.enableGroupCapacity.label')}
          description={t('teams.create.form.enableGroupCapacity.hint')}
          {...form.getInputProps('enableGroupCapacity', { type: 'checkbox' })}
          disabled={!form.values.enableRides}
          data-testid="team-enable-group-capacity"
        />

        <Checkbox
          label={t('teams.create.form.enableGroupLeader.label')}
          description={t('teams.create.form.enableGroupLeader.hint')}
          {...form.getInputProps('enableGroupLeader', { type: 'checkbox' })}
          disabled={!form.values.enableRides}
          data-testid="team-enable-group-leader"
        />

        {/* Where a new post's « on behalf of the team » box starts; each post keeps its own value
            (docs/LEDGER_*.md API-6). On unless the team chooses to show its authors. */}
        <Checkbox
          label={t('teams.create.form.postsAsTeamByDefault.label')}
          description={t('teams.create.form.postsAsTeamByDefault.hint')}
          {...form.getInputProps('postsAsTeamByDefault', { type: 'checkbox' })}
          disabled={!form.values.enablePosts}
        />

        {!create && !isPlatformAdmin && plan && (
          <>
            <Divider mt="md" />
            <TeamPlanSummary plan={plan} />
          </>
        )}

        {!create && isPlatformAdmin && (
          <>
            <Divider mt="md" />
            <Stack gap="xs">
              <Title order={3} size="h4">
                {t('teams.settings.platformAdmin.title')}
              </Title>

              <Select
                label={t('teams.settings.platformAdmin.tier')}
                description={t('teams.settings.platformAdmin.tierHint')}
                data={[
                  { value: TeamTier.FREE, label: t('teams.tier.FREE') },
                  { value: TeamTier.UNLOCKED, label: t('teams.tier.UNLOCKED') },
                ]}
                value={tier}
                allowDeselect={false}
                disabled={!teamId}
                onChange={(value) => value && setTier(value as TeamTier)}
                data-testid="team-tier"
              />
              {teamId && (
                <Textarea
                  label={t('teams.settings.platformAdmin.tierNote')}
                  description={t('teams.settings.platformAdmin.tierNoteHint')}
                  value={tierNote}
                  maxLength={500}
                  autosize
                  minRows={1}
                  onChange={(e) => setEditedTierNote(e.currentTarget.value)}
                  data-testid="team-tier-note"
                />
              )}
            </Stack>
          </>
        )}

        <StickyActions in="page">
          <Group justify="flex-end">
            <Button
              variant="default"
              component={PrefetchLink}
              to={create ? paths.teams() : paths.team(teamSlug!)}
            >
              {t('actions.cancelAction')}
            </Button>
            <Button
              type="submit"
              disabled={
                mutation.isPending || geocoding || !form.isValid() || meetingPlaceMissingName
              }
              loading={mutation.isPending}
            >
              {getSubmitButtonText()}
            </Button>
          </Group>
        </StickyActions>
      </Stack>

      <ConfirmDialog
        isOpen={!!pendingPrivate}
        onClose={() => setPendingPrivate(null)}
        onConfirm={() => {
          const values = pendingPrivate
          setPendingPrivate(null)
          if (values) afterPrivateConfirmed(values)
        }}
        title={t('teams.settings.goPrivate.title')}
        message={t('teams.settings.goPrivate.message')}
        confirmText={t('teams.settings.goPrivate.confirm')}
        variant="warning"
        isLoading={mutation.isPending}
      />

      <ConfirmDialog
        isOpen={!!pendingValues}
        onClose={() => setPendingValues(null)}
        onConfirm={() => {
          if (pendingValues) save(pendingValues)
          setPendingValues(null)
        }}
        title={t('teams.settings.timezoneChange.title')}
        message={
          preview.data ? (
            <TimezoneChangePreview preview={preview.data} />
          ) : preview.isError && !preview.isFetching ? (
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{t('teams.settings.timezoneChange.error')}</Text>
              <Button size="xs" variant="light" onClick={() => void preview.refetch()}>
                {t('generic.retry')}
              </Button>
            </Stack>
          ) : (
            <Loader size="sm" />
          )
        }
        confirmText={t('teams.settings.timezoneChange.confirm')}
        confirmDisabled={!preview.data || preview.isFetching}
        isLoading={mutation.isPending}
      />
    </form>
  )
}
