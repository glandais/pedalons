import { useNavigate } from 'react-router-dom'
import { invalidateTeamDashboard, invalidateTeamEventTimes } from '@/lib/teamDashboardCache'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useForm } from '@mantine/form'
import { zodFormValidator } from '@/lib/formUtils'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { useEffect, useState } from 'react'
import {
  TextInput,
  Select,
  Checkbox,
  Switch,
  Button,
  Group,
  Stack,
  Text,
  Divider,
  Title,
  Badge,
  Loader,
  Textarea,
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
import { MediaEditor } from '../common/MediaEditor'
import { GeocoderAutocomplete } from '../common/GeocoderAutocomplete'
import { paths } from '@/config/paths'
import { CreateTeamBody } from '@/api/zod/teams/teams.zod'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { TimezoneSelect } from '../common/TimezoneSelect'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { TimezoneChangePreview } from './TimezoneChangePreview'
import { useBrowserTimezone } from '@/utils/timezones'

const teamSchema = CreateTeamBody

interface TeamFormProps {
  teamSlug?: string
  teamId?: string
  initialValues: TeamRequest & {
    visibilityEditable?: boolean
    joinable?: boolean
    addMemberAllowed?: boolean
    enableRoutePlanner?: boolean
    publicContentAllowed?: boolean
    tier?: TeamTier
  }
  onSuccess: (team: TeamDetailDto) => void
  create: boolean
  onSlugChange?: (newSlug: string) => Promise<void>
}

export function TeamForm({
  teamSlug,
  teamId,
  initialValues,
  onSuccess,
  create,
  onSlugChange,
}: TeamFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const [visibilityEditable, setVisibilityEditable] = useState(
    initialValues.visibilityEditable ?? true
  )
  const [joinable, setJoinable] = useState(initialValues.joinable ?? false)
  // A picked place whose position is still being looked up (docs/LEDGER_*.md API-129).
  const [geocoding, setGeocoding] = useState(false)
  const [addMemberAllowed, setAddMemberAllowed] = useState(initialValues.addMemberAllowed ?? false)
  const [enableRoutePlanner, setEnableRoutePlanner] = useState(
    initialValues.enableRoutePlanner ?? false
  )
  // Whether this private team may publish content by link (docs/LEDGER_*.md WEB-166, decision D2):
  // read from TeamDetailDto, sent with the other platform attributes.
  const [publicContentAllowed, setPublicContentAllowed] = useState(
    initialValues.publicContentAllowed ?? false
  )
  // The team's plan (docs/LEDGER_*.md BILL-10): read from TeamDetailDto like the flags. Its note is
  // for the platform admin only and comes from the admin endpoint; left untouched it is not sent,
  // so the PATCH keeps it (an omitted tierNote is left as it is, a blank one clears it).
  const [tier, setTier] = useState<TeamTier>(initialValues.tier ?? TeamTier.FREE)
  const adminTeam = useAdminGetTeam(teamId ?? '', {
    query: { enabled: isPlatformAdmin && !!teamId && !create },
  })
  const [editedTierNote, setEditedTierNote] = useState<string | null>(null)
  const tierNote = editedTierNote ?? adminTeam.data?.tierNote ?? ''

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
      createMutation.mutate(
        { data: values },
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
            if (isPlatformAdmin && teamId) {
              adminAttrsMutation.mutate(
                {
                  teamId,
                  data: {
                    visibilityEditable,
                    joinable,
                    addMemberAllowed,
                    enableRoutePlanner,
                    publicContentAllowed,
                    tier,
                    ...(editedTierNote !== null && { tierNote: editedTierNote }),
                  },
                },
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
          />
          <Text size="xs" c="dimmed">
            {t('form.charCount', {
              count: form.values.media.markdown.length || 0,
              max: 2000,
            })}
          </Text>
        </Stack>

        <GeocoderAutocomplete
          value={form.values.geometry as GeoJsonPoint | null | undefined}
          onChange={(point) => form.setFieldValue('geometry', point ?? undefined)}
          label={t('geocoder.label')}
          disabled={mutation.isPending}
          onResolvingChange={setGeocoding}
        />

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

        {/* The team's admins choose its visibility, at creation and after, whatever its plan;
            the platform admin may lock it (docs/LEDGER_*.md API-227). */}
        {create || initialValues.visibilityEditable || isPlatformAdmin ? (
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
        ) : (
          <Stack gap={4}>
            <Group gap="xs">
              <Text size="sm" fw={500}>
                {t('teams.create.form.visibility.label')}
              </Text>
              <Badge variant="light">
                {
                  {
                    [Visibility.TEAM]: t('visibility.team'),
                    [Visibility.PUBLIC_UNLISTED]: t('visibility.public_unlisted'),
                    [Visibility.PUBLIC]: t('visibility.public'),
                  }[form.values.visibility]
                }
              </Badge>
            </Group>
            <Text size="xs" c="dimmed">
              {t('teams.create.form.visibility.locked')}
            </Text>
          </Stack>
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

        {/* Where a new post's « on behalf of the team » box starts; each post keeps its own value
            (docs/LEDGER_*.md API-6). On unless the team chooses to show its authors. */}
        <Checkbox
          label={t('teams.create.form.postsAsTeamByDefault.label')}
          description={t('teams.create.form.postsAsTeamByDefault.hint')}
          {...form.getInputProps('postsAsTeamByDefault', { type: 'checkbox' })}
          disabled={!form.values.enablePosts}
        />

        {!create && (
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
                disabled={!isPlatformAdmin || !teamId}
                onChange={(value) => value && setTier(value as TeamTier)}
                data-testid="team-tier"
              />
              {isPlatformAdmin && teamId && (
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
              <Switch
                label={t('teams.settings.platformAdmin.visibilityEditable')}
                checked={visibilityEditable}
                disabled={!isPlatformAdmin || !teamId}
                onChange={(e) => setVisibilityEditable(e.currentTarget.checked)}
              />
              <Switch
                label={t('teams.settings.platformAdmin.joinable')}
                checked={joinable}
                disabled={!isPlatformAdmin || !teamId}
                onChange={(e) => setJoinable(e.currentTarget.checked)}
              />
              <Switch
                label={t('teams.settings.platformAdmin.addMemberAllowed')}
                checked={addMemberAllowed}
                disabled={!isPlatformAdmin || !teamId}
                onChange={(e) => setAddMemberAllowed(e.currentTarget.checked)}
              />
              <Switch
                label={t('teams.settings.platformAdmin.enableRoutePlanner')}
                description={t('teams.settings.platformAdmin.enableRoutePlannerHint')}
                checked={enableRoutePlanner}
                disabled={!isPlatformAdmin || !teamId}
                onChange={(e) => setEnableRoutePlanner(e.currentTarget.checked)}
              />
              <Switch
                label={t('teams.settings.platformAdmin.publicContentAllowed')}
                description={t('teams.settings.platformAdmin.publicContentAllowedHint')}
                checked={publicContentAllowed}
                disabled={!isPlatformAdmin || !teamId}
                onChange={(e) => setPublicContentAllowed(e.currentTarget.checked)}
                data-testid="team-public-content-allowed"
              />
            </Stack>
          </>
        )}

        <Group justify="flex-end" pt="md">
          <Button
            variant="default"
            component={PrefetchLink}
            to={create ? paths.teams() : paths.team(teamSlug!)}
          >
            {t('actions.cancelAction')}
          </Button>
          <Button
            type="submit"
            disabled={mutation.isPending || geocoding || !form.isValid()}
            loading={mutation.isPending}
          >
            {getSubmitButtonText()}
          </Button>
        </Group>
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
