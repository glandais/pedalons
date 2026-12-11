import type { UseFormReturnType } from '@mantine/form'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionIcon, Box, Button, Group, Menu, Stack, Text, Title } from '@mantine/core'
import { IconClock, IconDots, IconPencil, IconUsers } from '@tabler/icons-react'
import type { PublicUserDto, RideRequest, TeamDetailDto } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { ReorderControls } from '../../common/ReorderControls'
import { PracticeBadge } from '../PracticeBadge'
import { groupArrowId, groupEditId, groupPanelId, moveGroup } from './groupBlocks'
import { focusSoon } from './focusSoon'
import { RideGroupFields } from '../form/RideFormFields'
import type { RideGroupList } from '../form/useRideGroupList'
import type { SheetRouteActions } from './useSheetRouteActions'

interface RideSheetGroupLineProps {
  index: number
  /** How many groups the block of this one holds. */
  inBlockOf: number
  team: TeamDetailDto
  form: UseFormReturnType<RideRequest>
  routes: SheetRouteActions
  label: (index: number) => string
  open: boolean
  onOpen: (index: number | null) => void
  leaderNames: Record<string, PublicUserDto>
}

/** A group read as a line (name, time, pace, places, practice); « Modifier le groupe » opens its fields in place,
 * across its block (RideSheetGroupPanel). */
export function RideSheetGroupLine({
  index,
  inBlockOf,
  team,
  form,
  routes,
  label,
  open,
  onOpen,
  leaderNames,
}: RideSheetGroupLineProps) {
  const { t } = useTranslation()
  const { speed } = useUnits()
  const group = form.values.groups[index]
  if (!group) return null
  const hasError = Object.keys(form.errors).some((key) => key.startsWith(`groups.${index}.`))
  const leaderId = team.enableGroupLeader ? group.leaderId : undefined
  const name = label(index)
  // A group without a time of its own leaves at the ride's start (the backend stores it so).
  // The API gives 08:30:00 and the ride 2026-12-12T08:30:00: never the raw value.
  const departure = group.time
    ? group.time.slice(0, 5)
    : form.values.dateTime?.slice(11, 16) || undefined
  const panelId = groupPanelId(index)

  return (
    <Stack gap="xs" data-testid={`sheet-group-${index}`}>
      <Group gap="xs" justify="space-between" wrap="nowrap">
        <Group gap="xs">
          <Title order={3} size="h4">
            {label(index)}
          </Title>
          <PracticeBadge practice={group.practice} />
        </Group>
        {inBlockOf > 1 && (
          <Menu position="bottom-end" width={300} withinPortal>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                mih={{ base: 44, sm: 0 }}
                miw={{ base: 44, sm: 0 }}
                aria-label={t('rides.routeMenu.forSubject', {
                  action: t('rides.sheet.group.otherRoute'),
                  name,
                })}
                data-testid={`sheet-group-${index}-more`}
                loading={routes.busy}
              >
                <IconDots size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                data-testid={`sheet-group-${index}-other-route`}
                onClick={() => routes.openPanel({ indices: [index] }, 'splitGroup')}
              >
                {t('rides.sheet.group.otherRoute')}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        )}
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

      <div>
        <Button
          variant="subtle"
          size="xs"
          leftSection={<IconPencil size={14} />}
          id={groupEditId(index)}
          mih={{ base: 44, sm: 0 }}
          data-testid={`sheet-group-${index}-edit`}
          aria-label={t('rides.sheet.group.editButtonNamed', { name })}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            onOpen(open ? null : index)
            // The panel opens below the line: what appeared must be seen, the focus stays here
            if (!open) {
              routes.reveal.request({
                key: routes.keyOf(index),
                part: 'edit',
                include: ['edit', 'title', 'name'],
                priority: 'last',
              })
            }
          }}
        >
          {t('rides.sheet.group.edit')}
        </Button>
      </div>
    </Stack>
  )
}

