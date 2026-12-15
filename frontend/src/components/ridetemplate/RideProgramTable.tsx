import { useTranslation } from 'react-i18next'
import { Anchor, Button, Stack, Table, Text } from '@mantine/core'
import { IconFileText } from '@tabler/icons-react'
import type { RideDto, RideTemplateDto, RouteDetailDto } from '@/api/dto'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { Rendezvous } from '@/components/common/Rendezvous'
import { StateBadge } from '@/components/card/common'
import { paths } from '@/config/paths'
import { programmeColumns, programmeRow } from '@/pages/ridetemplate/rideProgram'
import { cardState } from '@/utils/cardState'

interface RideProgramTableProps {
  teamSlug: string
  template: RideTemplateDto
  rides: RideDto[]
  /** The routes the rows name, by slug — their names; a missing one shows its slug. */
  routes: ReadonlyMap<string, RouteDetailDto>
}

/**
 * The programme as a paper calendar (docs/LEDGER_*.md WEB-254, plan 2026-12-01 §5): the dates in
 * rows, the template's groups in columns, one route per cell — « Parcours à venir » until one is
 * chosen, neighbouring groups on the same route in one cell —, the groups a ride gained since in
 * « Autres groupes ». Each row opens the ride's sheet, where its routes are chosen.
 */
export function RideProgramTable({ teamSlug, template, rides, routes }: RideProgramTableProps) {
  const { t } = useTranslation()
  const columns = programmeColumns(template)
  const rows = rides.map((ride) => ({ ride, ...programmeRow(ride, columns) }))
  const withOthers = rows.some((row) => row.others.length > 0)

  const routeLabel = (routeSlug: string | undefined) =>
    routeSlug ? (
      <Anchor component={PrefetchLink} to={paths.route(teamSlug, routeSlug)} size="sm">
        {routes.get(routeSlug)?.name ?? routeSlug}
      </Anchor>
    ) : (
      <Text size="sm" c="dimmed" fs="italic">
        {t('rideProgram.table.routeToCome')}
      </Text>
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
                    routeLabel(cell.routeSlug)
                  )}
                </Table.Td>
              ))}
              {withOthers && (
                <Table.Td>
                  <Stack gap={4}>
                    {others.map((group, index) => (
                      <div key={`${index}-${group.name}`}>
                        <Text size="sm" fw={500}>
                          {group.name}
                        </Text>
                        {routeLabel(group.routeSlug)}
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
