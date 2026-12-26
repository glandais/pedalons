import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Anchor, Button, Group, Stack, Table, Text } from '@mantine/core'
import {
  IconArrowsMaximize,
  IconArrowUp,
  IconCircleCheck,
  IconFileText,
  IconRoute,
  IconRouteOff,
} from '@tabler/icons-react'
import { Status, type RideDto, type RideTemplateDto, type RouteDetailDto } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { Rendezvous } from '@/components/common/Rendezvous'
import { StateBadge } from '@/components/card/common'
import { paths } from '@/config/paths'
import { useUnits } from '@/hooks/useUnits'
import {
  programmeChooseId,
  programmeColumns,
  programmeColumnSpeeds,
  programmeRow,
  programmeRowState,
  type ProgrammeRouteFigures,
} from '@/pages/ridetemplate/rideProgram'
import { formatDepartureDay } from '@/utils/dateFormat'
import { cardState } from '@/utils/cardState'
import type { ProgrammeRouteTarget } from './ProgrammeRoutePanel'

interface RideProgramTableProps {
  teamSlug: string
  template: RideTemplateDto
  rides: RideDto[]
  /** The routes the rows name, by slug — their names; a missing one shows its slug. */
  routes: ReadonlyMap<string, RouteDetailDto>
  /** Whether the team has routes: without them, no row says what it lacks. */
  withRoutes: boolean
  /** Opens the choice of a route for a group still waiting for one; absent, the table is read only. */
  onChoose?: (target: ProgrammeRouteTarget) => void
}

/**
 * The programme as a paper calendar (docs/LEDGER_*.md WEB-254, plan 2026-12-01 §5): the dates in
 * rows, the template's groups in columns, one route per cell — « Parcours à venir » until one is
 * chosen, neighbouring groups on the same route in one cell —, the groups a ride gained since in
 * « Autres groupes ». A route to come is chosen from its cell, on a draft only: a route arriving on
 * a published ride notifies its riders. Each row says what it still lacks, or that it is ready to be
 * published, and opens the ride's sheet.
 */
