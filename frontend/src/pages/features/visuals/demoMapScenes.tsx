import { useMemo } from 'react'
import { Layer, Source } from 'react-map-gl/maplibre'
import { WeatherCheckpointMarkers } from '@/components/weather/WeatherCheckpointMarkers'
import { attributionHtml } from '@/lib/weatherOnRoute'
import { EndMarker, StartMarker } from '@/components/map/MapMarkers'
import { createGradientLineFeatures } from '@/components/map/mapUtils'
import { routeArrowLayout } from '@/components/map/routeArrowLayout'
import { TraceLayers } from '@/components/map/TraceLayers'
import { windLineColorAt } from '@/hooks/useRouteWindColors'
import { multiTrackStroke, slopeColor, useMapPalette } from '@/lib/mapPalette'
import { DEMO_PROPOSALS, DEMO_START } from './demoMapData'
import type { LngLat } from './demoMapTypes'
import { DEMO_GROUP_TRACKS } from './demoGroupTrack'
import { DEMO_GROUP_A, DEMO_TIMEZONE } from './demoScenario'
import {
  DEMO_LEG,
  DEMO_WEATHER_ATTRIBUTION,
  DEMO_WEATHER_LINE,
  DEMO_WEATHER_TRACKS,
} from './demoWeatherLeg'

const line = (coordinates: LngLat[]): GeoJSON.Feature<GeoJSON.LineString> => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'LineString', coordinates },
})

const GENERATOR_LINES = [line(DEMO_PROPOSALS[0].coordinates), line(DEMO_PROPOSALS[1].coordinates)]
const GROUP_LINE = line(DEMO_GROUP_A.route.coordinates)

/**
 * The two proposals as the generator draws them, the first one selected: MapLibre stacks layers in
 * insertion order, so the second goes first and the selected line lands on top.
 */
export function GeneratorScene() {
  const palette = useMapPalette()
  return (
    <>
      {[1, 0].map((i) => (
        <Source key={i} id={`gen-${i}`} type="geojson" data={GENERATOR_LINES[i]}>
          <TraceLayers
            id={`gen-line-${i}`}
            stroke="track"
            color={multiTrackStroke(palette, i).color}
            dashed={multiTrackStroke(palette, i).dashed}
            selected={i === 0}
          />
          {i === 0 && <Layer id="gen-arrows-0" type="symbol" layout={routeArrowLayout} />}
        </Source>
      ))}
      <StartMarker longitude={DEMO_START[0]} latitude={DEMO_START[1]} />
    </>
  )
}

/** The group's route, a generated one made static, coloured by its slope as on the group's page. */
export function GroupScene() {
  const palette = useMapPalette()
  const segments = useMemo(
    () =>
      createGradientLineFeatures(DEMO_GROUP_TRACKS, undefined, {
        slopeColor: (grade) => slopeColor(palette, grade),
      }),
    [palette]
  )
  const coordinates = DEMO_GROUP_A.route.coordinates
  const first = coordinates[0]
  const last = coordinates[coordinates.length - 1]
  return (
    <>
      <Source id="group-segments" type="geojson" data={segments}>
        <TraceLayers id="group-line" stroke="track" color={['get', 'color']} />
      </Source>
      <Source id="group-route" type="geojson" data={GROUP_LINE}>
        <Layer id="group-arrows" type="symbol" layout={routeArrowLayout} />
      </Source>
      <StartMarker longitude={first[0]} latitude={first[1]} />
      <EndMarker longitude={last[0]} latitude={last[1]} />
    </>
  )
}

const WEATHER_DIRECTION = line(DEMO_WEATHER_LINE)
const WEATHER_CREDIT = attributionHtml(DEMO_WEATHER_ATTRIBUTION)
const EMPTY_FEATURES: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

/**
 * The ride map in its wind mode (`?color=wind`, RouteTrackMap): the route on the continuous ramp of
 * the wind met, its angle and its strength, by the real map's own helpers (docs/LEDGER_*.md WEB-245), the forecast's credit, the start and finish, and the real
 * checkpoint badges.
 */
export function WeatherScene() {
  const palette = useMapPalette()
  const segments = useMemo(
    () =>
      createGradientLineFeatures(
        DEMO_WEATHER_TRACKS,
        windLineColorAt(DEMO_WEATHER_TRACKS, DEMO_LEG, palette.wind, palette.slope.neutral),
        { slopeColor: (grade) => slopeColor(palette, grade) }
      ),
    [palette]
  )
  const first = DEMO_WEATHER_LINE[0]
  const last = DEMO_WEATHER_LINE[DEMO_WEATHER_LINE.length - 1]
  return (
    <>
      <Source id="route-segments" type="geojson" data={segments}>
        <TraceLayers id="route-line" stroke="track" color={['get', 'color']} />
      </Source>
      {/* The credit of what colours the line, on a source of its own as on the real map. */}
      <Source
        id="route-line-credit"
        type="geojson"
        data={EMPTY_FEATURES}
        attribution={WEATHER_CREDIT}
      >
        <Layer id="route-line-credit" type="line" paint={{ 'line-opacity': 0 }} />
      </Source>
      <Source id="route-direction" type="geojson" data={WEATHER_DIRECTION}>
        <Layer id="route-direction-arrows" type="symbol" layout={routeArrowLayout} />
      </Source>
      <StartMarker longitude={first[0]} latitude={first[1]} />
      <EndMarker longitude={last[0]} latitude={last[1]} />
      <WeatherCheckpointMarkers
        tracks={DEMO_WEATHER_TRACKS}
        leg={DEMO_LEG}
        timezone={DEMO_TIMEZONE}
      />
    </>
  )
}
