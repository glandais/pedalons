import Map, { AttributionControl } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import '@/components/map/setupMaplibreWorker'
import { Box } from '@mantine/core'
import { MapImages } from '@/components/map/MapImages'
import { DEMO_PROPOSALS, DEMO_WEATHER } from './demoMapData'
import type { LngLat } from './demoMapTypes'
import type { DemoMapScene } from './DemoMap'
import { GeneratorScene, GroupScene, WeatherScene } from './demoMapScenes'
import { DEMO_GROUP_A } from './demoScenario'
import { MapToneProvider } from '@/lib/mapPalette'

type Bounds = [LngLat, LngLat]
type Padding = { top: number; right: number; bottom: number; left: number }

const union = (a: Bounds, b: Bounds): Bounds => [
  [Math.min(a[0][0], b[0][0]), Math.min(a[0][1], b[0][1])],
  [Math.max(a[1][0], b[1][0]), Math.max(a[1][1], b[1][1])],
]

// The bottom clears the one-line credit (`.demo-map`, index.css) and half a start or finish marker.
const SCENES: Record<DemoMapScene, { bounds: Bounds; padding: Padding }> = {
  generator: {
    bounds: union(DEMO_PROPOSALS[0].bounds, DEMO_PROPOSALS[1].bounds),
    padding: { top: 40, right: 40, bottom: 48, left: 40 },
  },
  group: {
    bounds: DEMO_GROUP_A.route.bounds,
    padding: { top: 16, right: 16, bottom: 40, left: 16 },
  },
  // The top leaves room for the header pill and for the badges, which stand above their point.
  weather: { bounds: DEMO_WEATHER.bounds, padding: { top: 48, right: 24, bottom: 44, left: 24 } },
}

interface DemoMapViewProps {
  scene: DemoMapScene
  styleUrl: string
  attribution?: string
  dark: boolean
}

/** The heavy half of `DemoMap`: loaded lazily, on the client only. */
export function DemoMapView({ scene, styleUrl, attribution, dark }: DemoMapViewProps) {
  const { bounds, padding } = SCENES[scene]
  return (
    <Box w="100%" h="100%" className={dark ? 'demo-map dark' : 'demo-map'}>
      <Map
        mapLib={maplibregl}
        mapStyle={styleUrl}
        projection="mercator"
        style={{ width: '100%', height: '100%' }}
        initialViewState={{ bounds, fitBoundsOptions: { padding } }}
        interactive={false}
        attributionControl={false}
        onResize={(e) => e.target.fitBounds(bounds, { padding, duration: 0 })}
      >
        {/* The credit is owed whatever the interaction. Not compact: `inert` means the ⓘ could never be
            opened. The key rebuilds the control on a light/dark switch. */}
        <AttributionControl key={styleUrl} customAttribution={attribution} compact={false} />
        <MapImages />
        {/* The traces take the tone of this map's own basemap (light or dark, never the visitor's). */}
        <MapToneProvider tone={dark ? 'dark' : 'light'}>
          {scene === 'generator' && <GeneratorScene />}
          {scene === 'group' && <GroupScene />}
          {scene === 'weather' && <WeatherScene />}
        </MapToneProvider>
      </Map>
    </Box>
  )
}
