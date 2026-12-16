import type { WeatherAttributionDto } from '@/api/dto'
import type { ColorByOption } from '@/components/route/ColorByControl'
import type { MapRouteItem } from '@/components/route/RoutesMapView'
import {
  OverviewMap,
  type OverviewMapProps,
  type OverviewAllModes,
  type OverviewLayerChild,
} from '@/components/publication/OverviewMap'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'

/**
 * The group whose layers a ride's map offers: the one chosen in the page's bar, else the reader's,
 * else the first with a route (docs/LEDGER_*.md WEB-310).
 */
export type RideMapLayerGroup = OverviewLayerChild

// « Tous » of a ride draws its routes only: every other mode is a group's layer (docs/LEDGER_*.md WEB-328)
const RIDE_ALL_MODES: OverviewAllModes = {
  options: ['routes'],
  value: 'routes',
  onChange: () => {},
}

/**
 * The one map of a ride of several groups, « Tous » and each group alike (docs/LEDGER_*.md WEB-310):
 * `OverviewMap` with a ride's modes for « Tous » — « Parcours », then the layers of the group, whose
 * choice goes to the group's address (`onLayer`) — and the km markers on a single trace only (WEB-146).
 */
export function RideOverviewMap({
  grouped,
  layerGroup,
  ...rest
}: {
  /** One per distinct route, stable across hovers (the map would refetch and refit on a new array). */
  items: MapRouteItem[]
  teamSlug: string
  /** A group is chosen in the page's bar: its layers, without « Parcours ». */
  grouped: boolean
  /** The group whose layers the switch offers; none: no layer. */
  layerGroup?: RideMapLayerGroup
  /** On « Tous », a layer was asked for: the page goes to that group's address in this mode. */
  onLayer: (colorBy: ColorByOption) => void
  /** The chosen group's climbs (WEB-340). */
  climbs?: OverviewMapProps['climbs']
  /** The forecast's credit, owed while the wind colours the line. */
  attribution?: WeatherAttributionDto
  /** The ride's zone: the passages of the forecast's points read in it. */
  timezone: string
  /** The checkpoint whose badge is lit, when the page shares it with « Heure par heure » (WEB-117). */
  selectedCheckpoint?: number | null
  onSelectCheckpoint?: (index: number | null) => void
  /** The forecasts by map item id (`rideMapWinds`): the profile's tooltip says the wind on « Tous ». */
  forecasts: ReadonlyMap<string, MapItemWind>
  highlightedItemId: string | null
  onItemHover: (itemId: string | null) => void
  selectedItemId: string | null
  onItemSelect: (itemId: string) => void
}) {
  return (
    <OverviewMap
      {...rest}
      childChosen={grouped}
      layerChild={layerGroup}
      allModes={RIDE_ALL_MODES}
      subject="group"
      modeTestId="ride-map-mode"
      kmMarkers={rest.items.length === 1}
    />
  )
}
