import { useState } from 'react'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { useNavigate } from 'react-router-dom'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { Stack, Group, Button, Box, ActionIcon, Tooltip } from '@mantine/core'
import { IconLogout, IconSettings } from '@tabler/icons-react'
import { useResponsive } from '@/hooks/useResponsive'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { useLeaveTeam, getGetMembersQueryKey } from '@/api/endpoints/team-members/team-members'
import { useAuth } from '../../hooks/useAuth'
import { useFavicon } from '../../hooks/useFavicon'
import { useTeamNavItems } from '@/hooks/useNavItems'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { NavButtons } from '../common/NavButtons'
import { ShareButton } from '../common/ShareButton'
import { VisibilityBadge } from '../card/common'
import { TeamAvatar } from './TeamAvatar'
import { TeamSwitcher } from './TeamSwitcher'
import { invalidateTeamSwitcher } from './teamSwitcherData'
import { useJoinTeamAction } from './useJoinTeamAction'
import { JoinRequestAction } from './JoinRequestAction'
import type { TeamDetailDto } from '@/api/dto'
import { paths } from '@/config/paths'
import { useTeamAccess } from '@/lib/teamAccess'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { TeamFullNotice } from './TeamMemberLimit'
import { isTeamFull } from './memberLimitRules'

interface TeamLayoutProps {
  team: TeamDetailDto
  /** Tab identifier (`useTeamNavItems`): 'dashboard', 'agenda', 'posts', 'routes', 'about'…, or a page slug */
  currentTab: string
  /** `currentTab` is a custom page's slug, which may read like a section's id (a page « Agenda »). */
  onCustomPage?: boolean
  children: React.ReactNode
  /** Under the name: the dashboard puts the reader's role and the member count there. */
  meta?: React.ReactNode
  /** The dashboard's « Créer ▾ »: after joining or leaving, before « Gérer » and « Partager » (docs/LEDGER_*.md WEB-208). On a phone it takes a full row of its own under the header, as the app does. */
  actions?: React.ReactNode
}

export function TeamLayout({
  team,
  currentTab,
  onCustomPage,
  children,
  meta,
  actions,
}: TeamLayoutProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuth()
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const { isMobile } = useResponsive()

  // Set favicon to team logo
  useFavicon(team.about?.assets?.logo?.imageUrl?.replace('{size}', String(128)))

  // Joining and leaving follow the real membership; the administration entry, the rights a
  // platform admin holds everywhere (docs/LEDGER_*.md API-137).
  const { isMember, isOrganizer } = useTeamAccess(team)
  // `joinable` is what UserTeamAccessChecker enforces; without it the button only earns a 403.
  const canJoin = isAuthenticated && !isMember && team.visibility !== 'TEAM' && team.joinable
  // A full free team refuses the join (TEAM_MEMBER_LIMIT_REACHED, docs/LEDGER_*.md BILL-10): the
  // button gives way to the reason. A platform admin is exempt from the cap and keeps the button.
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const joinBlockedByLimit = canJoin && isTeamFull(team) && !isPlatformAdmin

  // The same call and refresh as the team card's button (R13).
  const joinAction = useJoinTeamAction(team.slug)
  const leaveMutation = useLeaveTeam()

  const handleLeave = () => {
    leaveMutation.mutate(
      { teamSlug: team.slug },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(team.slug) })
          queryClient.invalidateQueries({ queryKey: getGetMembersQueryKey(team.slug) })
          invalidateTeamSwitcher(queryClient)
          invalidateTeamDashboard(queryClient, team.slug)
          navigate(paths.teams())
        },
        // The last administrator is refused (LAST_ADMIN, docs/LEDGER_*.md WEB-288): the toast says why.
        onError: () => setShowLeaveConfirm(false),
      }
    )
  }

  // Tab list (shared with the breadcrumb dropdown as the single source of truth)
  const tabs = useTeamNavItems(team)

  return (
    <Stack>
      {/* Team Header */}
      {/* Kept under ~120px so the first real content is visible without scrolling */}
      <Group align="center" wrap="nowrap" gap="sm">
        <TeamAvatar team={team} size="lg" />
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Group justify="space-between" align="center" wrap="wrap" gap="sm">
            {/* The role and member count stay under the name: on a phone the actions wrap below
                both, never between them */}
            <Stack gap={4} style={{ minWidth: 0 }}>
              <Group gap="sm" style={{ minWidth: 0 }}>
                <TeamSwitcher team={team} section={onCustomPage ? undefined : currentTab} />
                <VisibilityBadge visibility={team.visibility} />
              </Group>
              {meta}
            </Stack>

            <Group gap="sm">
              {joinBlockedByLimit && team.memberLimit != null && (
                <Box maw={360}>
                  <TeamFullNotice
                    limit={team.memberLimit}
                    canContact={false}
                    current={team.memberCount}
                  />
                </Box>
              )}

              {canJoin && !joinBlockedByLimit && (
                <Button onClick={joinAction.join} loading={joinAction.isPending}>
                  {joinAction.isPending
                    ? t('teams.detail.actions.joining')
                    : t('teams.detail.actions.join')}
                </Button>
              )}

              <JoinRequestAction team={team} />

              {isMember &&
                (isMobile ? (
                  // On a phone the label crowded the team's name: an icon, named for assistive tech.
                  <Tooltip label={t('teams.detail.actions.leave')}>
                    <ActionIcon
                      variant="default"
                      size="input-sm"
                      aria-label={t('teams.detail.actions.leave')}
                      onClick={() => setShowLeaveConfirm(true)}
                    >
                      <IconLogout size={18} />
                    </ActionIcon>
                  </Tooltip>
                ) : (
                  <Button variant="default" onClick={() => setShowLeaveConfirm(true)}>
                    {t('teams.detail.actions.leave')}
                  </Button>
                ))}

              {!isMobile && actions}

              {isOrganizer &&
                (isMobile ? (
                  // On a phone an icon, like « Quitter », named for assistive tech; the app's gear (docs/LEDGER_*.md WEB-208).
                  <Tooltip label={t('teams.detail.actions.admin')}>
                    <ActionIcon
                      component={PrefetchLink}
                      to={paths.teamAdmin(team.slug)}
                      variant="default"
                      size="input-sm"
                      aria-label={t('teams.detail.actions.admin')}
                    >
                      <IconSettings size={18} />
                    </ActionIcon>
                  </Tooltip>
                ) : (
                  <Button
                    variant="default"
                    component={PrefetchLink}
                    to={paths.teamAdmin(team.slug)}
                  >
                    {t('teams.detail.actions.admin')}
                  </Button>
                ))}

              <ShareButton title={team.name} />
            </Group>
          </Group>
        </Box>
      </Group>
      {isMobile && actions}

      {/* Team Navigation */}
      <NavButtons items={tabs} currentId={currentTab} label={t('nav.landmark.team')} />

      {/* Page Content */}
      <div>{children}</div>

      {/* Leave Team Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        onConfirm={handleLeave}
        title={t('teams.detail.actions.leave')}
        message={t('teams.detail.actions.confirmLeave')}
        confirmText={t('teams.detail.actions.leave')}
        variant="warning"
        isLoading={leaveMutation.isPending}
      />
    </Stack>
  )
}
