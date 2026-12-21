import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  IconArrowLoopLeft2,
  IconArrowsExchange,
  IconArrowsLeftRight,
  IconDotsVertical,
  IconFileImport,
  IconTrash,
} from '@tabler/icons-react'
import { ActionIcon, Box, Group, Menu } from '@mantine/core'
import type { RoutePlannerState } from '@/hooks/useRoutePlanner'
import { markMenuDismissed } from '@/components/map/mapPanelState'
import { MapFullscreenShell } from '@/components/map/MapFullscreenShell'
import { PlannerBottomBar } from './PlannerBottomBar'
import { PlannerElevationStrip } from './PlannerElevationStrip'
import { useRouteSettings } from './routeSettingsModel'
import type { PlannerEditing } from './usePlannerEditing'

const STRIP_BODY_HEIGHT_TOUCH = 110

interface PlannerTouchFullscreenProps {
  planner: RoutePlannerState
  editing: PlannerEditing
  /** Left of the toolbar: the way back, which is the host's (a dialog to close, a screen to pop). */
  leading: ReactNode
  /** The toolbar's title, as the host names it (a dialog title on the site). */
  title: ReactNode
  /** Opens the host's file picker; the file comes back through `editing.offerFile`. */
  onImport: () => void
  /** « Done », in the bottom bar. */
  onDone: () => void
  /**
   * The host's own items of « More actions », after « Return to start »: the ride sheet's « Finir à
   * l'arrivée » (docs/LEDGER_*.md WEB-260). The other hosts give none, and the menu is unchanged.
   */
  menuItems?: ReactNode
  /** The map, or the slot it is moved into. */
  children: ReactNode
}

/**
 * The planner's fullscreen editor on a finger: the toolbar (back, title, « More actions », clear), the map,
 * and under it the elevation strip and the bottom bar that holds the tools.
 *
 * It has two hosts (docs/LEDGER_*.md WEB-183): the fullscreen dialog of the site's form
 * (`RoutePlannerField`) and the page the mobile app shows in a WebView
 * (`src/embed/mobile-planner`). The state is the host's, above it.
 */
export function PlannerTouchFullscreen({
  planner,
  editing,
  leading,
  title,
  onImport,
  onDone,
  menuItems,
  children,
}: PlannerTouchFullscreenProps) {
  const { t } = useTranslation()
  const { controlPoints, isLoading } = planner
  const routeSettings = useRouteSettings(planner)
  return (
    <MapFullscreenShell
      leading={leading}
      title={title}
      // The figures are in the summary line of the bottom bar: not twice
      // (docs/LEDGER_*.md WEB-157).
      actions={
        // Out of the bottom bar, which has no room left for it at 360 px; away from the
        // thumb is also where a destructive action belongs.
        <Group gap={0} wrap="nowrap">
          {/* « Plus d'actions » (docs/LEDGER_*.md WEB-100, B2a): the operations on the whole
              trace and the file. In the header, where the import was waiting for it: the bottom
              bar has no room left at 360 px (WEB-157, WEB-202). */}
          {/* A tap on the map that closes it adds no point (docs/LEDGER_*.md WEB-369) */}
          <Menu position="bottom-end" withinPortal onClose={markMenuDismissed}>
            <Menu.Target>
              <ActionIcon variant="subtle" size="xl" aria-label={t('planner.more')}>
                <IconDotsVertical size={22} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconArrowLoopLeft2 size={18} />}
                onClick={planner.returnToStart}
                disabled={!planner.canReturnToStart}
              >
                {t('planner.returnToStart')}
              </Menu.Item>
              {/* WEB-350: one request at most, none without the engine; the warning is the editing's notification */}
              <Menu.Item
                leftSection={<IconArrowsExchange size={18} />}
                onClick={() => void editing.handleReverse()}
                disabled={!planner.canReverse}
              >
                {t('planner.reverse')}
              </Menu.Item>
              <Menu.Item
                leftSection={<IconArrowsLeftRight size={18} />}
                onClick={() => void editing.handleOutAndBack()}
                disabled={!planner.canOutAndBack}
              >
                {t('planner.outAndBack')}
              </Menu.Item>
              {menuItems}
              <Menu.Item
                leftSection={<IconFileImport size={18} />}
                onClick={onImport}
                disabled={isLoading}
              >
                {t('planner.import')}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
          <ActionIcon
            variant="subtle"
            color="red"
            size="xl"
            onClick={editing.handleClear}
            disabled={controlPoints.length === 0}
            aria-label={t('planner.clear')}
          >
            <IconTrash size={22} />
          </ActionIcon>
        </Group>
      }
      bottom={
        <Box style={{ flexShrink: 0 }}>
          {/* Kept in the DOM folded: the summary button's aria-controls points at it */}
          <Box id={editing.stripId}>
            {!editing.stripCollapsed && (
              <PlannerElevationStrip
                mappable={editing.mappable}
                hoveredIndex={editing.hoveredIndex}
                colorBy={planner.colorBy}
                onColorByChange={planner.setColorBy}
                surfaceStats={planner.surfaceStats}
                onHoverIndex={editing.handleHoverIndex}
                height={STRIP_BODY_HEIGHT_TOUCH}
                selectedWaypoint={editing.selectedWaypoint}
                onSelectWaypoint={editing.handleSelectWaypoint}
              />
            )}
          </Box>
          <PlannerBottomBar
            pointCount={controlPoints.length}
            isLoading={isLoading}
            error={planner.error}
            stats={editing.stats}
            profileOpen={!editing.stripCollapsed}
            onProfileToggle={editing.toggleStrip}
            profileId={editing.stripId}
            canUndo={planner.canUndo}
            canRedo={planner.canRedo}
            onUndo={planner.undo}
            onRedo={planner.redo}
            settings={routeSettings}
            directMode={planner.directMode}
            onDirectModeChange={planner.setDirectMode}
            onDone={onDone}
          />
        </Box>
      }
    >
      {children}
    </MapFullscreenShell>
  )
}
