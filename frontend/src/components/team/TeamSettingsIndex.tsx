import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, NavLink, Paper, Stack, Text } from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import {
  useGetTeamCommentWebhook,
  useGetTeamWebhook,
} from '@/api/endpoints/team-webhook/team-webhook'
import { Visibility, type TeamDetailDto } from '@/api/dto'
import { LIST_REQUEST } from '@/lib/listQuery'
import { hasRides, hasTrips } from '@/lib/teamModules'
import { zoneCityOf } from '@/utils/zoneLabel'
import { PrefetchLink } from '../common/PrefetchLink'
import { WebhookState } from './TeamWebhookSettings'
import { TEAM_SETTINGS_GROUPS, type TeamSettingsSubject } from './teamSettingsNav'

/** What each webhook configured says of itself; the index reads them without a toast. */
function WebhooksSummary({ teamSlug }: { teamSlug: string }) {
  const { t } = useTranslation()
  const announcements = useGetTeamWebhook(teamSlug, { request: LIST_REQUEST })
  const comments = useGetTeamCommentWebhook(teamSlug, { request: LIST_REQUEST })

  if ((announcements.isError && !announcements.data) || (comments.isError && !comments.data)) {
    return t('teams.settings.index.webhookUnknown')
  }
  if (!announcements.data || !comments.data) return null

  const lines = [
    { label: t('teams.settings.index.announcements'), webhook: announcements.data },
    { label: t('teams.settings.index.comments'), webhook: comments.data },
  ].filter(({ webhook }) => webhook.configured)

  if (lines.length === 0) return t('teams.settings.index.noWebhook')
  // The spaces are for screen readers, which read the row as one name.
  return lines.map(({ label, webhook }) => (
    <Box component="span" display="block" key={label}>
      {label} <WebhookState webhook={webhook} />{' '}
    </Box>
  ))
}

function useSubjectStates(team: TeamDetailDto): Record<TeamSettingsSubject, ReactNode> {
  const { t, i18n } = useTranslation()

  const departures = `${team.defaultStartPlace?.name ?? t('teams.settings.index.noDefaultPlace')} · ${t(
    'timezone.zoneMention',
    { ofCity: zoneCityOf(team.timezone, i18n.language) }
  )}`

  const join =
    team.visibility === Visibility.TEAM
      ? t('teams.settings.index.joinInvitation')
      : team.joinable
        ? t('teams.settings.index.joinFree')
        : t('teams.settings.index.joinRequest')

  const features = [
    team.enableRoutes && t('teams.dashboard.admin.feature.routes'),
    hasRides(team) && t('teams.dashboard.admin.feature.rides'),
    hasTrips(team) && t('teams.dashboard.admin.feature.trips'),
    team.enablePosts && t('teams.dashboard.admin.feature.posts'),
    team.enableAds && t('teams.dashboard.admin.feature.ads'),
  ]
    .filter((label): label is string => !!label)
    .map((label) => label.toLocaleLowerCase(i18n.language))
    .join(', ')

  const members =
    team.memberLimit != null
      ? t('teams.memberLimit.counter', { current: team.memberCount, limit: team.memberLimit })
      : t('teams.settings.plan.members', { count: team.memberCount })

  return {
    identity: t('teams.settings.index.identity', { name: team.name }),
    departures,
    visibility: `${t(
      `visibility.${team.visibility.toLowerCase() as Lowercase<Visibility>}`
    )} · ${join}`,
    features: features
      ? features.charAt(0).toLocaleUpperCase(i18n.language) + features.slice(1)
      : t('teams.settings.index.noFeature'),
    plan: `${t(`teams.tier.${team.tier}`)} · ${members}`,
    webhooks: <WebhooksSummary teamSlug={team.slug} />,
    delete: t('teams.settings.index.delete'),
  }
}

/** The team's settings, one row per subject with where it stands (docs/LEDGER_*.md WEB-414). */
export function TeamSettingsIndex({ team }: { team: TeamDetailDto }) {
  const { t } = useTranslation()
  const states = useSubjectStates(team)

  return (
    <Stack maw={760} mt="lg">
      {TEAM_SETTINGS_GROUPS.map((items) => (
        <Paper
          key={items[0]!.subject}
          withBorder
          radius="md"
          component="ul"
          m={0}
          p={0}
          style={{ overflow: 'hidden', listStyle: 'none' }}
        >
          {items.map((item, index) => {
            const Icon = item.icon
            const danger = item.subject === 'delete' ? 'var(--mantine-color-red-text)' : undefined
            return (
              <Box
                component="li"
                key={item.subject}
                style={{
                  borderTop:
                    index > 0 ? '1px solid var(--mantine-color-default-border)' : undefined,
                }}
              >
                <NavLink
                  component={PrefetchLink}
                  to={item.to(team.slug)}
                  label={
                    <>
                      <Text span inherit c={danger}>
                        {t(item.labelKey)}
                      </Text>{' '}
                    </>
                  }
                  description={states[item.subject]}
                  leftSection={
                    <Box c={danger} display="flex">
                      <Icon size={20} stroke={1.5} />
                    </Box>
                  }
                  rightSection={<IconChevronRight size={16} />}
                  py="sm"
                  mih={44}
                  style={{ overflowWrap: 'anywhere' }}
                />
              </Box>
            )
          })}
        </Paper>
      ))}
    </Stack>
  )
}
