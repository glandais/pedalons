import { lazy, useMemo, useState } from 'react'
import { Stack } from '@mantine/core'
import type { TripDto, TripWeatherDto } from '@/api/dto'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { DeferredMap } from '@/components/map/DeferredMap'
import { ColorByControl } from '@/components/route/ColorByControl'
import type { MapRouteItem } from '@/components/route/RoutesMapView'
import { framedMapHeight } from '@/components/route/routeMapLayout'
import { useMapHeight } from '@/hooks/useResponsive'
import { combinedWindLegend, tripMapWinds } from '@/lib/tripWeatherOnMap'

// Lazy load the map component (pulls in map-vendor ~1MB and chart-vendor ~150KB)
const RoutesMapView = lazy(() =>
  import('@/components/route/RoutesMapView').then((m) => ({ default: m.RoutesMapView }))
)

/**
 * What colours the overview map's traces: one colour per stage (the default), the wind of each
 * stage (ledger WEB-118), or its grade and wind together (WEB-247). The overview's own, as `RouteMapColorBy` is the group's.
 */
export type TripMapMode = 'stages' | 'wind' | 'difficulty'

/**
 * A trip's overview map — its own route, or every stage's — and, with a forecast, its Météo mode
 * (ledger WEB-118, plan 2026-10-24-weather-on-map.md §5 palier 3 lot B): every stage with a wind
 * forecast coloured by its own wind, at its own day, its badges read in its own zone
 * (`tripMapWinds`), under a « Étapes | Météo | Difficulté » switch (the last, the grade and
 * the wind together, WEB-247), with one legend for the stages taken together
 * (`combinedWindLegend`: their shares add up). Never the default; on offer only when a stage has a
 * forecast — not on a trip over or cancelled, not for a stage gone —, and a refetch losing them
 * falls back on the stages.
 */
export function TripOverviewMap({
  trip,
  items,
  teamSlug,
  weather,
  highlightedItemId,
  onItemHover,
  selectedItemId,
  onItemSelect,
}: {
  trip: TripDto
  /** One per trace, stable across hovers (the map would refetch and refit on a new array). */
  items: MapRouteItem[]
  teamSlug: string
  /** `GET …/trips/{tripSlug}/weather`, the page's own read. */
  weather: TripWeatherDto | undefined
  highlightedItemId: string | null
  onItemHover: (itemId: string | null) => void
  /** The stage chosen by a click on its trace, lit on its card too, as on a ride (WEB-155). */
  selectedItemId?: string | null
  onItemSelect?: (itemId: string) => void
}) {
  const [chosenMode, setMode] = useState<TripMapMode>('stages')
  const winds = useMemo(() => tripMapWinds(trip, weather), [trip, weather])
  const legend = useMemo(() => combinedWindLegend([...winds.values()].map((w) => w.leg)), [winds])
  const mode: TripMapMode = legend ? chosenMode : 'stages'
  const windMode = mode === 'stages' ? undefined : mode

  const mapHeight = useMapHeight('sticky')

  return (
    <Stack gap="xs">
      <ErrorBoundary variant="inline">
        <DeferredMap height={framedMapHeight(mapHeight)}>
          <RoutesMapView
            // The page's sticky column filling the visible height (.detail-map--fill, WEB-134)
            variant="sticky"
            items={items}
            teamSlug={teamSlug}
            highlightedItemId={highlightedItemId}
            onItemHover={onItemHover}
            selectedItemId={selectedItemId}
            onItemSelect={onItemSelect}
            winds={windMode && winds}
            windColoring={windMode}
            windAttribution={windMode ? weather?.attribution : undefined}
            windLegend={
              windMode && legend
                ? {
                    mode: windMode,
                    leg: legend,
                    // A trip on its own route has no stage: its single leg
                    subject: trip.routeSlug ? 'stage' : 'trip',
                    attribution: weather?.attribution,
                  }
                : undefined
            }
            forecasts={winds}
            // Each stage's, from its own start; the badges of the two weather modes take their place (WEB-146)
            kmMarkers={!windMode}
          />
        </DeferredMap>
      </ErrorBoundary>
      <ColorByControl
        value={mode}
        onChange={setMode}
        options={legend ? ['stages', 'wind', 'difficulty'] : ['stages']}
        testId="trip-map-mode"
      />
    </Stack>
  )
}
