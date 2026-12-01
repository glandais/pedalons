import { slopeColor, useThemePalette } from '@/lib/mapPalette'

/** Fictional elevation samples (metres), one every 2 km. */
const ELEVATIONS = [
  420, 455, 520, 610, 700, 790, 860, 905, 930, 900, 850, 880, 960, 1040, 1110, 1150, 1120, 1020,
  900, 780, 690, 620, 560, 510, 470, 440,
]
const STEP_M = 2000

/**
 * An elevation profile coloured by gradient, with the very ramp of the route pages
 * (`slopeColor`, BRANDING §3.7 « Profil altimétrique »). Static demo data.
 */
export function ElevationSketch({ height = 72 }: { height?: number }) {
  const palette = useThemePalette()
  const width = 300
  const min = Math.min(...ELEVATIONS) - 60
  const max = Math.max(...ELEVATIONS) + 20
  const x = (i: number) => (i / (ELEVATIONS.length - 1)) * width
  const y = (e: number) => height - ((e - min) / (max - min)) * height

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      preserveAspectRatio="none"
      style={{ display: 'block' }}
    >
      {ELEVATIONS.slice(1).map((e, i) => {
        const prev = ELEVATIONS[i]
        // Descents take their absolute gradient: a profile left half neutral reads as missing data.
        const gradient = Math.abs(((e - prev) / STEP_M) * 100)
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
