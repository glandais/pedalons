import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { Button, Loader, Stack, Text } from '@mantine/core'
import {
  getTeam,
  updateTeam,
  useChangeTeamSlug,
  usePreviewTeamTimezoneChange,
  getListTeamsQueryKey,
  getGetTeamQueryKey,
} from '@/api/endpoints/teams/teams'
import { Visibility, type TeamDetailDto, type TeamRequest } from '@/api/dto'
import { CreateTeamBody } from '@/api/zod/teams/teams.zod'
import { paths } from '@/config/paths'
import { useLeaveGuard } from '@/hooks/useLeaveGuard'
import { zodFormValidator } from '@/lib/formUtils'
import { invalidateTeamDashboard, invalidateTeamEventTimes } from '@/lib/teamDashboardCache'
import { invalidateTeamRollCall } from '@/lib/rollCallCache'
import { invalidateTeamRideStories } from '@/lib/rideStoryCache'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { TeamSettingsActions } from './TeamSettingsActions'
import { TimezoneChangePreview } from './TimezoneChangePreview'
import { TeamFeatureFields } from './fields/TeamFeatureFields'
import { TeamIdentityFields } from './fields/TeamIdentityFields'
import { TeamPlaceFields } from './fields/TeamPlaceFields'
import { TeamTimezoneField } from './fields/TeamTimezoneField'
import { TeamVisibilityFields } from './fields/TeamVisibilityFields'
import { mergeTeamChanges, teamToRequest } from './teamSettingsRequest'
import type { TeamSettingsSubject } from './teamSettingsNav'

type FormSubject = Extract<
  TeamSettingsSubject,
  'identity' | 'departures' | 'visibility' | 'features'
>

/** What each page edits, and so the only fields it validates and may send. */
const SUBJECT_FIELDS = {
  identity: ['name', 'media', 'geometry'],
  // `geometry`: the proposal to move the team's location to the start place, once accepted.
  departures: ['defaultStartPlaceId', 'defaultEndPlaceId', 'timezone', 'geometry'],
  visibility: ['visibility', 'joinable'],
  features: [
    'enableRoutes',
    'enableRides',
    'enableTrips',
    'enablePosts',
    'enableAds',
    'enableMemberDirectory',
    'enableGroupCapacity',
    'enableGroupLeader',
    'enableRollCall',
    'enableRideStories',
    'postsAsTeamByDefault',
  ],
} as const satisfies Record<FormSubject, readonly (keyof TeamRequest)[]>

/** An invalid field of another page would disable « Enregistrer » with nothing to see. */
const SUBJECT_SCHEMAS = {
  identity: CreateTeamBody.pick({ name: true, media: true, geometry: true }),
  departures: CreateTeamBody.pick({
    defaultStartPlaceId: true,
    defaultEndPlaceId: true,
    timezone: true,
    geometry: true,
  }),
  visibility: CreateTeamBody.pick({ visibility: true, joinable: true }),
  features: CreateTeamBody.pick({
    enableRoutes: true,
    enableRides: true,
    enableTrips: true,
    enablePosts: true,
    enableAds: true,
    enableMemberDirectory: true,
    enableGroupCapacity: true,
    enableGroupLeader: true,
    enableRollCall: true,
    enableRideStories: true,
    postsAsTeamByDefault: true,
  }),
} as const satisfies Record<FormSubject, unknown>

interface TeamSettingsFormProps {
  team: TeamDetailDto
  subject: FormSubject
}

/**
 * One page of a team's settings (docs/LEDGER_*.md WEB-414). A save reads the team again and lays
 * over it only what the person changed here, so that the other pages, and another tab, keep theirs.
 */
