import { slopeColor, useThemePalette } from '@/lib/mapPalette'
import { TRIP_STEP_M } from './demoTripProfiles'

interface ElevationSketchProps {
  /** Metres, one every TRIP_STEP_M. */
  elevations: readonly number[]
  /** The vertical scale, shared by the profiles of one picture so that a flat stage looks flat. */
  min: number
  max: number
  height?: number
}

/**
 * An elevation profile coloured by gradient, with the very ramp of the route pages
 * (`slopeColor`, BRANDING §3.7 « Profil altimétrique »). Static demo data.
 */
export function ElevationSketch({ elevations, min, max, height = 72 }: ElevationSketchProps) {
  const palette = useThemePalette()
  const width = 300
  const x = (i: number) => (i / (elevations.length - 1)) * width
  const y = (e: number) => height - ((e - min) / (max - min)) * height

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      preserveAspectRatio="none"
      style={{ display: 'block' }}
    >
      {elevations.slice(1).map((e, i) => {
        const prev = elevations[i]
        const gradient = ((e - prev) / TRIP_STEP_M) * 100
        return (
          <polygon
            key={i}
            points={`${x(i)},${height} ${x(i)},${y(prev)} ${x(i + 1)},${y(e)} ${x(i + 1)},${height}`}
            fill={slopeColor(palette, gradient)}
          />
        )
      })}
    </svg>
  )
}
