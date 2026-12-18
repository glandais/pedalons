import { lazy, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Stack, Text } from '@mantine/core'
import type { CompassPoint, GeneratedRouteDto, GeoPoint, RouteGeneratorType } from '@/api/dto'
import type { SaveCost } from '@/components/ride/sheet/sheetRoutes'
import { DeferredMap } from '@/components/map/DeferredMap'
import { CatalogRose } from '@/components/routeGenerator/CatalogRose'
import {
  shownIndex,
  type RouteGeneratorCatalog,
} from '@/components/routeGenerator/useRouteGeneratorCatalog'
import { useUnits } from '@/hooks/useUnits'
import { wholeDistanceText } from '@/utils/unitFormat'

// MapLibre stays out of the programme's page: the map's chunk loads once the section is open
const RouteGeneratorMap = lazy(() =>
  import('@/components/routeGenerator/RouteGeneratorMap').then((m) => ({
    default: m.RouteGeneratorMap,
  }))
)

const noop = () => {}

interface ProgrammeStudyListProps {
  catalog: RouteGeneratorCatalog
  type: RouteGeneratorType
  start: GeoPoint | undefined
  cost: SaveCost
  /** A save is under way, or the group may not take a route: « Mettre au programme » waits. */
  disabled: boolean
  onPut: (route: GeneratedRouteDto) => void
}

/**
 * The proposals « à étudier » of a cell of the programme (docs/LEDGER_*.md WEB-254, lot 3, plan
 * docs/plans/2026-12-15-programme-de-sorties.md §8): the loops the generator prepared during the
 * night from the team's usual start, one per bearing, studied on the map with their figures. Nothing
 * is recorded: a proposal becomes a route only once put into the programme, which creates it
 * (counted in the planner quota, said before) and gives it to the group.
 */
export function ProgrammeStudyList({
  catalog,
  type,
  start,
  cost,
  disabled,
  onPut,
}: ProgrammeStudyListProps) {
  const { t, i18n } = useTranslation()
  const { unitSystem } = useUnits()
  const [bearing, setBearing] = useState<CompassPoint | undefined>(undefined)
  const [hovered, setHovered] = useState<number | null>(null)
  const shown = shownIndex(catalog.routes, bearing)
  const lines = useMemo(() => catalog.routes.map((entry) => entry.route), [catalog.routes])
  const band = wholeDistanceText(catalog.band * 1000, unitSystem, i18n.language)
  const spent = cost.kind === 'spent'

  return (
    <Stack gap="sm" data-testid="programme-study">
      <DeferredMap height="260px">
        <RouteGeneratorMap
          start={start}
          candidates={lines}
          selected={shown}
          hovered={hovered}
          clickMode={null}
          onPick={noop}
          onCancelClickMode={noop}
          onSelect={(index) => setBearing(catalog.routes[index]?.bearing)}
          height="260px"
        />
      </DeferredMap>
      <CatalogRose
        routes={catalog.routes}
        band={catalog.band}
        preparedAt={catalog.preparedAt}
        bearing={bearing}
        type={type}
        title={t('rideProgram.study.title')}
        text={t('rideProgram.study.text', { distance: band })}
        onBearing={setBearing}
        onHover={setHovered}
        onOpen={onPut}
        openLabel={t('rideProgram.study.put')}
        openDisabled={disabled || spent}
        openDisabledReason={spent ? t('rideProgram.study.spent') : undefined}
      />
      <Text size="xs" c="dimmed" data-testid="programme-study-cost">
        {cost.kind === 'counted'
          ? t('rideProgram.study.cost', { limit: cost.limit, remaining: cost.remaining })
          : spent
            ? t('rideProgram.study.spent')
            : t('rideProgram.study.costFree')}
      </Text>
    </Stack>
  )
}
