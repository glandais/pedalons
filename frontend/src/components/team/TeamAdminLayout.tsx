import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Container, Title, Box, Stack, Group, Text } from '@mantine/core'
import {
  IconArrowLeft,
  IconCalendarEvent,
  IconCalendarRepeat,
  IconMapPin,
  IconFileText,
  IconUsers,
  IconSettings,
  IconFlag,
  IconTags,
} from '@tabler/icons-react'
import type { TeamDetailDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { PrefetchLink } from '../common/PrefetchLink'
import { NavButtons, type NavButtonItem } from '../common/NavButtons'
import { useTeamAccess } from '@/lib/teamAccess'
import { TeamAvatar } from './TeamAvatar'

export type AdminTab =
  | 'ride-templates'
  | 'ride-program'
  | 'places'
  | 'tags'
  | 'pages'
  | 'members'
  | 'reports'
  | 'settings'

interface TeamAdminLayoutProps {
  team: TeamDetailDto
  currentTab: AdminTab
  children: React.ReactNode
}

export function TeamAdminLayout({ team, currentTab, children }: TeamAdminLayoutProps) {
  const { t } = useTranslation()

  // A team ORGANIZER or ADMIN, or a platform admin — who administers every team, member or not
  // (docs/LEDGER_*.md API-137).
  const { isAdmin, isOrganizer } = useTeamAccess(team)

  if (!isOrganizer) {
    return <Navigate to={paths.team(team.slug)} replace />
  }

  const tabs: (NavButtonItem & { adminOnly?: boolean })[] = [
    {
      id: 'settings',
      path: paths.teamSettings(team.slug),
      label: t('teams.admin.tabs.settings'),
      icon: IconSettings,
      adminOnly: true,
    },
    {
      id: 'members',
      path: paths.teamAdminMembers(team.slug),
      label: t('teams.admin.tabs.members'),
      icon: IconUsers,
      adminOnly: true,
    },
    {
      id: 'ride-templates',
      path: paths.rideTemplates(team.slug),
      label: t('teams.admin.tabs.rideTemplates'),
      icon: IconCalendarRepeat,
    },
    {
      // A programme of rides from a template (docs/LEDGER_*.md WEB-254).
      id: 'ride-program',
      path: paths.rideProgram(team.slug),
      label: t('teams.admin.tabs.rideProgram'),
      icon: IconCalendarEvent,
    },
    {
      id: 'places',
      path: paths.teamAdminPlaces(team.slug),
      label: t('teams.admin.tabs.places'),
      icon: IconMapPin,
    },
    {
      // The vocabulary is the admins' alone (plan D4); organizers only pick from it.
      id: 'tags',
      path: paths.teamAdminTags(team.slug),
      label: t('teams.admin.tabs.tags'),
      icon: IconTags,
      adminOnly: true,
    },
    {
      id: 'pages',
      path: paths.teamAdminPages(team.slug),
      label: t('teams.admin.tabs.pages'),
      icon: IconFileText,
      adminOnly: true,
    },
    {
      id: 'reports',
      path: paths.teamAdminReports(team.slug),
      label: t('teams.admin.tabs.reports'),
      icon: IconFlag,
    },
  ]

  // Filter tabs based on role.
  const visibleTabs: NavButtonItem[] = tabs.filter((tab) => !tab.adminOnly || isAdmin)

  return (
    <Container size="xl" py="xl">
      {/* Same vertical rhythm as TeamLayout, which wraps its nav row in a Stack */}
      <Stack>
        {/* On a phone the breadcrumb keeps its last two levels only, and the team is not one of them:
            the way out of the administration is a button of its own (docs/LEDGER_*.md WEB-337). */}
        <Button
          component={PrefetchLink}
          to={paths.team(team.slug)}
          hiddenFrom="sm"
          variant="default"
          leftSection={<IconArrowLeft size={16} />}
          style={{ alignSelf: 'flex-start' }}
        >
          {t('teams.admin.backToTeam')}
        </Button>

        {/* Which team (docs/LEDGER_*.md WEB-208): plain text — the breadcrumb is the way back, the button above on a phone. The page's single h1 (WEB-207); the tabs title their sections in h2. */}
        <Group gap="sm" wrap="nowrap" align="center">
          <TeamAvatar team={team} size="lg" decorative />
          <Box style={{ minWidth: 0 }}>
            <Text size="sm" c="dimmed" lineClamp={1}>
              {team.name}
            </Text>
            <Title order={1} size="h2">
              {t('teams.admin.title')}
            </Title>
          </Box>
        </Group>

        {/* Admin Navigation */}
        <NavButtons
          items={visibleTabs}
          currentId={currentTab}
          label={t('nav.landmark.teamAdmin')}
        />

        {/* Page Content */}
        {/* One vertical padding for every tab page (docs/LEDGER_*.md WEB-208): the pages add none. */}
        <Box py="md">{children}</Box>
      </Stack>
    </Container>
  )
}
