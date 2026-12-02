import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import { Box, Divider, Flex, Paper, Stack, Text } from '@mantine/core'
import type { PublicUserDto, RideRequest, TeamDetailDto } from '@/api/dto'
import { RouteQuickActions } from '../../route/RouteQuickActions'
import { RoutePreviewCard } from '../../route/RoutePreview'
import { RealignEndButton } from '../RealignEndButton'
import { RouteGapNotice } from '../RouteGapNotice'
import { RideRouteMenu } from '../routeMenu/RideRouteMenu'
import type { RideFormDerived } from '../form/useRideFormDerived'
import type { RideGroupList } from '../form/useRideGroupList'
import type { RideRouteActions } from '../form/useRideRouteActions'
import type { GroupBlock } from './groupBlocks'
import { RideSheetGroupLine, RideSheetGroupPanel } from './RideSheetGroupLine'

interface RideSheetBlockProps {
  block: GroupBlock
  team: TeamDetailDto
  teamSlug: string
  form: UseFormReturnType<RideRequest>
  derived: RideFormDerived
  routes: RideRouteActions
  groupList: RideGroupList
  label: (index: number) => string
  openGroup: number | null
  onOpenGroup: (index: number | null) => void
  leaderNames: Record<string, PublicUserDto>
  rememberLeader: (user: PublicUserDto) => void
}

/** One route and the groups riding it: the groups on the left, the route and its actions on the right. */
export function RideSheetBlock({
  block,
  team,
  teamSlug,
  form,
  derived,
  routes,
  groupList,
  label,
  openGroup,
  onOpenGroup,
  leaderNames,
  rememberLeader,
}: RideSheetBlockProps) {
  const { t, i18n } = useTranslation()
  const target = { indices: block.indices }
  const n = block.indices.length
  const first = block.indices[0]
  const slug = block.routeSlug
  const route = slug ? derived.routesBySlug.get(slug) : undefined
  const subject = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
    block.indices.map(label)
  )
  const gap = slug ? derived.groupGap(slug) : undefined

  return (
    <Paper
      withBorder
      radius="md"
      p={0}
      style={{ overflow: 'hidden' }}
      data-testid={`sheet-block-${first}`}
    >
      <Flex wrap="wrap">
        <Stack gap="md" p="md" style={{ flex: '1 1 300px', minWidth: 0 }}>
          {block.indices.map((index, position) => (
            <Stack key={index} gap="md">
              {position > 0 && <Divider />}
              <RideSheetGroupLine
                index={index}
                inBlockOf={n}
                team={team}
                form={form}
                routes={routes}
                label={label}
                open={openGroup === index}
                onOpen={onOpenGroup}
                leaderNames={leaderNames}
              />
            </Stack>
          ))}
        </Stack>
        <Stack
          gap="xs"
          p="md"
          bg="light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-6))"
          style={{ flex: '1 1 400px', minWidth: 0 }}
        >
          {slug ? (
            <>
              <RoutePreviewCard
                large
                route={route}
                isLoading={derived.isGroupRouteLoading(slug)}
                actions={
                  <RouteQuickActions
                    teamSlug={teamSlug}
                    routeSlug={slug}
                    canEdit={!!route?.permissions?.canEdit}
                    onEdit={() => routes.openEdit(slug)}
                    onRemove={() => routes.setTargetRoute(target, undefined)}
                    removeLabel={
                      n > 1
                        ? t('rides.sheet.block.removeForAll', { number: n })
                        : t('rides.routeActions.remove')
                    }
                    testId={`sheet-route-${first}`}
                  />
                }
              />
              <RouteGapNotice
                gap={gap}
                action={
                  gap?.end !== undefined && (
                    <RealignEndButton
                      teamSlug={teamSlug}
                      routeSlug={slug}
                      onRealign={(offer) => routes.openRealign(target, slug, offer)}
                      testId={`sheet-route-${first}-realign`}
                    />
                  )
                }
              />
            </>
          ) : (
            <Text fw={700}>{t('rides.sheet.noRoute')}</Text>
          )}
          <div>
            <RideRouteMenu
              {...routes.routeMenuProps(target, `sheet-route-menu-${first}`)}
              selectLabel={n > 1 ? t('rides.sheet.block.changeForAll', { number: n }) : undefined}
              subject={subject}
            />
          </div>
        </Stack>
      </Flex>
      {openGroup !== null && block.indices.includes(openGroup) && (
        <Box p="md" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
          <RideSheetGroupPanel
            index={openGroup}
            team={team}
            teamSlug={teamSlug}
            form={form}
            routes={routes}
            groupList={groupList}
            label={label}
            onOpen={onOpenGroup}
            leaderNames={leaderNames}
            rememberLeader={rememberLeader}
          />
        </Box>
      )}
    </Paper>
  )
}