interface RideSheetGroupPanelProps {
  index: number
  team: TeamDetailDto
  teamSlug: string
  form: UseFormReturnType<RideRequest>
  routes: SheetRouteActions
  groupList: RideGroupList
  label: (index: number) => string
  onOpen: (index: number | null) => void
  leaderNames: Record<string, PublicUserDto>
  rememberLeader: (user: PublicUserDto) => void
}

/** A group's fields, labelled, opened across the whole width of its block. */
export function RideSheetGroupPanel({
  index,
  team,
  teamSlug,
  form,
  routes,
  groupList,
  label,
  onOpen,
  leaderNames,
  rememberLeader,
}: RideSheetGroupPanelProps) {
  const { t } = useTranslation()
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  const group = form.values.groups[index]
  if (!group) return null
  // The import is asynchronous and aims at indices: they must not move meanwhile.
  const importing = routes.busy
  const name = label(index)
  const groups = form.values.groups
  const panelId = groupPanelId(index)
  const removeNow = () => {
    // The neighbour that takes the place gets the focus; never the far end of the list
    const neighbourKey = routes.keyOf(index + 1) ?? routes.keyOf(index - 1)
    groupList.remove(index)
    onOpen(null)
    if (neighbourKey) routes.reveal.request({ key: neighbourKey, part: 'edit', focus: true })
    else focusSoon('sheet-add-group')
  }

  return (
    <Box id={panelId}>
      <Title order={4} size="h5" mb="sm">
        {t('rides.sheet.group.editNamed', { name })}
      </Title>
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
          name={name}
          ids={{ up: groupArrowId(index, 'up'), down: groupArrowId(index, 'down') }}
          disableUp={!moveGroup(groups, index, 'up')}
          disableDown={!moveGroup(groups, index, 'down')}
          onMove={(dir) => {
            const ordered = moveGroup(groups, index, dir)
            if (!ordered) return
            // The panel unmounts in the old block and mounts in the new one: the arrow pressed
            // stays where it was on the screen
            const pressed = document.getElementById(groupArrowId(index, dir))
            const anchorTop = pressed?.getBoundingClientRect().top
            const key = routes.keyOf(index)
            form.setFieldValue('groups', ordered)
            const moved = ordered.indexOf(group)
            onOpen(moved)
            // Back on the arrow just pressed, or the other when the group reached an end
            const again = moveGroup(ordered, moved, dir) ? dir : dir === 'up' ? 'down' : 'up'
            routes.reveal.request({ key, part: again, include: [again], anchorTop, focus: true })
          }}
        />
        <Group gap="xs">
          {groupList.canRemove && (
            <Button
              color="danger"
              variant="subtle"
              size="xs"
              mih={{ base: 44, sm: 0 }}
              disabled={importing}
              aria-label={t('rides.sheet.group.removeNamed', { name })}
              data-testid={`sheet-group-${index}-remove`}
              onClick={() => {
                // A group with riders has its own question (useRideGroupList)
                if (groupList.ridersOf(index) > 0) removeNow()
                else setConfirmingRemoval(true)
              }}
            >
              {t('rides.sheet.group.remove')}
            </Button>
          )}
          <Button
            variant="light"
            size="xs"
            mih={{ base: 44, sm: 0 }}
            aria-label={t('rides.sheet.group.doneNamed', { name })}
            data-testid={`sheet-group-${index}-done`}
            onClick={() => {
              onOpen(null)
              routes.reveal.request({ key: routes.keyOf(index), part: 'edit', focus: true })
            }}
          >
            {t('rides.sheet.group.done')}
          </Button>
        </Group>
      </Group>
      <ConfirmDialog
        testId="sheet-group-remove-dialog"
        isOpen={confirmingRemoval}
        onClose={() => setConfirmingRemoval(false)}
        onConfirm={() => {
          setConfirmingRemoval(false)
          removeNow()
        }}
        title={t('rides.sheet.group.removeConfirm.title', { name })}
        message={t('rides.sheet.group.removeConfirm.message')}
        confirmText={t('rides.sheet.group.remove')}
        variant="danger"
      />
    </Box>
  )
}