export function TeamSettingsForm({ team, subject }: TeamSettingsFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  // A picked place whose position is still being looked up (docs/LEDGER_*.md API-129).
  const [geocoding, setGeocoding] = useState(false)

  // What the page started from: what a change is measured against.
  const [opened] = useState(() => teamToRequest(team))
  const form = useForm<TeamRequest>({
    validate: zodFormValidator<TeamRequest>(SUBJECT_SCHEMAS[subject]),
    // Read once: a refetch never takes away what is being typed.
    initialValues: opened,
    validateInputOnChange: true,
  })

  const savedRef = useRef(false)
  // The slug is edited apart from the form, with its own button.
  const slugDirtyRef = useRef(false)
  // Counts the saves refused because a new slug was typed and not confirmed.
  const [slugBlocked, setSlugBlocked] = useState(0)
  // A save that ends once the person has left must not bring them back.
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])
  const guard = useLeaveGuard(() => !savedRef.current && (form.isDirty() || slugDirtyRef.current))

  const changedFields = (): Partial<TeamRequest> => {
    const values = form.getValues()
    return Object.fromEntries(
      SUBJECT_FIELDS[subject]
        .filter((field) => form.isDirty(field))
        .map((field) => [field, values[field]])
    )
  }

  const save = useMutation({
    mutationFn: async (changes: Partial<TeamRequest>) => {
      let fresh: TeamDetailDto
      try {
        // Not `fetchQuery` on the team's key: a failed read would put the page's own query in
        // error and take the form, and what was typed, off the screen.
        fresh = await getTeam(team.slug, { skipErrorToast: true })
      } catch {
        notifications.show({ message: i18next.t('teams.settings.saveFailed'), color: 'red' })
        return null
      }
      return updateTeam(team.slug, mergeTeamChanges(fresh, changes, opened.media))
    },
    onSuccess: (saved, changes) => {
      if (!saved) return
      queryClient.setQueryData(getGetTeamQueryKey(saved.slug), saved)
      queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
      invalidateTeamDashboard(queryClient, saved.slug)
      // The backend rewrote the instants of the team's place-less rendezvous.
      if ('timezone' in changes) invalidateTeamEventTimes(queryClient, saved.slug)
      // Its texts written after a ride are hidden or back (API-347).
      if ('enableRideStories' in changes) invalidateTeamRideStories(queryClient, saved.slug)
      // Who may call the roll is said by each ride (API-348).
      if ('enableRollCall' in changes) invalidateTeamRollCall(queryClient, saved.slug)
      // Every piece of its content went « Équipe » with it (decision D3): nothing cached of the
      // team's rides, routes, posts or trips still holds.
      if (changes.visibility === Visibility.TEAM) void queryClient.invalidateQueries()
      notifications.show({ message: i18next.t('teams.notifications.updated'), color: 'green' })
    },
  })

  // Per call, unlike the cache and the toast above: skipped once the page is gone.
  const send = (changes: Partial<TeamRequest>) =>
    save.mutate(changes, {
      onSuccess: (saved) => {
        if (!saved) return
        savedRef.current = true
        guard.release()
        navigate(paths.teamSettings(saved.slug))
      },
    })

  const changeSlug = useChangeTeamSlug()
  const handleSlugChange = async (newSlug: string) => {
    const updated = await changeSlug.mutateAsync({ teamSlug: team.slug, data: { slug: newSlug } })
    // Before the address changes: without it the page shows its loader and what was typed is lost.
    queryClient.setQueryData(getGetTeamQueryKey(updated.slug), updated)
    queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
    queryClient.invalidateQueries({
      queryKey: getGetTeamQueryKey(team.slug),
      refetchType: 'none',
    })
    if (!mountedRef.current) return
    guard.release()
    navigate(paths.teamSettingsIdentity(updated.slug), { replace: true })
  }

  // A change of zone moves the team's upcoming place-less rendezvous at constant wall time (plan
  // §9): the backend lists them, the admin confirms before saving (docs/LEDGER_*.md API-60).
  const timezoneValue = form.values.timezone
  const zoneChanged = subject === 'departures' && !!timezoneValue && timezoneValue !== team.timezone
  const [pendingZone, setPendingZone] = useState<Partial<TeamRequest> | null>(null)
  const preview = usePreviewTeamTimezoneChange(
    team.slug,
    { timezone: timezoneValue ?? '' },
    { query: { enabled: zoneChanged, retry: false } }
  )

  // Going private turns every ride, route, post, trip, template and page of the team to « Équipe »
  // (decision D3, plan A3): said before it happens, never in silence.
  const [pendingPrivate, setPendingPrivate] = useState<Partial<TeamRequest> | null>(null)

  const handleSubmit = () => {
    if (geocoding) return
    // « Enregistrer » does not send the slug, and leaving the page after it would lose it.
    if (slugDirtyRef.current) {
      setSlugBlocked((count) => count + 1)
      return
    }
    const changes = changedFields()
    if (changes.visibility === Visibility.TEAM) {
      setPendingPrivate(changes)
      return
    }
    if (changes.timezone !== undefined) {
      // A preview that failed is cached in error under the same key: ask again rather than reopen
      // on the same error with Confirm disabled.
      if (preview.isError && !preview.isFetching) void preview.refetch()
      setPendingZone(changes)
      return
    }
    send(changes)
  }

  const disabled = save.isPending

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack mt="md">
        {subject === 'identity' && (
          <TeamIdentityFields
            form={form}
            disabled={disabled}
            create={false}
            teamSlug={team.slug}
            defaultStartPlace={team.defaultStartPlace}
            onSlugChange={handleSlugChange}
            onSlugDirtyChange={(dirty) => {
              slugDirtyRef.current = dirty
            }}
            slugBlocked={slugBlocked}
            onResolvingChange={setGeocoding}
          />
        )}
        {subject === 'departures' && (
          <>
            <TeamPlaceFields
              form={form}
              teamSlug={team.slug}
              initialStartPlaceId={team.defaultStartPlace?.id}
              disabled={disabled}
            />
            <TeamTimezoneField form={form} disabled={disabled} />
          </>
        )}
        {subject === 'visibility' && (
          <TeamVisibilityFields form={form} disabled={disabled} create={false} />
        )}
        {subject === 'features' && <TeamFeatureFields form={form} disabled={disabled} />}

        <TeamSettingsActions
          teamSlug={team.slug}
          pending={disabled}
          disabled={geocoding || !form.isValid()}
        />
      </Stack>

      <ConfirmDialog
        isOpen={!!pendingPrivate}
        onClose={() => setPendingPrivate(null)}
        onConfirm={() => {
          const changes = pendingPrivate
          setPendingPrivate(null)
          if (changes) send(changes)
        }}
        title={t('teams.settings.goPrivate.title')}
        message={t('teams.settings.goPrivate.message')}
        confirmText={t('teams.settings.goPrivate.confirm')}
        variant="warning"
        isLoading={save.isPending}
      />

      <ConfirmDialog
        isOpen={!!pendingZone}
        onClose={() => setPendingZone(null)}
        onConfirm={() => {
          if (pendingZone) send(pendingZone)
          setPendingZone(null)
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
        isLoading={save.isPending}
      />

      {guard.dialog}
    </form>
  )
}
