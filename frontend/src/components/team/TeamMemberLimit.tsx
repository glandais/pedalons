import { useTranslation } from 'react-i18next'
import { Anchor, Text } from '@mantine/core'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'

interface TeamMemberCounterProps {
  current: number
  limit: number
  /** Pending invitations, when the page knows them (the members page does). */
  pendingInvitations?: number
}

/** « 20 / 25 membres », and « …, 5 invitations en cours » when some are pending. */
export function TeamMemberCounter({
  current,
  limit,
  pendingInvitations = 0,
}: TeamMemberCounterProps) {
  const { t } = useTranslation()
  return pendingInvitations > 0
    ? t('teams.memberLimit.counterWithInvitations', { current, limit, count: pendingInvitations })
    : t('teams.memberLimit.counter', { current, limit })
}

interface TeamFullNoticeProps {
  limit: number
  /** A team administrator gets the way to lift the limit; everyone else is sent to them. */
  canContact: boolean
  /** Active members: above `limit`, the team was moved back to the Essentielle plan. */
  current?: number
  /** Pending invitations, when they are what fills the team up. */
  pendingInvitations?: number
}

/** Why nobody more can come in: the team is on the Essentielle plan (plan BILL-10 §3.3). */
export function TeamFullNotice({
  limit,
  canContact,
  current,
  pendingInvitations = 0,
}: TeamFullNoticeProps) {
  const { t } = useTranslation()
  const exceeded = current !== undefined && current > limit
  if (!canContact) {
    return (
      <Text size="sm" c="dimmed">
        {exceeded
          ? t('teams.memberLimit.exceededAskAdmin', { limit })
          : t('teams.memberLimit.fullAskAdmin', { limit })}
      </Text>
    )
  }
  const message = exceeded
    ? t('teams.memberLimit.exceeded', { limit })
    : pendingInvitations > 0
      ? t('teams.memberLimit.fullWithInvitations', { limit })
      : t('teams.memberLimit.full', { limit })
  return (
    <Text size="sm">
      {message}{' '}
      <Anchor component={PrefetchLink} to={paths.support()} size="sm">
        {t('teams.memberLimit.contact')}
      </Anchor>
    </Text>
  )
}
