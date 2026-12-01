import { memo, useMemo, type CSSProperties } from 'react'
import { Marker } from 'react-map-gl/maplibre'
import { Box, Text } from '@mantine/core'
import { getOverlayBg } from '@/lib/colors'
import { computeKmMarkers } from './mapUtils'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { useMapPalette } from '@/lib/mapPalette'
import { useBadgeLayout } from '@/components/weather/useBadgeLayout'

/** The 22 px disc and a gap: closer than this, two km markers would touch (ledger WEB-144). */
const KM_MARKER_ROOM = 26
const KM_MARKER_SPACING = {
  width: KM_MARKER_ROOM,
  height: KM_MARKER_ROOM,
  clearWidth: KM_MARKER_ROOM,
  clearHeight: KM_MARKER_ROOM,
}

interface MarkerProps {
  longitude: number
  latitude: number
}

export function StartMarker({ longitude, latitude }: MarkerProps) {
  const palette = useMapPalette()
  return (
    <Marker longitude={longitude} latitude={latitude} anchor="center">
      <Box
        w={16}
        h={16}
        bg={palette.roles.start}
        style={{
          borderRadius: '50%',
          border: `2px solid ${palette.casing}`,
          boxShadow: 'var(--mantine-shadow-lg)',
        }}
      />
    </Marker>
  )
}

export function EndMarker({ longitude, latitude }: MarkerProps) {
  const palette = useMapPalette()
  return (
    <Marker longitude={longitude} latitude={latitude} anchor="center">
      <Box
        w={16}
        h={16}
        bg={palette.roles.end}
        style={{
          borderRadius: '50%',
          border: `2px solid ${palette.casing}`,
          boxShadow: 'var(--mantine-shadow-lg)',
        }}
      />
    </Marker>
  )
}

export function HoverMarker({
  longitude,
  latitude,
  style,
  testId,
}: MarkerProps & { style?: CSSProperties; testId?: string }) {
  const palette = useMapPalette()
  return (
    // A mere echo of the pointer: it follows it, so it must never take its clicks from what lies
    // under it — a weather badge on the track (docs/LEDGER_*.md WEB-186)
    <Marker
      longitude={longitude}
      latitude={latitude}
      anchor="center"
      style={{ pointerEvents: 'none', ...style }}
    >
      <Box
        w={24}
        h={24}
        bg={palette.roles.cursor}
        data-testid={testId}
        style={{
          borderRadius: '50%',
          border: `2px solid ${palette.casing}`,
          boxShadow: 'var(--mantine-shadow-lg)',
        }}
      />
    </Marker>
  )
}

interface KmMarkerProps extends MarkerProps {
  label: string
}

export function KmMarker({ longitude, latitude, label }: KmMarkerProps) {
  const colorScheme = useResolvedColorScheme()
  const labelColor = colorScheme === 'dark' ? 'var(--mantine-color-gray-0)' : '#000000'

  return (
    // A mere label: a press on it is the map's (touch-action auto on the marker would let the
    // browser take the touch for a page scroll, and keep its moves from the planner's anchor drag)
    <Marker
      longitude={longitude}
      latitude={latitude}
      anchor="center"
      style={{ pointerEvents: 'none' }}
    >
      <Box
        w={22}
        h={22}
        style={{
          borderRadius: '50%',
          border: '1.5px solid #AAAAAA',
          backgroundColor: getOverlayBg(colorScheme, true),
          boxShadow: 'var(--mantine-shadow-sm)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text size="xs" fw={700} style={{ color: labelColor, lineHeight: 1 }}>
          {label}
        </Text>
      </Box>
    </Marker>
  )
}

interface KmMarkersLayerProps {
  coords: number[][]
  totalDistanceM: number
}

/** One trace of a map, its km markers counted from its own start. */
export interface KmMarkersTrace extends KmMarkersLayerProps {
  id: string
}

export const KmMarkersLayer = memo(function KmMarkersLayer({
  coords,
  totalDistanceM,
}: KmMarkersLayerProps) {
  const traces = useMemo(() => [{ id: 'trace', coords, totalDistanceM }], [coords, totalDistanceM])
  return <KmMarkersTracesLayer traces={traces} />
})

// Memoized: its map re-renders on every hover move, and a long route carries some 200 markers.
// One layout for all the traces, so the markers of neighbouring stages give way to each other too.
export const KmMarkersTracesLayer = memo(function KmMarkersTracesLayer({
  traces,
}: {
  traces: readonly KmMarkersTrace[]
}) {
  const markers = useMemo(
    () =>
      traces.flatMap((trace) =>
        computeKmMarkers(trace.coords, trace.totalDistanceM).map((m) => ({
          ...m,
          key: `${trace.id}/${m.label}`,
        }))
      ),
    [traces]
  )
  const items = useMemo(
    () => markers.map((m) => ({ key: m.key, longitude: m.lng, latitude: m.lat, rank: m.rank })),
    [markers]
  )
  // Those that fit at this zoom, each on its own point: a km marker never leaves the track
  const layout = useBadgeLayout(items, KM_MARKER_SPACING)
  const shown = layout ? markers.filter((m) => layout.has(m.key)) : markers
  return (
    <>
      {shown.map((m) => (
        <KmMarker key={m.key} longitude={m.lng} latitude={m.lat} label={m.label} />
      ))}
    </>
  )
})
