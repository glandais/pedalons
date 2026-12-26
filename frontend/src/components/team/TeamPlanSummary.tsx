import { useTranslation } from 'react-i18next'
import { Anchor, Stack, Text, Title } from '@mantine/core'
import type { TeamDetailDto } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { paths } from '@/config/paths'
import { isTeamFull } from './memberLimitRules'
import { TeamFullNotice } from './TeamMemberLimit'

export type TeamPlan = Pick<TeamDetailDto, 'tier' | 'memberCount' | 'memberLimit'>

/**
 * The team's plan as its administration reads it: what it is, how full the team is, and whom to
 * write to (docs/LEDGER_*.md WEB-414). Only the platform administration changes a plan, so there is
 * no field here, not even a disabled one. Pending invitations are not counted: this page does not
 * load them, the members page does.
 */
export function TeamPlanSummary({ plan }: { plan: TeamPlan }) {
  const { t } = useTranslation()
  const { tier, memberCount, memberLimit } = plan
  const members =
    memberLimit != null
      ? t('teams.memberLimit.counter', { current: memberCount, limit: memberLimit })
      : t('teams.settings.plan.members', { count: memberCount })

  return (
    <Stack gap="xs" data-testid="team-plan">
      <Title order={3} size="h4">
        {t('teams.settings.plan.summary', { plan: t(`teams.tier.${tier}`), members })}
      </Title>
      <Text size="sm" c="dimmed">
        {t('teams.settings.platformAdmin.tierHint')}
      </Text>
      {memberLimit != null &&
        (isTeamFull(plan) ? (
          <TeamFullNotice limit={memberLimit} current={memberCount} canContact />
        ) : (
          <Anchor
            component={PrefetchLink}
            to={paths.support()}
            size="sm"
            style={{ alignSelf: 'flex-start' }}
          >
            {t('teams.memberLimit.contact')}
          </Anchor>
        ))}
    </Stack>
  )
}
