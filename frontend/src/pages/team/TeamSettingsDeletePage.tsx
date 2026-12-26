import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { Button, Text } from '@mantine/core'
import {
  getGetTeamQueryKey,
  getListTeamsQueryKey,
  useDeleteTeam,
} from '@/api/endpoints/teams/teams'
import type { TeamDetailDto } from '@/api/dto'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { TeamSettingsFrame } from '@/components/team/TeamSettingsFrame'
import { paths } from '@/config/paths'

function DeleteTeam({ team }: { team: TeamDetailDto }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  // The cache and the toast at hook level: they hold even once the page is gone.
  const deleteMutation = useDeleteTeam({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
        queryClient.removeQueries({ queryKey: getGetTeamQueryKey(team.slug) })
        notifications.show({ message: i18next.t('teams.notifications.deleted'), color: 'green' })
      },
    },
  })

  const handleDelete = () => {
    deleteMutation.mutate(
      { teamSlug: team.slug },
      {
        onSuccess: () => navigate(paths.teams()),
        // Refused (a migrated team): the toast says why.
        onError: () => setShowDeleteConfirm(false),
      }
    )
  }

  return (
    <>
      <Text size="sm" c="dimmed">
        {t('teams.settings.dangerZone.description')}
      </Text>
      <Button variant="outline" color="danger" mt="md" onClick={() => setShowDeleteConfirm(true)}>
        {t('teams.settings.dangerZone.deleteTeam')}
      </Button>
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title={t('teams.settings.dangerZone.deleteTeam')}
        message={
          <Trans
            i18nKey="teams.settings.dangerZone.deleteWarning"
            values={{ teamName: team.name }}
            components={{ strong: <strong /> }}
          />
        }
        confirmText={t('teams.settings.dangerZone.confirmDelete')}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </>
  )
}

export function TeamSettingsDeletePage() {
  return (
    <TeamSettingsFrame subject="delete">{(team) => <DeleteTeam team={team} />}</TeamSettingsFrame>
  )
}
