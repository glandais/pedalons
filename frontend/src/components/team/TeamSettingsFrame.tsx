import type { ReactNode } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Anchor, Box, Button, Center, Stack, Text, Title } from '@mantine/core'
import { IconArrowLeft } from '@tabler/icons-react'
import type { TeamDetailDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { useCanonicalPath } from '@/hooks/useCanonicalPath'
import { useMediaMatch } from '@/hooks/useResponsive'
import { teamAdminLeavesTo } from '@/pages/team/teamAdminData'
import { useTeamSettingsData } from '@/pages/team/teamSettingsData'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import { LoadingPage } from '../common/LoadingSpinner'
import { PrefetchLink } from '../common/PrefetchLink'
import { TeamAdminLayout } from './TeamAdminLayout'
import { TEAM_SETTINGS_ITEMS, type TeamSettingsSubject } from './teamSettingsNav'

interface TeamSettingsGateProps {
  /** The page's own address, to which the URL is rewritten. */
  canonical: (slug: string) => string
  children: (team: TeamDetailDto) => ReactNode
}

/** The team of a settings page: loading, failure, and who may be there. */
export function TeamSettingsGate({ canonical, children }: TeamSettingsGateProps) {
  const { t } = useTranslation()
  const { teamSlug } = useParams<{ teamSlug: string }>()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const { data: team, isLoading } = useTeamSettingsData(teamSlug)
  useCanonicalPath(team ? canonical(team.slug) : undefined)

  if (isLoading) {
    return <LoadingPage message={t('loading')} />
  }

  // `!team` alone: a failed background refresh must not remove a form being filled.
  if (!team) {
    return (
      <Box maw={672} mx="auto" px={{ base: 'md', sm: 'lg' }} py="xl">
        <Center py="xl">
          <Stack align="center">
            <Title order={1}>{t('error.loading')}</Title>
            <Text c="dimmed" mb="lg">
              {t('teams.settings.error.loadFailed')}
            </Text>
            <Button component={PrefetchLink} to={paths.teams()}>
              {t('teams.detail.notFound.backToTeams')}
            </Button>
          </Stack>
        </Center>
      </Box>
    )
  }

  const leavesTo = teamAdminLeavesTo(team, isPlatformAdmin)
  if (leavesTo) {
    return <Navigate to={leavesTo} replace />
  }

  return (
    <TeamAdminLayout team={team} currentTab="settings">
      {children(team)}
    </TeamAdminLayout>
  )
}

/** The page of one subject: the way back to the index, its title, then its content. */
export function TeamSettingsFrame({
  subject,
  children,
}: {
  subject: TeamSettingsSubject
  children: (team: TeamDetailDto) => ReactNode
}) {
  const { t } = useTranslation()
  const item = TEAM_SETTINGS_ITEMS[subject]
  const coarse = useMediaMatch('(pointer: coarse)')

  return (
    <TeamSettingsGate canonical={item.to}>
      {(team) => (
        <Box maw={672}>
          <Anchor
            component={PrefetchLink}
            to={paths.teamSettings(team.slug)}
            size="sm"
            // Named like the settings tab above it.
            data-testid="team-settings-back"
            mih={coarse ? 44 : undefined}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <IconArrowLeft size={16} aria-hidden />
            {t('teams.admin.tabs.settings')}
          </Anchor>
          <Title order={2} mb="xs">
            {t(item.labelKey)}
          </Title>
          {children(team)}
        </Box>
      )}
    </TeamSettingsGate>
  )
}
