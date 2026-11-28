import { useMemo } from 'react'
import { Layer, Source } from 'react-map-gl/maplibre'
import { useMantineTheme } from '@mantine/core'
import { WeatherCheckpointMarkers } from '@/components/weather/WeatherCheckpointMarkers'
import { attributionHtml, relativeWindStrokeColors } from '@/lib/weatherOnRoute'
import { EndMarker, StartMarker } from '@/components/map/MapMarkers'
import { routeArrowLayout } from '@/components/map/routeArrowLayout'
import { routeColor } from '@/lib/routeColors'
import { DEMO_PROPOSALS, DEMO_START, DEMO_WEATHER } from './demoMapData'
import type { LngLat } from './demoMapTypes'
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

const LINE_LAYOUT = { 'line-cap': 'round', 'line-join': 'round' } as const

const GENERATOR_LINES = [line(DEMO_PROPOSALS[0].coordinates), line(DEMO_PROPOSALS[1].coordinates)]
const GROUP_LINE = line(DEMO_GROUP_A.route.coordinates)

/**
 * The two proposals as the generator draws them, the first one selected: MapLibre stacks layers in
 * insertion order, so the second goes first and the selected line lands on top.
 */
export function GeneratorScene() {
  return (
    <>
      {[1, 0].map((i) => (
        <Source key={i} id={`gen-${i}`} type="geojson" data={GENERATOR_LINES[i]}>
          {i === 0 && (
            <Layer
              id="gen-casing-0"
              type="line"
              layout={LINE_LAYOUT}
              paint={{ 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 1 }}
            />
          )}
          <Layer
            id={`gen-line-${i}`}
            type="line"
            layout={LINE_LAYOUT}
            paint={{
              'line-color': routeColor(i),
              'line-width': i === 0 ? 5 : 3,
              'line-opacity': i === 0 ? 1 : 0.75,
            }}
          />
          {i === 0 && <Layer id="gen-arrows-0" type="symbol" layout={routeArrowLayout} />}
        </Source>
      ))}
      <StartMarker longitude={DEMO_START[0]} latitude={DEMO_START[1]} />
    </>
  )
}

/** The group's route, a generated one made static, in the colour of the group's card. */
export function GroupScene() {
  const coordinates = DEMO_GROUP_A.route.coordinates
  const first = coordinates[0]
  const last = coordinates[coordinates.length - 1]
  return (
    <>
      <Source id="group-route" type="geojson" data={GROUP_LINE}>
        <Layer
          id="group-casing"
          type="line"
          layout={LINE_LAYOUT}
          paint={{ 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 1 }}
        />
        <Layer
          id="group-line"
          type="line"
          layout={LINE_LAYOUT}
          paint={{ 'line-color': routeColor(0), 'line-width': 5, 'line-opacity': 1 }}
        />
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
 * The ride map in its wind mode (`?color=wind`, RouteTrackMap): the route cut where the relative wind
 * changes, each stretch in its colour, the forecast's credit, the start and finish, and the real
 * checkpoint badges.
 */
export function WeatherScene() {
  const theme = useMantineTheme()
  const colors = useMemo(() => relativeWindStrokeColors(theme), [theme])
  const segments = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: DEMO_WEATHER.segments.map((s) => ({
        type: 'Feature',
        properties: { color: colors[s.relativeWind] },
        geometry: { type: 'LineString', coordinates: s.coordinates },
      })),
    }),
    [colors]
  )
  const first = DEMO_WEATHER_LINE[0]
  const last = DEMO_WEATHER_LINE[DEMO_WEATHER_LINE.length - 1]
  return (
    <>
      <Source id="route-segments" type="geojson" data={segments}>
        <Layer
          id="route-line"
          type="line"
          paint={{ 'line-color': ['get', 'color'], 'line-width': 8, 'line-opacity': 0.8 }}
        />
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
