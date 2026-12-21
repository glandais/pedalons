import { useTranslation } from 'react-i18next'
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowLoopLeft2,
  IconArrowsExchange,
  IconArrowsLeftRight,
  IconFileImport,
  IconLineDashed,
  IconTrash,
} from '@tabler/icons-react'
import { Box, Divider } from '@mantine/core'
import { MapToolbarButton } from '@/components/map/MapToolbarButton'
import { directShortcut } from '@/lib/plannerErrors'
import { PlannerHelpControl } from './PlannerHelpControl'
import { PlannerStatus } from './PlannerStatus'
import { RouteSettingsButton } from './RouteSettings'
import type { RouteSettingsModel } from './routeSettingsModel'

interface PlannerToolbarProps {
  /** Number of control points the user placed. */
  pointCount: number
  isLoading: boolean
  /** Already translated message of the last routing failure. */
  error: string | null
  /** Distance and ascent (metres) of the computed route; given once it has two points. */
  stats?: { distance: number; ascend: number }
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  directMode: boolean
  onDirectModeChange: (on: boolean) => void
  /** The « Réglages du tracé » panel: practice, calculation, traffic, hills, recalculation. */
  settings: RouteSettingsModel
  /** « Retour au départ » (B2a): one last leg from the end back to the start. */
  onReturnToStart?: () => void
  /** Two points at least, the end away from the start, no calculation running. */
  canReturnToStart?: boolean
  /** « Inverser le sens » (WEB-350): the whole trace the other way, fitted by one request at most. */
  onReverse?: () => void
  /** Two points at least, no calculation running. */
  canReverse?: boolean
  /** « Aller-retour » (WEB-350): the same roads back to the start, one request at most. */
  onOutAndBack?: () => void
  /** Like `canReturnToStart`. */
  canOutAndBack?: boolean
  /** Given where the map holds the tool: adds « Import a GPX file ». */
  onImport?: () => void
  /**
   * Given inline, where nothing else on the page clears the trace (the fullscreen editor has its
   * own button in its header): adds « Clear ».
   */
  onClear?: () => void
}

const separator = <Divider orientation="vertical" color="var(--ml-c-bg-3)" my={6} mx={2} />

/**
 * The planner's tools on a mouse, in one toolbar at the bottom centre of the map, inline and
 * fullscreen alike (docs/LEDGER_*.md WEB-157): the summary of the trace (distance, D+, points, the
 * calculation or the routing error), then history, how the next leg is drawn, and the file and
 * help. Its buttons keep the names (and shortcuts) they had in the map's control column. On a
 * finger the same tools are in `PlannerBottomBar`, outside the map.
 *
 * An error gets a line of its own when the map is too narrow for both (docs/LEDGER_*.md WEB-299): it
 * used to shrink to nothing there, and the click seemed to do nothing.
 *
 * It is laid next to the map, not in it: a click on it never reaches MapLibre, so it never places a
 * point. The surface and the buttons follow the map controls' `--ml-*` variables (index.css).
 */
export function PlannerToolbar({
  pointCount,
  isLoading,
  error,
  stats,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  directMode,
  onDirectModeChange,
  settings,
  onReturnToStart,
  canReturnToStart = false,
  onReverse,
  canReverse = false,
  onOutAndBack,
  canOutAndBack = false,
  onImport,
  onClear,
}: PlannerToolbarProps) {
  const { t } = useTranslation()
  const hasSummary = pointCount > 0 || isLoading || error !== null || stats !== undefined

  return (
    <Box
      role="toolbar"
      aria-label={t('planner.toolbar')}
      className="map-toolbar"
      data-error={!!error || undefined}
    >
      {hasSummary && (
        // Shrinks first, the buttons never: a long error is truncated (full text in a tooltip).
        <Box
          px="xs"
          style={{ flex: error ? '1 1 22rem' : '0 1 auto', minWidth: 0, overflow: 'hidden' }}
        >
          <PlannerStatus
            pointCount={pointCount}
            isLoading={isLoading}
            error={error}
            stats={stats}
          />
        </Box>
      )}
      <Box className="map-toolbar__tools">
        {hasSummary && !error && separator}
        <MapToolbarButton
          label={t('planner.undo')}
          icon={<IconArrowBackUp size={20} />}
          onClick={onUndo}
          disabled={!canUndo}
        />
        <MapToolbarButton
          label={t('planner.redo')}
          icon={<IconArrowForwardUp size={20} />}
          onClick={onRedo}
          disabled={!canRedo}
        />
        {separator}
        {/* Its name is constant: the pressed state says whether it is on; the modifier key, held at
            the moment of a gesture, is not reflected here. */}
        <MapToolbarButton
          label={t('planner.direct.toggle.mouse', { shortcut: directShortcut(t) })}
          icon={<IconLineDashed size={20} />}
          onClick={() => onDirectModeChange(!directMode)}
          active={directMode}
        />
        <RouteSettingsButton settings={settings} trigger="toolbar" />
        {separator}
        {/* The operations on the whole trace, next to the file. No shortcut: a stray key would cost
            a router request (docs/LEDGER_*.md WEB-100, B2a) or turn the whole trace round without
            the user understanding why (WEB-350). */}
        {onReturnToStart && (
          <MapToolbarButton
            label={t('planner.returnToStart')}
            icon={<IconArrowLoopLeft2 size={20} />}
            onClick={onReturnToStart}
            disabled={!canReturnToStart}
          />
        )}
        {onReverse && (
          <MapToolbarButton
            label={t('planner.reverse')}
            icon={<IconArrowsExchange size={20} />}
            onClick={onReverse}
            disabled={!canReverse}
          />
        )}
        {onOutAndBack && (
          <MapToolbarButton
            label={t('planner.outAndBack')}
            icon={<IconArrowsLeftRight size={20} />}
            onClick={onOutAndBack}
            disabled={!canOutAndBack}
          />
        )}
        {onImport && (
          <MapToolbarButton
            label={t('planner.import')}
            icon={<IconFileImport size={20} />}
            onClick={onImport}
            disabled={isLoading}
          />
        )}
        <PlannerHelpControl />
        {onClear && (
          <>
            {separator}
            <MapToolbarButton
              label={t('planner.clear')}
              icon={<IconTrash size={20} />}
              onClick={onClear}
              disabled={pointCount === 0}
            />
          </>
        )}
      </Box>
    </Box>
  )
}
