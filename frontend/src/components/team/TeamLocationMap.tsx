import Map, { Marker } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import '@/components/map/setupMaplibreWorker'
import { useTranslation } from 'react-i18next'
import { Box, Paper } from '@mantine/core'
import { IconMapPinFilled } from '@tabler/icons-react'
import { MapAttribution } from '@/components/map/MapAttribution'
import { useMapStyle } from '@/hooks/useMapStyle'
import type { GeoJsonPoint } from '@/api/dto'

interface TeamLocationMapProps {
  point: GeoJsonPoint
  height: number
}

/**
 * Where the team's saved location is, for the settings form when that location has no name to show
 * (docs/LEDGER_*.md WEB-414). It illustrates and is not explored: the address search above is what
 * changes the location. Load it lazily, inside `DeferredMap`.
 */
export function TeamLocationMap({ point, height }: TeamLocationMapProps) {
  const { t } = useTranslation()
  const { style } = useMapStyle()
  const [longitude, latitude] = point.coordinates

  return (
    <Paper withBorder style={{ overflow: 'hidden' }}>
      <Box h={height} role="img" aria-label={t('geocoder.savedPosition')}>
        <Map
          mapLib={maplibregl}
          mapStyle={style}
          // Same projection as the other maps whatever the style asks for (see PedalonsMap).
          projection="mercator"
          style={{ width: '100%', height: '100%' }}
          longitude={longitude}
          latitude={latitude}
          zoom={12}
          interactive={false}
          attributionControl={false}
        >
          <MapAttribution compact />
          <Marker longitude={longitude} latitude={latitude} anchor="bottom">
            <IconMapPinFilled
              size={32}
              color="var(--mantine-primary-color-filled)"
              style={{ display: 'block' }}
            />
          </Marker>
        </Map>
      </Box>
    </Paper>
  )
}
