import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { paths } from '../../config/paths'
import { Box, Stack, Text, Title } from '@mantine/core'
import { TeamForm } from '../../components/team/TeamForm'
import { TeamDetailDto, Visibility } from '@/api/dto'
import { defaultMedia } from '@/lib/apiUtils'
import { getAppConfig } from '../../config/appConfig'
import { useTeamFormData } from './teamFormData'

export function CreateTeamPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const config = getAppConfig()
  const { data: teamsData } = useTeamFormData()

  useEffect(() => {
    if (config?.singleTeam && teamsData && teamsData.total > 0) {
      navigate(paths.teams())
    }
  }, [config, teamsData, navigate])

  const handleSuccess = (team: TeamDetailDto) => {
    navigate(paths.team(team.slug))
  }

  const initialValues = {
    name: '',
    media: defaultMedia(),
    visibility: Visibility.TEAM,
    // Teams are born joinable (docs/LEDGER_*.md API-228); the choice only shows once public.
    joinable: true,
    enableTrips: true,
    enableAds: true,
    enablePosts: true,
    enableRides: true,
    enableRoutes: true,
    // The one enable_* that starts off: opening the roster to every member is a decision, not a
    // default. Matches the column's DEFAULT FALSE.
    enableMemberDirectory: false,
    // Posts start signed by the team, as the column's DEFAULT TRUE (docs/LEDGER_*.md API-6)
    postsAsTeamByDefault: true,
    enableGroupCapacity: true,
    enableGroupLeader: true,
    enableRideStories: true,
    enableRollCall: false,
  }

  return (
    <Box maw={672} mx="auto" px={{ base: 'md', sm: 'lg' }} py="xl">
      <Stack gap="xs">
        <Title order={1}>{t('teams.create.title')}</Title>
        <Text c="dimmed">{t('teams.create.subtitle')}</Text>
      </Stack>

      <TeamForm onSuccess={handleSuccess} initialValues={initialValues} />
    </Box>
  )
}
