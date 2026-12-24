import { useParams, Navigate, useNavigate } from 'react-router-dom'
import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { Container, Stack, Text, Title } from '@mantine/core'
import {
  useCreateTemplate,
  getListTemplatesQueryKey,
} from '@/api/endpoints/ride-templates/ride-templates'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { RideTemplateEditor } from '../../components/ridetemplate/RideTemplateEditor'
import { Status, type IncompatibleRouteDto, type RideTemplateRequest } from '@/api/dto'
import { paths } from '@/config/paths'
import { useCreateRideTemplateFormData } from './rideTemplateFormData'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'

export function CreateRideTemplatePage() {
  const { teamSlug } = useParams<{ teamSlug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: team, isLoading: isLoadingTeam } = useCreateRideTemplateFormData(teamSlug)

  const createMutation = useCreateTemplate()
  const { t } = useTranslation()
  // A public template on « Équipe » routes: confirm, then replay raising them (decision D5).
  const alignment = useVisibilityAlignment('template', createMutation.isPending)
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)

  useCanonicalPath(team ? paths.rideTemplateNew(team.slug) : undefined)

  if (isLoadingTeam) {
    return <LoadingPage message={t('loading')} />
  }

  if (!team) {
    return <Navigate to={paths.teams()} replace />
  }

  const canCreate = teamAccess(team, isPlatformAdmin).isOrganizer

  if (!canCreate) {
    return <Navigate to={paths.rideTemplates(teamSlug!)} replace />
  }

  const initialValues = {
    name: '',
    markdown: '',
    visibility: team.defaultContentVisibility,
    status: Status.PUBLISHED,
    groups: [
      {
        name: t('rideTemplates.form.groups.defaultName', { number: 1 }),
      },
    ],
  }

  const handleSubmit = (data: RideTemplateRequest, raised?: IncompatibleRouteDto[]) => {
    createMutation.mutate(
      {
        teamSlug: teamSlug!,
        data: raised ? { ...data, alignVisibility: true } : data,
      },
      {
        onSuccess: () => {
          navigate(paths.rideTemplates(teamSlug!))
          queryClient.invalidateQueries({ queryKey: getListTemplatesQueryKey(teamSlug!) })
          invalidateTeamDashboard(queryClient, teamSlug!)
          raised?.forEach((route) => invalidateRouteQueries(queryClient, teamSlug!, route.slug))
          notifications.show({ message: t('rideTemplates.notifications.created'), color: 'green' })
        },
        onError: (error) => alignment.offer(error, (routes) => handleSubmit(data, routes)),
      }
    )
  }

  return (
    <Container size="sm" py="xl">
      <Stack gap="xs">
        <Title order={1}>{t('rideTemplates.create.title')}</Title>
        <Text c="dimmed">{t('rideTemplates.create.subtitle', { teamName: team.name })}</Text>
      </Stack>

      <RideTemplateEditor
        team={team}
        teamSlug={teamSlug!}
        initialValues={initialValues}
        onSubmit={(data) => handleSubmit(data)}
        onCancel={() => navigate(paths.rideTemplates(teamSlug!))}
        isPending={createMutation.isPending}
        submitButtonText={t('rideTemplates.create.button')}
      />
      {alignment.dialog}
    </Container>
  )
}
