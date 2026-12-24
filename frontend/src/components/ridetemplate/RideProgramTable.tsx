import { useTranslation } from 'react-i18next'
import { Anchor, Button, Stack, Table, Text } from '@mantine/core'
import { IconFileText, IconRoute } from '@tabler/icons-react'
import { Status, type RideDto, type RideTemplateDto, type RouteDetailDto } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { Rendezvous } from '@/components/common/Rendezvous'
import { StateBadge } from '@/components/card/common'
import { paths } from '@/config/paths'
import { programmeChooseId, programmeColumns, programmeRow } from '@/pages/ridetemplate/rideProgram'
import { formatDepartureDay } from '@/utils/dateFormat'
import { cardState } from '@/utils/cardState'
import type { ProgrammeRouteTarget } from './ProgrammeRoutePanel'

interface RideProgramTableProps {
  teamSlug: string
  template: RideTemplateDto
  rides: RideDto[]
  /** The routes the rows name, by slug — their names; a missing one shows its slug. */
  routes: ReadonlyMap<string, RouteDetailDto>
  /** Opens the choice of a route for a group still waiting for one; absent, the table is read only. */
  onChoose?: (target: ProgrammeRouteTarget) => void
}

/**
 * The programme as a paper calendar (docs/LEDGER_*.md WEB-254, plan 2026-12-01 §5): the dates in
 * rows, the template's groups in columns, one route per cell — « Parcours à venir » until one is
 * chosen, neighbouring groups on the same route in one cell —, the groups a ride gained since in
 * « Autres groupes ». A route to come is chosen from its cell, on a draft only: a route arriving on
 * a published ride notifies its riders. Each row also opens the ride's sheet.
 */
export function RideProgramTable({
  teamSlug,
  template,
  rides,
  routes,
  onChoose,
}: RideProgramTableProps) {
  const { t, i18n } = useTranslation()
  const columns = programmeColumns(template)
  const rows = rides.map((ride) => ({ ride, ...programmeRow(ride, columns) }))
  const withOthers = rows.some((row) => row.others.length > 0)

  /** A cell's route, or « Parcours à venir » and the way to choose one: such a cell holds one group. */
  const routeLabel = (
    ride: RideDto,
    ids: readonly string[],
    name: string,
    routeSlug: string | undefined
  ) =>
    routeSlug ? (
      <div data-programme-groups={ids.join(' ')}>
        <Anchor component={PrefetchLink} to={paths.route(teamSlug, routeSlug)} size="sm">
          {routes.get(routeSlug)?.name ?? routeSlug}
        </Anchor>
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
              <Table.Th key={`${index}-${column}`}>{column}</Table.Th>
            ))}
            {withOthers && <Table.Th>{t('rideProgram.table.otherGroups')}</Table.Th>}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map(({ ride, cells, others }) => (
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
                    routeLabel(ride, cell.groupIds, cell.columns[0], cell.routeSlug)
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
                        {routeLabel(ride, [group.id], group.name, group.routeSlug)}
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
