import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import { Box, Button, Divider, Group, Stack, Text, Title } from '@mantine/core'
import { IconClock, IconPencil, IconUsers } from '@tabler/icons-react'
import type { PublicUserDto, RideRequest, TeamDetailDto } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { ReorderControls } from '../../common/ReorderControls'
import { PracticeBadge } from '../PracticeBadge'
import { RideRouteMenu } from '../routeMenu/RideRouteMenu'
import { inBlockOrder } from './groupBlocks'
import { RideGroupFields } from '../form/RideFormFields'
import type { RideGroupList } from '../form/useRideGroupList'
import type { RideRouteActions } from '../form/useRideRouteActions'

interface RideSheetGroupLineProps {
  index: number
  /** How many groups the block of this one holds. */
  inBlockOf: number
  team: TeamDetailDto
  teamSlug: string
  form: UseFormReturnType<RideRequest>
  routes: RideRouteActions
  groupList: RideGroupList
  label: (index: number) => string
  open: boolean
  onOpen: (index: number | null) => void
  leaderNames: Record<string, PublicUserDto>
  rememberLeader: (user: PublicUserDto) => void
}

/** A group read as a line (name, time, pace, places, practice); « Modifier le groupe » opens its fields in place. */
export function RideSheetGroupLine({
  index,
  inBlockOf,
  team,
  teamSlug,
  form,
  routes,
  groupList,
  label,
  open,
  onOpen,
  leaderNames,
  rememberLeader,
}: RideSheetGroupLineProps) {
  const { t } = useTranslation()
  const { speed } = useUnits()
  const group = form.values.groups[index]
  if (!group) return null
  // The import is asynchronous and aims at indices: they must not move meanwhile.
  const importing = routes.importing !== null
  const hasError = Object.keys(form.errors).some((key) => key.startsWith(`groups.${index}.`))
  const leaderId = team.enableGroupLeader ? group.leaderId : undefined
  const name = label(index)
  // A group without a time of its own leaves at the ride's start (the backend stores it so).
  // The API gives 08:30:00 and the ride 2026-12-12T08:30:00: never the raw value.
  const departure = group.time
    ? group.time.slice(0, 5)
    : form.values.dateTime?.slice(11, 16) || undefined
  const panelId = `sheet-group-${index}-fields`
  // The sheet shows the groups block after block: an arrow is offered only when the move changes
  // what is seen (swapping with a neighbour of another block can leave the sheet as it was).
  const groups = form.values.groups
  const movedGroups = (direction: 'up' | 'down') => {
    const other = direction === 'up' ? index - 1 : index + 1
    if (other < 0 || other >= groups.length) return null
    const swapped = [...groups]
    ;[swapped[index], swapped[other]] = [swapped[other], swapped[index]]
    const ordered = inBlockOrder(swapped)
    return ordered.some((g, i) => g !== groups[i]) ? ordered : null
  }

  return (
    <Stack gap="xs" data-testid={`sheet-group-${index}`}>
      <Group gap="xs">
        <Title order={3} size="h4">
          {label(index)}
        </Title>
        <PracticeBadge practice={group.practice} />
      </Group>

      <Group gap="md" c="dimmed">
        {departure && (
          <Group gap={4} wrap="nowrap">
            <IconClock size={14} />
            <Text size="sm">{departure}</Text>
          </Group>
        )}
        {group.averageSpeed != null && <Text size="sm">{speed(group.averageSpeed)}</Text>}
        {team.enableGroupCapacity && group.maxParticipants != null && (
          <Group gap={4} wrap="nowrap">
            <IconUsers size={14} />
            <Text size="sm">
              {t('rides.sheet.group.capacity', { count: group.maxParticipants })}
            </Text>
          </Group>
        )}
        {leaderId && (
          <Text size="sm">
            {t('rides.sheet.group.leader', {
              name:
                leaderNames[leaderId]?.displayName ?? t('rides.create.form.groups.leader.unknown'),
            })}
          </Text>
        )}
      </Group>

      {hasError && (
        <Text c="red" size="sm">
          {t('rides.sheet.group.invalid')}
        </Text>
      )}

      <Group gap="xs">
        <Button
          variant="subtle"
          size="xs"
          leftSection={<IconPencil size={14} />}
          data-testid={`sheet-group-${index}-edit`}
          aria-label={
            open
              ? t('rides.sheet.group.closeNamed', { name })
              : t('rides.sheet.group.editNamed', { name })
          }
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => onOpen(open ? null : index)}
        >
          {t('rides.sheet.group.edit')}
        </Button>
        {inBlockOf > 1 && (
          <RideRouteMenu
            {...routes.routeMenuProps({ indices: [index] }, `sheet-group-${index}-route-menu`)}
            selectLabel={t('rides.sheet.group.otherRoute')}
            subject={name}
          />
        )}
      </Group>

      {open && (
        <Box id={panelId}>
          <Divider mb="sm" />
          <RideGroupFields
            form={form}
            index={index}
            team={team}
            teamSlug={teamSlug}
            leaderNames={leaderNames}
            onLeaderPicked={(user) => {
              rememberLeader(user)
              form.setFieldValue(`groups.${index}.leaderId`, user.id)
            }}
          />
          <Group justify="space-between" mt="sm">
            <ReorderControls
              index={index}
              total={form.values.groups.length}
              disabled={importing}
              disableUp={!movedGroups('up')}
              disableDown={!movedGroups('down')}
              onMove={(dir) => {
                const ordered = movedGroups(dir)
                if (!ordered) return
                form.setFieldValue('groups', ordered)
                onOpen(ordered.indexOf(group))
              }}
            />
            <Group gap="xs">
              {groupList.canRemove && (
                <Button
                  color="danger"
                  variant="subtle"
                  size="xs"
                  disabled={importing}
                  aria-label={t('rides.sheet.group.removeNamed', { name })}
                  data-testid={`sheet-group-${index}-remove`}
                  onClick={() => {
                    groupList.remove(index)
                    onOpen(null)
                  }}
                >
                  {t('rides.sheet.group.remove')}
                </Button>
              )}
              <Button
                variant="light"
                size="xs"
                aria-label={t('rides.sheet.group.doneNamed', { name })}
                data-testid={`sheet-group-${index}-done`}
                onClick={() => onOpen(null)}
              >
                {t('rides.sheet.group.done')}
              </Button>
            </Group>
          </Group>
        </Box>
      )}
    </Stack>
  )
}
