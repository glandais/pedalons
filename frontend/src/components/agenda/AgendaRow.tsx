import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Anchor, Group, Paper, Stack } from '@mantine/core'
import {
  IconMessageCircle,
  IconMountain,
  IconRoute,
  IconStack2,
  IconUsers,
} from '@tabler/icons-react'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { DayBox } from '@/components/common/DayBox'
import { PublicationDepartureLine } from '@/components/common/DepartureLine'
import { GroupPlaceLine } from '@/components/common/GroupPlaceLine'
import {
  RegisteredBadge,
  Stat,
  StateBadge,
  TypeBadge,
  VisibilityBadge,
} from '@/components/card/common'
import { publicationPath } from '@/components/team/dashboard/dashboardHelpers'
import { spanStart, type DatedPublication } from '@/utils/publicationTiming'
import { cardState } from '@/utils/cardState'
import { visibilityIsException } from '@/utils/visibilityException'
import { useUnits } from '@/hooks/useUnits'

interface AgendaRowProps {
  publication: DatedPublication
  /** The `⋯` menu, for a reader who manages the team's content. */
  actions?: ReactNode
}

/**
 * A line of the agenda's « Lignes » view (plan 2026-10-06, ledger `WEB-69`): the day box, the
 * title and its badges, the departure line « Départ 08:30 » (a trip: its span), under it
 * « Groupe B · Place de la Mairie », then the groups or the stages and who is registered. Denser than a card: no picture, no excerpt.
 * The departure is the reader's group's (`spanStart`, WEB-136) and never one of the statistics
 * (docs/LEDGER_*.md WEB-138); the statistics open on the ride's display distance and climb, or the trip's totals, and
 * close on the comments.
 */
export function AgendaRow({ publication, actions }: AgendaRowProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const isTrip = publication.type === 'TRIP'
  // The distance and climb the server picks for this reader (API-178, R3), first as on the other
  // cards; nothing when it sends none. A trip's are its totals (docs/LEDGER_*.md WEB-344).
  const [shownDistance, shownClimb] =
    publication.type === 'RIDE'
      ? [publication.displayDistance, publication.displayElevationGain]
      : [publication.totalDistance, publication.totalElevationGain]
  // Absent when the caller may not read the comments: nothing said, as at zero (R4).
  const commentCount = publication.commentCount ?? 0
  const path = publicationPath(publication)

  return (
    <Paper withBorder radius="md" p="sm" data-testid="agenda-row">
      <Group wrap="nowrap" gap="md" align="center">
        <DayBox
          date={spanStart(publication)}
          zone={publication.timezone}
          tone={isTrip ? 'teal' : 'primary'}
        />
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Group gap="xs" wrap="wrap">
            <Anchor component={PrefetchLink} to={path} fw={600} c="inherit" lineClamp={1}>
              {publication.name}
            </Anchor>
            {/* The cards' order (docs/LEDGER_*.md WEB-167, R1): type, one state, « J'y vais », the
                visibility only when it differs from the team's. */}
            {isTrip && <TypeBadge type="TRIP">{t('publicationType.trip')}</TypeBadge>}
            <StateBadge
              state={cardState({
                status: publication.status,
                start: spanStart(publication),
                end: publication.endDateTime,
              })}
              subject={isTrip ? 'trip' : 'ride'}
            />
            {publication.registered && <RegisteredBadge />}
            {visibilityIsException(publication.visibility, publication.team) && (
              <VisibilityBadge visibility={publication.visibility} />
            )}
          </Group>
          <PublicationDepartureLine publication={publication} size="sm" />
          {/* « Groupe B · Place de la Mairie » — the group once the reader joined it, the place
              when there is one (docs/LEDGER_*.md WEB-167, R11). */}
          {publication.type === 'RIDE' && (
            <GroupPlaceLine
              group={publication.registeredGroup?.name}
              place={publication.startPlace?.name}
            />
          )}
          <Group gap="md" wrap="wrap">
            {shownDistance !== undefined && (
              <Stat icon={<IconRoute size={16} />}>{distance(shownDistance)}</Stat>
            )}
            {shownClimb !== undefined && (
              <Stat icon={<IconMountain size={16} />}>{elevation(shownClimb)}</Stat>
            )}
            {/* No counter at zero (R4). A trip registers on itself; a ride through its groups. */}
            {(publication.type === 'TRIP' ? publication.stageCount : publication.groupCount) >
              0 && (
              <Stat icon={<IconStack2 size={16} />}>
                {publication.type === 'TRIP'
                  ? t('trips.card.stageCount', { count: publication.stageCount })
                  : t('groups.groupCount', { count: publication.groupCount })}
              </Stat>
            )}
            {(publication.type === 'TRIP' || publication.groupCount > 0) &&
              publication.participantCount > 0 && (
                <Stat icon={<IconUsers size={16} />}>
                  {t('participantCount', { count: publication.participantCount })}
                </Stat>
              )}
            {commentCount > 0 && (
              <Stat icon={<IconMessageCircle size={16} />}>
                {t('comments.count', { count: commentCount })}
              </Stat>
            )}
          </Group>
        </Stack>
        {actions}
      </Group>
    </Paper>
  )
}
