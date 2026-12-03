import { useReducer } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionIcon, Box, Modal } from '@mantine/core'
import { IconArrowLeft } from '@tabler/icons-react'
import type {
  CompassPoint,
  GeneratedRouteDto,
  GeoPoint,
  RouteGeneratorType,
  TeamDetailDto,
} from '@/api/dto'
import { pointToParam } from '@/lib/routeGenerator'
import {
  GENERATOR_DEFAULT_DISCOVERY,
  GENERATOR_DEFAULT_KM,
  GENERATOR_MAX_KM,
  GENERATOR_MIN_KM,
} from '@/hooks/filters/routeGeneratorFilters'
import { MapFullscreenShell } from '../map/MapFullscreenShell'
import {
  RouteGeneratorPanel,
  type GeneratorParamPatch,
  type RouteGeneratorPanelParams,
  type UnplacedPlaces,
} from './RouteGeneratorPanel'

type Action =
  | { kind: 'patch'; patch: GeneratorParamPatch }
  | { kind: 'generate' }
  | { kind: 'more' }
  | { kind: 'select'; index: number }

const INITIAL: RouteGeneratorPanelParams = {
  distanceKm: GENERATOR_DEFAULT_KM,
  discovery: GENERATOR_DEFAULT_DISCOVERY,
  seed: 0,
  selected: 0,
  go: false,
}

/** The same rules as the page's query string (`generatorParamPatch`), over local state. */
function reduce(state: RouteGeneratorPanelParams, action: Action): RouteGeneratorPanelParams {
  switch (action.kind) {
    case 'patch':
      return { ...state, ...action.patch, go: false, seed: 0, selected: 0 }
    case 'generate':
      return state.go ? { ...state, seed: state.seed + 1, selected: 0 } : { ...state, go: true }
    case 'more':
      return { ...state, seed: state.seed + 1, selected: 0, go: true }
    case 'select':
      return { ...state, selected: action.index }
  }
}

export interface RouteGeneratorInitialParams {
  start?: GeoPoint
  /** Absent: a loop. */
  end?: GeoPoint
  /** Absent: the team's dominant type, as today. */
  type?: RouteGeneratorType
  /** The distance to start from, km; brought into the generator's bounds. Absent: the generator's default. */
  distanceKm?: number
  /** The wished direction. The engine ignores it when the end is far (a loop or a close end only). */
  bearing?: CompassPoint
  /**
   * The names of the host's places that have no position: their point could not be passed, so the
   * panel says so instead of falling back silently (an unplaced end would have been a loop).
   */
  unplaced?: UnplacedPlaces
}

function initialState(p?: RouteGeneratorInitialParams): RouteGeneratorPanelParams {
  return {
    ...INITIAL,
    ...(p?.start && { start: pointToParam(p.start) }),
    ...(p?.end && { end: pointToParam(p.end) }),
    ...(p?.type && { type: p.type }),
    ...(p?.distanceKm !== undefined &&
      Number.isFinite(p.distanceKm) && {
        distanceKm: Math.min(
          GENERATOR_MAX_KM,
          Math.max(GENERATOR_MIN_KM, Math.round(p.distanceKm))
        ),
      }),
    ...(p?.bearing && { bearing: p.bearing }),
  }
}

interface RouteGeneratorModalProps {
  opened: boolean
  onClose: () => void
  team: TeamDetailDto
  /** A candidate was chosen: the editor loads it into the planner. */
  onUse: (candidate: GeneratedRouteDto, type: RouteGeneratorType) => void
  /** Read once, at mounting: the host mounts the modal opened. */
  initialParams?: RouteGeneratorInitialParams
}

/**
 * The generator inside the route editor, for a creation (ledger `WEB-179`): the same panel as the
 * page, in a fullscreen dialog, so that a ride or trip form hosting the editor keeps its unsaved
 * state. The parameters live here, in local state, kept while the editor is open. The query cache
 * is the page's, so a request already made is not sent again.
 */
export function RouteGeneratorModal({
  opened,
  onClose,
  team,
  onUse,
  initialParams,
}: RouteGeneratorModalProps) {
  const { t } = useTranslation()
  const [params, dispatch] = useReducer(reduce, initialParams, initialState)
  return (
    <Modal.Root
      opened={opened}
      onClose={onClose}
      fullScreen
      padding={0}
      // Escape never closes it, as for the planner's editor: the back arrow does
      closeOnEscape={false}
      lockScroll={false}
      zIndex={300}
      transitionProps={{ duration: 0 }}
    >
      <Modal.Content h="100dvh">
        <MapFullscreenShell
          leading={
            <ActionIcon variant="subtle" size="lg" onClick={onClose} aria-label={t('actions.back')}>
              <IconArrowLeft size={20} />
            </ActionIcon>
          }
          title={
            <Modal.Title fz="md" fw={600} lh="inherit">
              {t('routeGenerator.title')}
            </Modal.Title>
          }
        >
          <Box h="100%" style={{ overflowY: 'auto' }}>
            <RouteGeneratorPanel
              team={team}
              layout="modal"
              params={params}
              onParamsChange={(patch) => dispatch({ kind: 'patch', patch })}
              onGenerate={() => dispatch({ kind: 'generate' })}
              onMoreProposals={() => dispatch({ kind: 'more' })}
              onSelect={(index) => dispatch({ kind: 'select', index })}
              onOpen={onUse}
              unplaced={initialParams?.unplaced}
            />
          </Box>
        </MapFullscreenShell>
      </Modal.Content>
    </Modal.Root>
  )
}
