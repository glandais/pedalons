import { useState } from 'react'
import { useParams, Navigate, useNavigate } from 'react-router-dom'
import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { Container, Stack, Text, Title } from '@mantine/core'
import { paths } from '../../config/paths'
import {
  useUpdateTemplate,
  getGetTemplateQueryKey,
  getListTemplatesQueryKey,
} from '@/api/endpoints/ride-templates/ride-templates'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { RideTemplateEditor } from '../../components/ridetemplate/RideTemplateEditor'
import type { IncompatibleRouteDto, RideTemplateDto, RideTemplateRequest } from '@/api/dto'
import {
  templateSaveRequest,
  templateToRequest,
  useEditRideTemplateFormData,
} from './rideTemplateFormData'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'

export function EditRideTemplatePage() {
  const { teamSlug, templateSlug } = useParams<{ teamSlug: string; templateSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { team: teamQuery, template: templateQuery } = useEditRideTemplateFormData(
    teamSlug,
    templateSlug
  )
  const { data: team, isLoading: isLoadingTeam } = teamQuery
  const { data: read, isLoading: isLoadingTemplate } = templateQuery
  // The template as the form opened on it: what an emptied field removes is judged on what the form
  // showed. A later read could bring a route or a captain it never showed, and saving would erase it.
  const [opened, setOpened] = useState<RideTemplateDto | undefined>(read)
  if (read && opened?.id !== read.id) setOpened(read)
  const template = read && opened?.id === read.id ? opened : read

  const updateMutation = useUpdateTemplate()
  const { t } = useTranslation()
  // A public template on « Équipe » routes: confirm, then replay raising them (decision D5).
  const alignment = useVisibilityAlignment('template', updateMutation.isPending)
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)

  useCanonicalPath(team && template ? paths.rideTemplateEdit(team.slug, template.slug) : undefined)

  if (isLoadingTeam || isLoadingTemplate) {
    return <LoadingPage message={t('loading')} />
  }

  if (!team) {
    return <Navigate to={paths.teams()} replace />
  }

  if (!template) {
    return <Navigate to={paths.rideTemplates(teamSlug!)} replace />
  }

  const canEdit = teamAccess(team, isPlatformAdmin).isOrganizer

  if (!canEdit) {
    return <Navigate to={paths.rideTemplates(teamSlug!)} replace />
  }

  const handleSubmit = (data: RideTemplateRequest, raised?: IncompatibleRouteDto[]) => {
    const request = templateSaveRequest(data, template, team)
    updateMutation.mutate(
      {
        teamSlug: teamSlug!,
        templateSlug: templateSlug!,
        data: raised ? { ...request, alignVisibility: true } : request,
      },
      {
        onSuccess: () => {
          navigate(paths.rideTemplates(teamSlug!))
          queryClient.invalidateQueries({
            queryKey: getGetTemplateQueryKey(teamSlug!, templateSlug!),
          })
          queryClient.invalidateQueries({ queryKey: getListTemplatesQueryKey(teamSlug!) })
          invalidateTeamDashboard(queryClient, teamSlug!)
          raised?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug!, route.slug))
          notifications.show({ message: t('rideTemplates.notifications.updated'), color: 'green' })
        },
        onError: (error) => alignment.offer(error, (routes) => handleSubmit(data, routes)),
      }
    )
  }

  return (
    <Container size="sm" py="xl">
      <Stack gap="xs">
        <Title order={1}>{t('rideTemplates.edit.title')}</Title>
        <Text c="dimmed">{t('rideTemplates.edit.subtitle')}</Text>
      </Stack>

      <RideTemplateEditor
        key={template.id}
        team={team}
        teamSlug={teamSlug!}
        initialValues={templateToRequest(template)}
        storedGroups={template.groups}
        onSubmit={(data) => handleSubmit(data)}
        onCancel={() => navigate(paths.rideTemplates(teamSlug!))}
        isPending={updateMutation.isPending}
        submitButtonText={t('actions.save')}
      />
      {alignment.dialog}
    </Container>
  )
}
