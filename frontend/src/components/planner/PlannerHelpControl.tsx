import { useTranslation } from 'react-i18next'
import { IconHelp } from '@tabler/icons-react'
import { Group, Stack, Text } from '@mantine/core'
import { MapPanel } from '@/components/map/MapPanel'
import { useMediaMatch } from '@/hooks/useResponsive'
import { isApplePlatform } from '@/lib/platform'
import { directShortcut } from '@/lib/plannerErrors'

interface PlannerHelpControlProps {
  /**
   * `'toolbar'` (default): a button of the toolbar at the bottom of the map, on a mouse
   * (`PlannerToolbar`); `'bar'`: a button of the touch bottom bar (`PlannerBottomBar`).
   */
  trigger?: 'toolbar' | 'bar'
}

/** The planner's gestures, in a panel; the list follows the primary pointer. */
export function PlannerHelpControl({ trigger = 'toolbar' }: PlannerHelpControlProps) {
  const { t } = useTranslation()
  const isCoarsePointer = useMediaMatch('(pointer: coarse)')
  const pointer = isCoarsePointer ? 'touch' : 'mouse'
  const apple = isApplePlatform()
  const mod = apple ? '⌘' : 'Ctrl'
  const shift = apple ? '⇧' : 'Shift'

  const rows: { action: string; gesture: string }[] = [
    { action: t('planner.help.add'), gesture: t(`planner.help.add.${pointer}`) },
    { action: t('planner.help.move'), gesture: t(`planner.help.move.${pointer}`) },
    { action: t('planner.help.insert'), gesture: t(`planner.help.insert.${pointer}`) },
    {
      action: t('planner.help.addWaypoint'),
      gesture: t(`planner.help.addWaypoint.${pointer}`),
    },
    {
      action: t('planner.help.editWaypoint'),
      gesture: t(`planner.help.editWaypoint.${pointer}`),
    },
    {
      action: t('planner.help.moveWaypoint'),
      // Alt frees the point from the line (it may then be off the route)
      gesture: isCoarsePointer
        ? t('planner.help.moveWaypoint.touch')
        : t('planner.help.moveWaypoint.mouse', { alt: apple ? '⌥' : 'Alt' }),
    },
    { action: t('planner.help.remove'), gesture: t(`planner.help.remove.${pointer}`) },
    {
      action: t('planner.help.removeAnchor'),
      gesture: t(`planner.help.removeAnchor.${pointer}`),
    },
  ]
  // Moving a point by keyboard is a mouse-and-keyboard matter
  if (!isCoarsePointer) {
    rows.splice(
      7,
      0,
      { action: t('planner.help.keyboard'), gesture: t('planner.help.keyboard.mouse') },
      // The Menu key opens the menu of a focused point: delete it, add a route point there
      { action: t('planner.help.menu'), gesture: t('planner.help.menu.mouse') }
    )
  }
  if (isCoarsePointer) {
    rows.push({ action: t('planner.help.direct'), gesture: t('planner.help.direct.touch') })
  } else {
    rows.push(
      {
        action: t('planner.help.direct'),
        // On macOS Ctrl+click is a right click: only Option draws a straight line.
        gesture: directShortcut(t),
      },
      { action: t('planner.help.directMode'), gesture: t('planner.help.directMode.mouse') },
      { action: t('planner.help.undo'), gesture: `${mod}+Z` },
      { action: t('planner.help.redo'), gesture: `${shift}+${mod}+Z` },
      { action: t('planner.help.hide'), gesture: 'H' }
    )
  }
  rows.push({
    action: t('planner.help.returnToStart'),
    gesture: t(`planner.help.returnToStart.${pointer}`),
  })
  rows.push(
    { action: t('planner.help.reverse'), gesture: t(`planner.help.reverse.${pointer}`) },
    { action: t('planner.help.outAndBack'), gesture: t(`planner.help.outAndBack.${pointer}`) }
  )
  rows.push({ action: t('planner.help.dashed'), gesture: t('planner.help.dashed.gesture') })

  return (
    <MapPanel
      id="help"
      label={t('planner.help.label')}
      title={t('planner.help.title')}
      icon={<IconHelp size={20} />}
      width={300}
      trigger={trigger}
    >
      <Stack gap="xs">
        {rows.map((row) => (
          <Group key={row.action} justify="space-between" align="flex-start" wrap="nowrap" gap="md">
            <Text size="sm" fw={500}>
              {row.action}
            </Text>
            <Text size="sm" c="dimmed" ta="right">
              {row.gesture}
            </Text>
          </Group>
        ))}
      </Stack>
    </MapPanel>
  )
}
