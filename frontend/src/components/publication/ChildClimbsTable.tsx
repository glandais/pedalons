import { useTranslation } from 'react-i18next'
import { Anchor, Group, Paper, Text, Title } from '@mantine/core'
import type { RideDto, RouteDetailDto } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { TraceSwatch } from '@/components/map/TraceSwatch'
import { ClimbLinkList } from '@/components/route/climbs/ClimbLinkList'
import { withClimb } from '@/hooks/filters/climbFilters'
import { useUnits } from '@/hooks/useUnits'
import { paths } from '@/config/paths'
import type { TrackStroke } from '@/lib/routeColors'
import { columnsHaveClimbs, rideClimbColumns } from '@/pages/ride/rideClimbColumns'
import { groupTitle } from '@/utils/groupTitle'
import classes from './ChildClimbsTable.module.css'

interface ChildClimbsTableProps {
  ride: RideDto
  routesBySlug: ReadonlyMap<string, RouteDetailDto>
  teamSlug: string
  /** A group's address, `?color=` kept: the bar's. */
  groupTo: (groupId: string) => string
  /** The colour of the group's trace on the map, as the bar and the cards draw it. */
  trackStrokeOf: (groupId: string) => TrackStroke | undefined
}

/**
 * « Cols et montées » on a ride's « Tous » (ledger WEB-340): one column per route of the groups — its
 * groups at the head, then its climbs in route order, a pass two routes take in each. A grid of
 * sections rather than a table: the second climb of one route has nothing to do with the second of
 * another. A climb opens its group on it. Nothing when no route has a climb.
 */
export function ChildClimbsTable({
  ride,
  routesBySlug,
  teamSlug,
  groupTo,
  trackStrokeOf,
}: ChildClimbsTableProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const columns = rideClimbColumns(ride, routesBySlug)
  if (!columnsHaveClimbs(columns)) return null

  return (
    <Paper
      withBorder
      p="lg"
      component="section"
      aria-labelledby="ride-climbs-title"
      data-testid="ride-climbs-overview"
    >
      <Group justify="space-between" align="baseline" wrap="wrap" gap="xs" mb="sm">
        <Title order={2} size="h4" id="ride-climbs-title">
          {t('publication.climbs.title')}
        </Title>
        <Text size="sm" c="dimmed">
          {t('publication.climbs.byRouteHint')}
        </Text>
      </Group>
      <div className={`${classes.scroller} ${columns.length === 1 ? classes.single : ''}`}>
        <div
          className={classes.columns}
          style={{ '--columns': columns.length } as React.CSSProperties}
        >
          {columns.map((column) => {
            const stroke = trackStrokeOf(column.target.id)
            const titleId = `ride-climbs-${column.key}`
            return (
              <section
                key={column.key}
                className={classes.column}
                aria-labelledby={titleId}
                data-testid="ride-climbs-column"
              >
                <div className={classes.header}>
                  <Group gap={8} wrap="nowrap">
                    {stroke && (
                      <TraceSwatch
                        variant="bar"
                        size={18}
                        color={stroke.color}
                        dashed={stroke.dashed}
                      />
                    )}
                    <Title order={3} size="h5" id={titleId}>
                      {column.groups.map((g) => groupTitle(g.name, t)).join(' · ')}
                    </Title>
                  </Group>
                  {column.route && (
                    <Anchor
                      component={PrefetchLink}
                      to={paths.route(teamSlug, column.route.slug)}
                      size="sm"
                      fw={500}
                    >
                      {column.route.name}
                    </Anchor>
                  )}
                  {column.route && (
                    <Text size="sm" c="dimmed">
                      {distance(column.route.distance)} · {elevation(column.route.elevationGain)} ·{' '}
                      {t('publication.climbs.count', { count: column.refs.length })}
                    </Text>
                  )}
                </div>
                <div>
                  {!column.routeSlug ? (
                    <Text size="sm" c="dimmed" p="sm" data-testid="ride-climbs-no-route">
                      {t('publication.climbs.noRoute')}
                    </Text>
                  ) : column.refs.length === 0 ? (
                    <Text size="sm" c="dimmed" p="sm" data-testid="ride-climbs-none">
                      {t('publication.climbs.none')}
                    </Text>
                  ) : (
                    <ClimbLinkList
                      refs={column.refs}
                      childId={column.target.id}
                      to={(n) => withClimb(groupTo(column.target.id), n)}
                    />
                  )}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </Paper>
  )
}
