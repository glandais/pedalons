import { useEffect, useState } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import type { MapTerrainDto } from '@/api/dto'
import {
  CONTOUR_LABEL_LAYER_ID,
  CONTOUR_LINE_LAYER_ID,
  CONTOUR_MIN_ZOOM,
  CONTOUR_SOURCE_ID,
  CONTOUR_SOURCE_LAYER,
  CONTOUR_THRESHOLDS,
  contourBeforeId,
  contourColors,
  contourLabelFont,
  demTilesFrom,
} from './contourLayer'

interface ContourLinesProps {
  /** The served elevation source. Undefined when the deployment configures none. */
  source: MapTerrainDto | undefined
  enabled: boolean
  /** The basemap as rendered is dark: the lines turn pale. */
  darkBasemap: boolean
}

type DemSourceLike = InstanceType<(typeof import('maplibre-contour'))['default']['DemSource']>

/**
 * One maplibre-contour source per elevation TileJSON, for the page's life: `setupMaplibre`
 * registers global protocols, and the source holds the cache of decoded DEM tiles every map shares.
 */
const demSources = new Map<string, Promise<DemSourceLike | null>>()

function loadDemSource(source: MapTerrainDto): Promise<DemSourceLike | null> {
  const known = demSources.get(source.url)
  if (known) return known
  const pending = (async () => {
    const [{ default: mlcontour }, tileJson] = await Promise.all([
      import('maplibre-contour'),
      fetch(source.url).then((r) => (r.ok ? r.json() : null)),
    ])
    const tiles = demTilesFrom(tileJson, source.maxZoom)
    if (!tiles) return null
    const dem = new mlcontour.DemSource({
      url: tiles.url,
      encoding: tiles.encoding,
      maxzoom: tiles.maxzoom,
      // Mapterhorn leaves out its deep zooms where it has no finer survey: build from the
      // closest lower one instead of failing the tile.
      sparse: true,
      // Its worker starts from a `blob:` URL, which the site's CSP refuses (`worker-src 'self'`,
      // server/csp.js). The lines are computed on the main thread, only once the switch is on.
      worker: false,
    })
    dem.setupMaplibre(maplibregl)
    return dem
  })().catch(() => {
    demSources.delete(source.url)
    return null
  })
  demSources.set(source.url, pending)
  return pending
}

/**
 * Contour lines over the basemap, beside « Terrain 3D » and « Ombrage » in the style switcher. The
 * library is only fetched the first time the switch is on.
 */
export function ContourLines({ source, enabled, darkBasemap }: ContourLinesProps) {
  const { current: mapRef } = useMap()
  const [dem, setDem] = useState<DemSourceLike | null>(null)
  const url = source?.url
  const maxZoom = source?.maxZoom

  useEffect(() => {
    if (!enabled || !url || maxZoom === undefined) return
    let live = true
    void loadDemSource({ url, maxZoom }).then((loaded) => {
      if (live) setDem(loaded)
    })
    return () => {
      live = false
    }
  }, [enabled, url, maxZoom])

  useEffect(() => {
    if (!mapRef) return
    const map = mapRef.getMap()
    const colors = contourColors(darkBasemap)

    const remove = () => {
      if (map.getLayer(CONTOUR_LABEL_LAYER_ID)) map.removeLayer(CONTOUR_LABEL_LAYER_ID)
      if (map.getLayer(CONTOUR_LINE_LAYER_ID)) map.removeLayer(CONTOUR_LINE_LAYER_ID)
      if (map.getSource(CONTOUR_SOURCE_ID)) map.removeSource(CONTOUR_SOURCE_ID)
    }

    const apply = () => {
      if (!enabled || !dem) {
        remove()
        return
      }
      const style = map.getStyle()
      const before = contourBeforeId(style.layers ?? [])
      if (!map.getSource(CONTOUR_SOURCE_ID)) {
        map.addSource(CONTOUR_SOURCE_ID, {
          type: 'vector',
          tiles: [
            dem.contourProtocolUrl({
              thresholds: CONTOUR_THRESHOLDS,
              contourLayer: CONTOUR_SOURCE_LAYER,
              elevationKey: 'ele',
              levelKey: 'level',
              // The DEM tiles are 512 px: one quadrant of the parent tile is enough, and needs
              // fewer neighbours.
              overzoom: 1,
            }),
          ],
          minzoom: CONTOUR_MIN_ZOOM,
          maxzoom: 15,
        })
      }
      if (!map.getLayer(CONTOUR_LINE_LAYER_ID)) {
        map.addLayer(
          {
            id: CONTOUR_LINE_LAYER_ID,
            type: 'line',
            source: CONTOUR_SOURCE_ID,
            'source-layer': CONTOUR_SOURCE_LAYER,
            minzoom: CONTOUR_MIN_ZOOM,
            layout: { 'line-join': 'round' },
            paint: {
              'line-color': colors.line,
              'line-width': ['match', ['get', 'level'], 1, 1.1, 0.5],
            },
          },
          before
        )
      } else {
        map.setPaintProperty(CONTOUR_LINE_LAYER_ID, 'line-color', colors.line)
      }
      const font = contourLabelFont(style)
      if (font && !map.getLayer(CONTOUR_LABEL_LAYER_ID)) {
        map.addLayer(
          {
            id: CONTOUR_LABEL_LAYER_ID,
            type: 'symbol',
            source: CONTOUR_SOURCE_ID,
            'source-layer': CONTOUR_SOURCE_LAYER,
            minzoom: CONTOUR_MIN_ZOOM + 1,
            filter: ['>', ['get', 'level'], 0],
            layout: {
              'symbol-placement': 'line',
              'text-size': 10,
              'text-field': ['concat', ['number-format', ['get', 'ele'], {}], ' m'],
              'text-font': font,
            },
            paint: {
              'text-color': colors.text,
              'text-halo-color': colors.halo,
              'text-halo-width': 1,
            },
          },
          before
        )
      } else if (font) {
        map.setPaintProperty(CONTOUR_LABEL_LAYER_ID, 'text-color', colors.text)
        map.setPaintProperty(CONTOUR_LABEL_LAYER_ID, 'text-halo-color', colors.halo)
      }
    }

    // The DEM source arrives asynchronously, usually while the first tiles are still loading: then
    // `isStyleLoaded()` is false (it waits for every source) and `style.load` has already fired, so
    // apply as soon as the map next reports itself ready rather than never.
    const applyWhenReady = () => {
      if (!map.isStyleLoaded()) return
      map.off('styledata', applyWhenReady)
      map.off('idle', applyWhenReady)
      apply()
    }
    if (map.isStyleLoaded()) {
      apply()
    } else {
      map.on('styledata', applyWhenReady)
      map.on('idle', applyWhenReady)
    }
    // A basemap change wipes the layers: put them back on the new style.
    map.on('style.load', apply)
    return () => {
      map.off('styledata', applyWhenReady)
      map.off('idle', applyWhenReady)
      map.off('style.load', apply)
    }
  }, [mapRef, enabled, dem, darkBasemap])

  return null
}
