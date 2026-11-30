import { useEffect } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import type { MapTerrainDto } from '@/api/dto'
import { hillshadeBeforeId, hillshadePaint, type HillshadeModeValue } from './hillshadeLayer'
import { HILLSHADE_SOURCE_ID, HILLSHADE_LAYER_ID, TERRAIN_SOURCE_ID } from './mapStyles'

interface Terrain3DProps {
  /** The served elevation source. Undefined when the deployment configures none. */
  source: MapTerrainDto | undefined
  terrain: boolean
  hillshade: boolean
  /** How the basemap takes the shading (BRAND-12). NONE: no layer at all. */
  mode?: HillshadeModeValue
  /** Id of the style layer to insert the shading just below, when the basemap declares one. */
  below?: string | null
}

export function Terrain3D({ source, terrain, hillshade, mode = 'FULL', below }: Terrain3DProps) {
  const { current: mapRef } = useMap()
  const url = source?.url
  const maxzoom = source?.maxZoom

  useEffect(() => {
    if (!mapRef) return
    const map = mapRef.getMap()

    // Put the layer back just below its target. `moveLayer` emits `styledata`, so only move when it
    // is not already there.
    const placeHillshade = () => {
      if (!map.getLayer(HILLSHADE_LAYER_ID)) return
      const layers = map.getStyle().layers ?? []
      const target = hillshadeBeforeId(layers, below, HILLSHADE_LAYER_ID)
      const idx = layers.findIndex((l) => l.id === HILLSHADE_LAYER_ID)
      if (layers[idx + 1]?.id !== target) map.moveLayer(HILLSHADE_LAYER_ID, target)
    }

    const apply = () => {
      // Hillshade source — needed by hillshade layer
      if (hillshade && url && mode !== 'NONE') {
        if (!map.getSource(HILLSHADE_SOURCE_ID)) {
          map.addSource(HILLSHADE_SOURCE_ID, { type: 'raster-dem', url, maxzoom })
        }
        const layers = map.getStyle().layers ?? []
        const target = hillshadeBeforeId(layers, below, HILLSHADE_LAYER_ID)
        if (!map.getLayer(HILLSHADE_LAYER_ID)) {
          map.addLayer(
            {
              id: HILLSHADE_LAYER_ID,
              type: 'hillshade',
              source: HILLSHADE_SOURCE_ID,
              paint: hillshadePaint(mode),
            },
            target
          )
        } else {
          map.setPaintProperty(
            HILLSHADE_LAYER_ID,
            'hillshade-highlight-color',
            hillshadePaint(mode)['hillshade-highlight-color']
          )
          placeHillshade()
        }
      } else {
        if (map.getLayer(HILLSHADE_LAYER_ID)) map.removeLayer(HILLSHADE_LAYER_ID)
        if (map.getSource(HILLSHADE_SOURCE_ID)) map.removeSource(HILLSHADE_SOURCE_ID)
      }

      // Terrain source — needed by 3D terrain
      if (terrain && url) {
        if (!map.getSource(TERRAIN_SOURCE_ID)) {
          map.addSource(TERRAIN_SOURCE_ID, { type: 'raster-dem', url, maxzoom })
        }
        map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration: 1 })
      } else {
        map.setTerrain(null)
        if (map.getSource(TERRAIN_SOURCE_ID)) map.removeSource(TERRAIN_SOURCE_ID)
      }
    }

    if (map.isStyleLoaded()) {
      apply()
    }

    map.on('style.load', apply)
    map.on('styledata', placeHillshade)
    return () => {
      map.off('style.load', apply)
      map.off('styledata', placeHillshade)
    }
  }, [terrain, hillshade, url, maxzoom, mode, below, mapRef])

  return null
}
