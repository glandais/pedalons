import { useMemo, useState } from 'react'
import type { TripDto, TripWeatherDto } from '@/api/dto'
import {
  OverviewMap,
  type OverviewMapProps,
  type OverviewAllModes,
  type OverviewLayerChild,
} from '@/components/publication/OverviewMap'
import type { ColorByOption } from '@/components/route/ColorByControl'
import type { MapRouteItem } from '@/components/route/RoutesMapView'
import { combinedWindLegend, tripMapWinds } from '@/lib/tripWeatherOnMap'

/**
 * What colours the overview map's traces: one colour per stage (the default), the wind of each
 * stage (ledger WEB-118), or its grade and wind together (WEB-247). The overview's own, as `RouteMapColorBy` is the group's.
 */
export type TripMapMode = 'stages' | 'wind' | 'difficulty'

/**
 * The stage whose layers a trip's map offers: the one chosen in the page's bar, else today's while
 * the trip is under way, else the first with a route (`tripLayerStage`, docs/LEDGER_*.md WEB-329).
 */
export type TripMapLayerStage = OverviewLayerChild

/**
 * The one map of a trip of several stages, « Tous » and each stage alike (docs/LEDGER_*.md WEB-329,
 * on the ride's model, WEB-310): `OverviewMap` with a trip's modes for « Tous ». With a forecast,
 * its Météo mode (WEB-118, plan 2026-10-24-weather-on-map.md §5 palier 3 lot B): every stage with
 * a wind forecast coloured by its own wind, at its own day, its badges read in its own zone
 * (`tripMapWinds`), under a « Étapes | Météo | Difficulté » switch (the last, the grade and the
 * wind together, WEB-247), with one legend for the stages taken together (`combinedWindLegend`:
 * their shares add up). Never the default; on offer only when a stage has a forecast — not on a
 * trip over or cancelled, not for a stage gone —, and a refetch losing them falls back on the
 * stages. The switch is completed with the layers of `layerStage` (Pente, Revêtement), whose choice
 * goes to the stage's address (`onLayer`); the mode of « Tous » is kept across a stage and back,
 * this adapter staying mounted.
 */
export function TripOverviewMap({
  trip,
  weather,
  staged,
  layerStage,
  ...rest
}: {
  trip: TripDto
  /** `tripMapStages(trip).items`, stable across hovers (the map would refetch and refit on a new array). */
  items: MapRouteItem[]
  teamSlug: string
  /** `GET …/trips/{tripSlug}/weather`, the page's own read. */
  weather: TripWeatherDto | undefined
  /** A stage is chosen in the page's bar: its layers, without « Étapes | Météo | Difficulté ». */
  staged: boolean
  /** The stage whose layers the switch offers; none (a stage without route): no layer. */
  layerStage?: TripMapLayerStage
  /** On « Tous », Pente or Revêtement was asked for: the page opens `layerStage` in it. */
  onLayer: (colorBy: ColorByOption) => void
  /** The layer stage's zone: the passages of its forecast's points read in it. */
  timezone: string
  /** The checkpoint shared with the stage's « Heure par heure » (WEB-117). */
  selectedCheckpoint?: number | null
  onSelectCheckpoint?: (index: number | null) => void
  highlightedItemId: string | null
  onItemHover: (itemId: string | null) => void
  /** The stage chosen by a click on its trace, lit on its card too, as on a ride (WEB-155). */
  selectedItemId: string | null
  onItemSelect: (itemId: string) => void
  /** The chosen stage's climbs (WEB-340). */
  climbs?: OverviewMapProps['climbs']
}) {
  const [chosenMode, setMode] = useState<TripMapMode>('stages')
  const winds = useMemo(() => tripMapWinds(trip, weather), [trip, weather])
  const legend = useMemo(() => combinedWindLegend([...winds.values()].map((w) => w.leg)), [winds])
  const mode: TripMapMode = legend ? chosenMode : 'stages'
  const windMode = mode === 'stages' ? undefined : mode

  const allModes: OverviewAllModes = {
    options: legend ? ['stages', 'wind', 'difficulty'] : ['stages'],
    value: mode,
    onChange: (next) => setMode(next as TripMapMode),
    map:
      windMode && legend
        ? {
            winds,
            windColoring: windMode,
            windAttribution: weather?.attribution,
            // A trip with its own route has no stage and no overview: always the stages here
            windLegend: {
              mode: windMode,
              leg: legend,
              subject: 'trip',
              attribution: weather?.attribution,
            },
          }
        : undefined,
  }

  return (
    <OverviewMap
      {...rest}
      childChosen={staged}
      layerChild={layerStage}
      allModes={allModes}
      subject="stage"
      modeTestId="trip-map-mode"
      // Each stage's, from its own start; the badges of the two weather modes take their place (WEB-146)
      kmMarkers={!windMode}
      attribution={weather?.attribution}
      forecasts={winds}
    />
  )
}