export function RideProgramTable({
  teamSlug,
  template,
  rides,
  routes,
  withRoutes,
  onChoose,
}: RideProgramTableProps) {
  const { t, i18n } = useTranslation()
  const { speed } = useUnits()
  const columns = programmeColumns(template)
  const speeds = programmeColumnSpeeds(template)
  const rows = rides.map((ride) => ({
    ride,
    ...programmeRow(ride, columns),
    state: withRoutes ? programmeRowState(ride, routes) : undefined,
  }))
  const withOthers = rows.some((row) => row.others.length > 0)

  /** A cell's route, or « Parcours à venir » and the way to choose one: such a cell holds one group. */
  const routeLabel = (
    ride: RideDto,
    ids: readonly string[],
    name: string,
    { routeSlug, ...figures }: ProgrammeRouteFigures & { routeSlug?: string }
  ) =>
    routeSlug ? (
      <div data-programme-groups={ids.join(' ')}>
        <Anchor component={PrefetchLink} to={paths.route(teamSlug, routeSlug)} size="sm">
          {routes.get(routeSlug)?.name ?? routeSlug}
        </Anchor>
        <RouteFigures {...figures} />
      </div>
    ) : (
      <Stack gap={4} align="flex-start">
        <Text size="sm" c="dimmed" fs="italic">
          {t('rideProgram.table.routeToCome')}
        </Text>
        {onChoose && ride.status === Status.DRAFT && ride.permissions.canEdit && (
          <Button
            id={programmeChooseId(ids[0])}
            variant="light"
            size="xs"
            mih={44}
            leftSection={<IconRoute size={14} />}
            aria-label={t('rideProgram.table.chooseRouteFor', {
              group: name,
              date: formatDepartureDay(ride.dateTime, i18n.language, ride.timezone, t),
            })}
            onClick={() => onChoose({ ride, group: { id: ids[0], name } })}
          >
            {t('rideProgram.table.chooseRoute')}
          </Button>
        )}
      </Stack>
    )

  return (
    <Table.ScrollContainer minWidth={320 + columns.length * 160}>
      <Table
        withTableBorder
        withColumnBorders
        verticalSpacing="sm"
        data-testid="ride-program-table"
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('rideProgram.table.date')}</Table.Th>
            {columns.map((column, index) => (
              <Table.Th key={`${index}-${column}`}>
                {column}
                <GroupSpeed text={speeds[index] ? speed(speeds[index]) : undefined} />
              </Table.Th>
            ))}
            {withOthers && <Table.Th>{t('rideProgram.table.otherGroups')}</Table.Th>}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map(({ ride, cells, others, state }) => (
            <Table.Tr key={ride.id} data-testid="ride-program-row">
              <Table.Td>
                <Stack gap={4} align="flex-start">
                  <Text size="sm" fw={500}>
                    <Rendezvous date={ride.dateTime} zone={ride.timezone} format="dateTime" />
                  </Text>
                  <Text size="xs" c="dimmed">
                    {ride.name}
                  </Text>
                  <StateBadge state={cardState({ status: ride.status })} />
                  {!!state?.missingRoutes && (
                    <RowState icon={<IconRouteOff size={14} aria-hidden />}>
                      {t('rideProgram.table.missingRoutes', { count: state.missingRoutes })}
                    </RowState>
                  )}
                  {state?.ready && (
                    <RowState icon={<IconCircleCheck size={14} aria-hidden />}>
                      {t('rideProgram.table.ready')}
                    </RowState>
                  )}
                  {ride.status === Status.DRAFT && ride.publishAt && (
                    <Text size="xs">
                      <Rendezvous
                        date={ride.publishAt}
                        zone={ride.timezone}
                        template={(date) => t('rides.detail.scheduledPublish', { date })}
                      />
                    </Text>
                  )}
                  <Button
                    component={PrefetchLink}
                    to={paths.rideEdit(teamSlug, ride.slug)}
                    variant="light"
                    size="xs"
                    leftSection={<IconFileText size={14} />}
                  >
                    {t('rideProgram.table.openSheet')}
                  </Button>
                </Stack>
              </Table.Td>
              {cells.map((cell, index) => (
                <Table.Td key={`${index}-${cell.columns.join('|')}`} colSpan={cell.columns.length}>
                  {cell.missing ? (
                    <Text size="sm" c="dimmed" aria-label={t('rideProgram.table.noGroup')}>
                      —
                    </Text>
                  ) : (
                    routeLabel(ride, cell.groupIds, cell.columns[0], cell)
                  )}
                </Table.Td>
              ))}
              {withOthers && (
                <Table.Td>
                  <Stack gap={4}>
                    {others.map((group) => (
                      <div key={group.id}>
                        <Text size="sm" fw={500}>
                          {group.name}
                        </Text>
                        <GroupSpeed
                          text={group.averageSpeed ? speed(group.averageSpeed) : undefined}
                        />
                        {routeLabel(ride, [group.id], group.name, group)}
                      </div>
                    ))}
                  </Stack>
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  )
}

/** A group's average speed under its name; nothing when it has none. */
function GroupSpeed({ text }: { text: string | undefined }) {
  if (!text) return null
  return (
    <Text size="xs" c="dimmed" fw={400} data-testid="ride-program-speed">
      {text}
    </Text>
  )
}

/** The distance and elevation gain of a cell's route, as the choice panel shows them (SheetRouteRow). */
function RouteFigures({ distance, elevationGain }: ProgrammeRouteFigures) {
  const units = useUnits()
  if (distance == null && elevationGain == null) return null
  return (
    <Group gap="0 var(--mantine-spacing-sm)" wrap="wrap" data-testid="ride-program-figures">
      {distance != null && (
        <Group gap={4} wrap="nowrap">
          <IconArrowsMaximize size={14} aria-hidden />
          <Text size="xs" c="dimmed">
            {units.distance(distance)}
          </Text>
        </Group>
      )}
      {elevationGain != null && (
        <Group gap={4} wrap="nowrap">
          <IconArrowUp size={14} aria-hidden />
          <Text size="xs" c="dimmed">
            {units.elevation(elevationGain)}
          </Text>
        </Group>
      )}
    </Group>
  )
}

/** What a row says of its ride: an icon and words, no colour of its own. */
function RowState({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <Group gap={4} wrap="nowrap" data-testid="ride-program-state">
      {icon}
      <Text size="xs">{children}</Text>
    </Group>
  )
}
