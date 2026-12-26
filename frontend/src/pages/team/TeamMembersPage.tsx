import { useState, useCallback } from 'react'
import { refreshRideTemplates } from '@/lib/rideTemplateCache'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { useParams, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useCanonicalPath } from '../../hooks/useCanonicalPath'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { paths } from '../../config/paths'
import { IconLink, IconPlus, IconSend, IconUsers } from '@tabler/icons-react'
import {
  Alert,
  Box,
  Button,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useGetTeam, getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import {
  useUpdateMemberRole,
  useRemoveMember,
  getGetMembersQueryKey,
  getGetMembersPushReachQueryKey,
} from '@/api/endpoints/team-members/team-members'
import {
  useInvite,
  useListInvitations,
  getListInvitationsQueryKey,
} from '@/api/endpoints/team-invitations/team-invitations'

import { useAuth } from '../../hooks/useAuth'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { TeamMemberList, TeamMemberListSkeleton } from '../../components/team/TeamMemberList'
import { TeamAdminLayout } from '../../components/team/TeamAdminLayout'
import { TeamUnavailable } from '../../components/team/TeamUnavailable'
import { EmptyState } from '../../components/common/EmptyState'
import { OutOfRangeState } from '../../components/common/OutOfRangeState'
import { QueryStateBoundary } from '../../components/common/QueryStateBoundary'
import { FilteredEmptyState } from '../../components/common/FilteredEmptyState'
import { searchFilter } from '../../components/common/filteredEmpty'
import { ResultCount } from '../../components/common/ResultCount'
import { TeamInvitationList } from '../../components/team/TeamInvitationList'
import { TeamInviteLinkModal } from '../../components/team/TeamInviteLinkModal'
import { TeamJoinRequestList } from '../../components/team/TeamJoinRequestList'
import { MembersPushReach } from '../../components/team/MembersPushReach'
import { MemberExportButton } from '../../components/team/MemberExportButton'
import { SearchInput } from '../../components/common/SearchInput'
import { InvitationStatus, TeamRole } from '@/api/dto'
import { Pagination } from '../../components/common/Pagination'
import { useDebouncedSearch } from '../../hooks/useDebouncedSearch'
import { useScrollToListTop } from '../../hooks/useScrollToListTop'
import { teamAdminLeavesTo } from './teamAdminData'
import { useTeamMembersData } from './teamMembersData'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'
import { TeamFullNotice, TeamMemberCounter } from '../../components/team/TeamMemberLimit'
import { isInvitationBlocked } from '../../components/team/memberLimitRules'
import { readState } from '@/lib/listQuery'

export function TeamMembersPage() {
  const { t } = useTranslation()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const { teamSlug } = useParams<{ teamSlug: string }>()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  // « Inviter » on the team dashboard lands here with the dialog open: router state on the web
  // (`OPEN_INVITE_STATE`), `?invite=1` in a link — the parameter the mobile app's own members
  // screen reads too (mobile `teamAdminMembersInviteLocation`, docs/LEDGER_*.md MOB-167).
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [showAddMember, setShowAddMember] = useState(
    () =>
      !!(location.state as { openInvite?: boolean } | null)?.openInvite ||
      searchParams.get('invite') === '1'
  )
  const [selectedRole, setSelectedRole] = useState<TeamRole>(TeamRole.MEMBER)
  const [inviteEmail, setInviteEmail] = useState('')
  const [showInviteLink, setShowInviteLink] = useState(false)

  const { filters, setFilters, members, totalPages } = useTeamMembersData(teamSlug)
  const { data: membersData } = members
  const commitSearch = useCallback(
    (value: string) => setFilters({ search: value || undefined }),
    [setFilters]
  )
  const [search, setSearch] = useDebouncedSearch(filters.search ?? '', commitSearch)
  const { listTopRef, scrollToListTop } = useScrollToListTop()

  const teamQuery = useGetTeam(teamSlug!, {
    query: { enabled: !!teamSlug },
  })
  const { data: team, isLoading: isLoadingTeam } = teamQuery

  const updateRoleMutation = useUpdateMemberRole()
  const removeMemberMutation = useRemoveMember()
  const inviteMutation = useInvite()
  // The same query (and cache entry) as the list below: pending invitations fill the team too.
  // Read only for an administrator (the endpoint answers 403 to anyone else, and the error toast
  // would show before the redirect). `total`, not the page length: the list is paginated. It may
  // slightly over-count (expired invitations not yet swept, addresses already in the team); the
  // server has the last word.
  const canReadInvitations = !!team && teamAccess(team, isPlatformAdmin).isAdmin
  const pendingInvitations =
    useListInvitations(
      teamSlug!,
      { status: InvitationStatus.PENDING },
      { query: { enabled: !!teamSlug && canReadInvitations } }
    ).data?.total ?? 0

  useCanonicalPath(team ? paths.teamAdminMembers(team.slug) : undefined)

  if (isLoadingTeam) {
    return <LoadingPage message={t('loading')} />
  }

  if (!team) {
    return <TeamUnavailable query={teamQuery} />
  }

  // Only admins can see member list
  const leavesTo = teamAdminLeavesTo(team, isPlatformAdmin)
  if (leavesTo) {
    return <Navigate to={leavesTo} replace />
  }

  // A platform admin is exempt from the cap (TeamMemberLimit on the backend, docs/LEDGER_*.md
  // BILL-10); for everyone else a full free team takes no new invitation.
  const inviteBlockedByLimit = isInvitationBlocked(team, pendingInvitations) && !isPlatformAdmin

  const closeInviteModal = () => {
    setShowAddMember(false)
    setSelectedRole(TeamRole.MEMBER)
    setInviteEmail('')
  }

  // The address is the only field, and the server is the authority on it (@Email). This is just the
  // cheap check that spares a round trip on an obviously malformed entry.
  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())

  const handleInvite = () => {
    if (!teamSlug || !emailLooksValid) return
    inviteMutation.mutate(
      { teamSlug, data: { email: inviteEmail.trim(), role: selectedRole } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey(teamSlug) })
          notifications.show({
            message: i18next.t('teams.invitations.sent', { email: inviteEmail.trim() }),
            color: 'green',
          })
          closeInviteModal()
        },
        // No Alert here on purpose: axiosMutator already raises a toast carrying the translated
        // errors.api.<CODE>, and a second copy inside the modal is the doubling this codebase
        // already gets wrong elsewhere. What the modal owes the admin is the address they typed,
        // which stays put so a typo can be corrected rather than retyped.
      }
    )
  }

  const handleUpdateRole = (memberId: string, role: TeamRole) => {
    if (!teamSlug) return
    updateRoleMutation.mutate(
      { teamSlug: teamSlug, memberId, data: { role } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMembersQueryKey(teamSlug) })
          invalidateTeamDashboard(queryClient, teamSlug)
        },
      }
    )
  }

  const handleRemoveMember = (memberId: string) => {
    if (!teamSlug) return
    removeMemberMutation.mutate(
      { teamSlug: teamSlug, memberId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(teamSlug) })
          queryClient.invalidateQueries({ queryKey: getGetMembersQueryKey(teamSlug) })
          queryClient.invalidateQueries({ queryKey: getGetMembersPushReachQueryKey(teamSlug) })
          // A template no longer keeps them as a captain (docs/LEDGER_*.md API-339)
          refreshRideTemplates(queryClient, teamSlug)
          invalidateTeamDashboard(queryClient, teamSlug)
          notifications.show({
            message: i18next.t('teams.notifications.memberRemoved'),
            color: 'green',
          })
        },
      }
    )
  }

  return (
    <TeamAdminLayout team={team} currentTab="members">
      <Box>
        <Group justify="space-between" mb="lg">
          <Group gap="sm" align="baseline">
            <Title order={2}>{t('teams.admin.tabs.members')}</Title>
            {team.memberLimit != null && (
              <Text c="dimmed" size="sm">
                <TeamMemberCounter
                  current={team.memberCount}
                  limit={team.memberLimit}
                  pendingInvitations={pendingInvitations}
                />
              </Text>
            )}
          </Group>
          <Group gap="sm">
            <MemberExportButton team={team} />
            {/* Open on a full team too: the cap applies when each person joins. */}
            <Button
              variant="default"
              onClick={() => setShowInviteLink(true)}
              leftSection={<IconLink size={16} />}
            >
              {t('teams.inviteLink.open')}
            </Button>
            <Button
              onClick={() => setShowAddMember(true)}
              leftSection={<IconPlus size={16} />}
              disabled={inviteBlockedByLimit}
            >
              {t('teams.invitations.invite')}
            </Button>
          </Group>
        </Group>

        {inviteBlockedByLimit && team.memberLimit != null && (
          <Alert color="yellow" variant="light" mb="lg">
            <TeamFullNotice
              limit={team.memberLimit}
              canContact
              current={team.memberCount}
              pendingInvitations={pendingInvitations}
            />
          </Alert>
        )}

        {/* Below the redirect above: only the team's administrators ever read the requests. */}
        <TeamJoinRequestList team={team} />
        <MembersPushReach teamSlug={team.slug} />

        <Group align="flex-end" mb="lg">
          <SearchInput
            id="members-search"
            value={search}
            onChange={setSearch}
            placeholder={t('teams.detail.members.search.placeholder')}
            label={t('teams.detail.members.search.label')}
          />
          {/* No visible label, like the search beside it: the two fields line up (C6). */}
          <Select
            aria-label={t('teams.detail.members.filterRole')}
            value={filters.role ?? null}
            onChange={(value) => setFilters({ role: (value as TeamRole | null) ?? undefined })}
            data={[
              { value: TeamRole.MEMBER, label: t('roles.MEMBER') },
              { value: TeamRole.ORGANIZER, label: t('roles.ORGANIZER') },
              { value: TeamRole.ADMIN, label: t('roles.ADMIN') },
            ]}
            placeholder={t('teams.detail.members.filterRoleAll')}
            clearable
            w={{ base: '100%', sm: 200 }}
          />
        </Group>

        <Box mb="sm">
          <ResultCount total={membersData?.total} resource="members" />
        </Box>

        <QueryStateBoundary
          {...readState(members)}
          onRetry={() => void members.refetch()}
          isRefreshing={members.isPlaceholderData}
          skeleton={<TeamMemberListSkeleton count={5} />}
        >
          {membersData?.members && membersData.members.length > 0 ? (
            <>
              <Box ref={listTopRef}>
                <TeamMemberList
                  members={membersData.members}
                  // The rights the list grants: a platform admin manages the members of any team.
                  currentUserRole={isPlatformAdmin ? TeamRole.ADMIN : (team.role ?? null)}
                  currentUserId={user?.id ?? null}
                  onUpdateRole={handleUpdateRole}
                  onRemoveMember={handleRemoveMember}
                  isUpdating={updateRoleMutation.isPending}
                  isRemoving={removeMemberMutation.isPending}
                />
              </Box>

              <Box mt="xl">
                <Pagination
                  currentPage={filters.page}
                  totalPages={totalPages}
                  onPageChange={(page) => {
                    setFilters({ page })
                    scrollToListTop()
                  }}
                />
              </Box>
            </>
          ) : filters.page > 0 ? (
            <OutOfRangeState onFirstPage={() => setFilters({ page: 0 })} />
          ) : filters.search || filters.role ? (
            <FilteredEmptyState
              resource="members"
              filters={[
                ...(filters.search ? [searchFilter(t, filters.search)] : []),
                ...(filters.role ? [t(`roles.${filters.role}`)] : []),
              ]}
              onClear={() => {
                setSearch('')
                setFilters({ search: undefined, role: undefined, page: 0 })
              }}
            />
          ) : (
            <EmptyState icon={<IconUsers size={48} />} title={t('teams.detail.members.empty')} />
          )}
        </QueryStateBoundary>

        <Box mt="xl">
          <TeamInvitationList teamSlug={teamSlug!} />
        </Box>

        <TeamInviteLinkModal
          teamSlug={teamSlug!}
          opened={showInviteLink}
          onClose={() => setShowInviteLink(false)}
        />

        {/* Invite by e-mail */}
        <Modal
          closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
          opened={showAddMember && !inviteBlockedByLimit}
          onClose={closeInviteModal}
          title={t('teams.invitations.invite')}
          size="md"
        >
          <form
            onSubmit={(event) => {
              event.preventDefault()
              handleInvite()
            }}
          >
            <Stack>
              <Alert color="blue" variant="light">
                {t('teams.invitations.consentNotice')}
              </Alert>
              <TextInput
                type="email"
                label={t('teams.invitations.email')}
                placeholder={t('teams.invitations.emailPlaceholder')}
                description={t('teams.invitations.emailHelp')}
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.currentTarget.value)}
                required
                data-autofocus
              />
              <Select
                label={t('teams.detail.members.role')}
                value={selectedRole}
                onChange={(value) => setSelectedRole(value as TeamRole)}
                data={[
                  { value: TeamRole.MEMBER, label: t('roles.MEMBER') },
                  { value: TeamRole.ORGANIZER, label: t('roles.ORGANIZER') },
                  { value: TeamRole.ADMIN, label: t('roles.ADMIN') },
                ]}
              />
            </Stack>
            <Group mt="md" justify="flex-end">
              <Button
                variant="default"
                onClick={closeInviteModal}
                disabled={inviteMutation.isPending}
              >
                {t('actions.cancelAction')}
              </Button>
              <Button
                type="submit"
                loading={inviteMutation.isPending}
                disabled={!emailLooksValid}
                leftSection={<IconSend size={16} />}
              >
                {t('teams.invitations.send')}
              </Button>
            </Group>
          </form>
        </Modal>
      </Box>
    </TeamAdminLayout>
  )
}
