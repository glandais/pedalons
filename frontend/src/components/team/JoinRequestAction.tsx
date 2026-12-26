import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Button, Group, Text } from '@mantine/core'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { useTeamAccess } from '@/lib/teamAccess'
import { useAuthStore, selectIsAuthenticated } from '@/store/authStore'
import { useFormattedDate } from '@/utils/dateFormat'
import { JoinRequestStatus, type TeamDetailDto } from '@/api/dto'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { JoinRequestModal } from './JoinRequestModal'
import { useJoinRequestActions } from './useJoinRequestActions'

/**
 * The team header's call for a visible team that does not open to free joining
 * (docs/LEDGER_*.md API-341): ask to join, then « Demande envoyée » with its withdrawal, or the
 * date from which one may ask again after a refusal. Nothing for a member, a private team or a
 * team anyone may join.
 */
export function JoinRequestAction({ team }: { team: TeamDetailDto }) {
  const { t } = useTranslation()
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  const { isMember } = useTeamAccess(team)
  const { formatDate, isGuessedTimezone } = useFormattedDate()
  const { send, isSending, withdraw, isWithdrawing } = useJoinRequestActions(team.slug)
  const [asking, setAsking] = useState(false)
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false)

  if (isMember || team.visibility === 'TEAM' || team.joinable) return null

  if (!isAuthenticated) {
    return (
      <Button
        component={PrefetchLink}
        to={paths.login()}
        state={{ from: { pathname: paths.team(team.slug), search: '' } }}
      >
        {t('teams.joinRequest.open')}
      </Button>
    )
  }

  const request = team.joinRequest

  if (request?.status === JoinRequestStatus.DECLINED) {
    return (
      <Box maw={360}>
        <Text size="sm" c="dimmed" suppressHydrationWarning={isGuessedTimezone}>
          {t('teams.joinRequest.declined', { date: formatDate(request.retryAt) })}
        </Text>
      </Box>
    )
  }

  if (request?.status === JoinRequestStatus.PENDING) {
    return (
      <Group gap="sm">
        <Text size="sm" c="dimmed">
          {t('teams.joinRequest.pending')}
        </Text>
        <Button variant="default" onClick={() => setConfirmingWithdraw(true)}>
          {t('teams.joinRequest.withdraw')}
        </Button>
        <ConfirmDialog
          isOpen={confirmingWithdraw}
          onClose={() => setConfirmingWithdraw(false)}
          onConfirm={() => withdraw(() => setConfirmingWithdraw(false))}
          title={t('teams.joinRequest.withdraw')}
          message={t('teams.joinRequest.withdrawConfirm')}
          confirmText={t('teams.joinRequest.withdraw')}
          cancelText={t('teams.joinRequest.withdrawKeep')}
          isLoading={isWithdrawing}
          variant="warning"
        />
      </Group>
    )
  }

  return (
    <>
      <Button onClick={() => setAsking(true)}>{t('teams.joinRequest.open')}</Button>
      <JoinRequestModal
        opened={asking}
        onClose={() => setAsking(false)}
        teamName={team.name}
        onSend={send}
        isSending={isSending}
      />
    </>
  )
}
