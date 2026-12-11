import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { groupTitle } from '@/utils/groupTitle'
import { IconAlertTriangle } from '@tabler/icons-react'
import { Alert, Anchor, Badge, Box, Group, Paper, Stack, Text, Title } from '@mantine/core'
import type { RideGroupDto } from '@/api/dto'
import { PracticeBadge } from '@/components/ride/PracticeBadge'
import { GroupJoinActions } from '@/components/ride/group/GroupJoinActions'
import { GroupLeader } from '@/components/ride/group/GroupLeader'
import { GroupPlaces } from '@/components/ride/group/GroupPlaces'
import { LeaveGroupLink } from '@/components/ride/group/LeaveGroupLink'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { withKeptScroll } from '@/lib/reveal'
import type { TrackStroke } from '@/lib/routeColors'
import type { GroupAction } from '@/pages/ride/rideGroupData'

interface RideGroupPanelProps {
  /** The ride's one group (`soloGroup`), or the group chosen in the page's bar. */
  group: RideGroupDto
  /** The ride's one group: the « Groupe » label and its own test id. */
  solo: boolean
  /** `groupAction(ride, group)`: « Rejoindre », « Complet », the reader's own group, or nothing. */
  action: GroupAction
  membership: {
    join: (groupId: string) => void
    leave: (groupId: string) => void
    switchTo?: (groupId: string) => void
    isPending: boolean
  }
  /** « Changer pour » (`canSwitchTo`): the reader is registered in another group. */
  canSwitch?: boolean
  /** « Quitter le groupe » (`groupAction`, or `canLeaveFromGroupPage` for a group chosen). */
  canLeave: boolean
  /** The reader's other group, named with a link to it (a group chosen only). */
  elsewhere?: { name: string; to: string; replace?: boolean }
  /** The join button is stuck at the foot of the screen below md (`.group-join-bar`): not here as well. */
  joinOnWideOnly?: boolean
  /** The stroke of the group's trace on the ride's map (`multiTrackStroke`). */
  trackStroke?: TrackStroke
  /** The « GPS » of a group chosen in the bar; a solo ride's is in the page's header. */
  gps?: ReactNode
  /** Why the last join/leave failed. */
  error?: string
}

/**
 * The group of a solo ride, on the ride's page (ledger WEB-79), or the group chosen in the bar of a
 * ride with several (WEB-310): a ride with one group has no bar, so its page carries what a chosen group
 * has — the group's name and trace colour (a
 * block, not a link), its places, « Rejoindre » or a disabled « Complet », its leader when one is
 * designated; on the reader's own group, the red « Quitter le groupe » link at the foot (a solo
 * ride's « GPS » is in the page's header, docs/LEDGER_*.md WEB-203), as on a group card (docs/LEDGER_*.md WEB-167, R6 and R7). Its figures and participants
 * follow it on the page.
 *
 * A Paper but not a `<section>`, like a group card: the e2e `groupCard()` finds it the same way.
 */
export function RideGroupPanel({
  group,
  solo,
  action,
  membership,
  canSwitch,
  canLeave,
  elsewhere,
  joinOnWideOnly,
  trackStroke,
  gps,
  error,
}: RideGroupPanelProps) {
  const { t } = useTranslation()

  return (
    <Paper
      withBorder
      p="md"
      data-testid={solo ? 'solo-group' : 'group-panel'}
      style={
        group.registered
          ? {
              borderColor: 'var(--mantine-primary-color-filled)',
              boxShadow: '0 0 0 1px var(--mantine-primary-color-filled)',
            }
          : undefined
      }
    >
      <Stack gap="sm">
        <Group justify="space-between" wrap={gps ? 'wrap' : 'nowrap'} align="flex-start" gap="sm">
          <Stack gap={0} style={{ minWidth: 0 }}>
            {solo && (
              <Text size="xs" tt="uppercase" fw={600} c="dimmed">
                {t('rides.detail.groups.soloLabel')}
              </Text>
            )}
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
              {trackStroke && (
                <Box
                  component="span"
                  data-testid="group-track-color"
                  style={{ display: 'inline-flex' }}
                >
                  <TraceSwatch
                    variant="bar"
                    size={20}
                    color={trackStroke.color}
                    dashed={trackStroke.dashed}
                  />
                </Box>
              )}
              <Title order={2} size="h4" style={{ minWidth: 0 }} lineClamp={1}>
                {groupTitle(group.name, t)}
              </Title>
              <PracticeBadge practice={group.practice} />
              {group.registered && (
                <Badge size="sm" color="primary" variant="light" style={{ flexShrink: 0 }}>
                  {t('rides.detail.groups.joined')}
                </Badge>
              )}
            </Group>
          </Stack>
          <Group gap="xs" wrap="wrap" style={{ minWidth: 0, maxWidth: '100%' }}>
            {gps}
            <Box className={joinOnWideOnly ? 'ride-wide-only' : undefined} style={{ minWidth: 0 }}>
              <GroupJoinActions
                action={action}
                group={group}
                membership={membership}
                canSwitch={canSwitch}
              />
            </Box>
          </Group>
        </Group>

        <GroupPlaces group={group} />

        <GroupLeader group={group} framed={false} />

        {elsewhere && (
          <Text size="sm" data-testid="registered-elsewhere">
            {t('rides.group.registeredElsewhere', { group: elsewhere.name })}{' '}
            <Anchor
              component={PrefetchLink}
              to={elsewhere.to}
              replace={elsewhere.replace}
              state={withKeptScroll()}
              fw={500}
            >
              {t('rides.group.view')}
            </Anchor>
          </Text>
        )}

        {canLeave && (
          <Box>
            <LeaveGroupLink
              onLeave={() => membership.leave(group.id)}
              pending={membership.isPending}
            />
          </Box>
        )}

        {error && (
          <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />}>
            {error}
          </Alert>
        )}
      </Stack>
    </Paper>
  )
}
