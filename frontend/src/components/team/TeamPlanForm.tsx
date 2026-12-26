import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { Select, Stack, Switch, Textarea, Title } from '@mantine/core'
import {
  getAdminGetTeamQueryKey,
  getAdminListTeamsQueryKey,
  useAdminGetTeam,
  useAdminUpdateTeamAttributes,
} from '@/api/endpoints/admin-teams/admin-teams'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { TeamTier, type TeamDetailDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { useLeaveGuard } from '@/hooks/useLeaveGuard'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { TeamSettingsActions } from './TeamSettingsActions'

/**
 * The team's plan as the platform administration sets it (docs/LEDGER_*.md BILL-10). Its own form:
 * it sends the admin PATCH only, never the team PUT.
 */
export function TeamPlanForm({ team }: { team: TeamDetailDto }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  // The note is for the platform admin only and comes from the admin endpoint; left untouched it is
  // not sent, so the PATCH keeps it (an omitted tierNote is left as it is, a blank one clears it).
  // The tier likewise: sent only when changed here, since the value read at mount may be stale —
  // another session may have unlocked the team meanwhile, and re-sending FREE would downgrade it
  // (docs/LEDGER_*.md WEB-225).
  const [initialTier] = useState<TeamTier>(team.tier)
  const [tier, setTier] = useState<TeamTier>(initialTier)
  // Messaging the same way: turning it on takes the comments of the rides over, turning it off gives
  // them back, so it is never sent without a click here (docs/LEDGER_*.md MSG-2).
  const [initialMessaging] = useState(!!team.messagingEnabled)
  const [messaging, setMessaging] = useState(initialMessaging)
  const adminTeam = useAdminGetTeam(team.id)
  const [editedTierNote, setEditedTierNote] = useState<string | null>(null)
  const tierNote = editedTierNote ?? adminTeam.data?.tierNote ?? ''

  // The cache and the toasts at hook level: they hold even once the page is gone.
  const toastUpdated = () =>
    notifications.show({ message: i18next.t('teams.notifications.updated'), color: 'green' })
  const mutation = useAdminUpdateTeamAttributes({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(team.slug) })
        // The tier and its note show in the admin list and the admin record.
        queryClient.invalidateQueries({ queryKey: getAdminGetTeamQueryKey(team.id) })
        queryClient.invalidateQueries({ queryKey: getAdminListTeamsQueryKey() })
        invalidateTeamDashboard(queryClient, team.slug)
        toastUpdated()
      },
      onError: () => {
        notifications.show({
          message: i18next.t('teams.notifications.governanceUpdateFailed'),
          color: 'red',
        })
      },
    },
  })
  const guard = useLeaveGuard(
    () =>
      tier !== initialTier ||
      messaging !== initialMessaging ||
      (editedTierNote !== null && editedTierNote !== (adminTeam.data?.tierNote ?? ''))
  )

  const backToIndex = () => {
    guard.release()
    navigate(paths.teamSettings(team.slug))
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const attributes = {
      ...(tier !== initialTier && { tier }),
      ...(messaging !== initialMessaging && { messagingEnabled: messaging }),
      ...(editedTierNote !== null && { tierNote: editedTierNote }),
    }
    if (Object.keys(attributes).length === 0) {
      toastUpdated()
      backToIndex()
      return
    }
    // Per call: skipped once the page is gone, so a late answer does not bring the person back.
    mutation.mutate({ teamId: team.id, data: attributes }, { onSuccess: backToIndex })
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack mt="md">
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
            disabled={mutation.isPending}
            onChange={(value) => value && setTier(value as TeamTier)}
            data-testid="team-tier"
          />
          <Textarea
            label={t('teams.settings.platformAdmin.tierNote')}
            description={t('teams.settings.platformAdmin.tierNoteHint')}
            value={tierNote}
            maxLength={500}
            autosize
            minRows={1}
            disabled={mutation.isPending}
            onChange={(e) => setEditedTierNote(e.currentTarget.value)}
            data-testid="team-tier-note"
          />
          <Switch
            label={t('teams.settings.platformAdmin.messaging')}
            description={t('teams.settings.platformAdmin.messagingHint')}
            checked={messaging}
            disabled={mutation.isPending}
            onChange={(e) => setMessaging(e.currentTarget.checked)}
            data-testid="team-messaging"
          />
        </Stack>

        <TeamSettingsActions teamSlug={team.slug} pending={mutation.isPending} />
      </Stack>
      {guard.dialog}
    </form>
  )
}
